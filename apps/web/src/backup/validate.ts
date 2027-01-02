// Reads the files the person chose and distrusts them: they may come from anyone. A problem of
// structure refuses everything; a problem of one item leaves only that item out. Contract:
// docs/specs/2026-12-31-exportar-album/spec.md, "Formato do arquivo, versão 1".

import type { Preferences } from '@/preferences/preferences';
import type {
  EncounterData,
  LessonData,
  Photo,
  RecordData,
  RecordPhoto,
  StoreName,
  TaughtSpecies,
} from '@/storage/types.ts';
import { BackupError } from './backup-error';
import {
  checkEncounter,
  checkLesson,
  checkPreferences,
  checkRecord,
  checkTaught,
  type Fields,
  isKey,
  isNumber,
  isObject,
  isSpecies,
  isTime,
  LESSON_NUMBERS,
  type Media,
} from './check-items';
import { crc32Of } from './crc32';
import { isSafePath, readZip, type ZipEntry } from './zip-reader';

export { BackupError };

/** What the file says, with its numbers still those of the other device. */
export type ValidBackup = {
  createdAt: number;
  parts: { total: number; present: number[] };
  records: {
    key: number;
    value: Omit<RecordData, 'fotos'>;
    photos: RecordPhoto[];
    /** null: it never had one. */
    sound: Blob | 'other-part' | 'missing' | null;
  }[];
  photos: {
    key: number;
    value: Photo | null;
    /** One of its images is in a part that was not chosen. */
    waiting: boolean;
    /** The other one is here: the two parts have to be chosen together. */
    split: boolean;
    /** "bytes-crc32" of each image. */
    print: { corte: string; inteira: string };
  }[];
  encounters: { key: number; value: EncounterData }[];
  lessons: LessonData[];
  taught: TaughtSpecies[];
  /** Species whose lessons or weights are split with a part that was not chosen. */
  heldSpecies: string[];
  preferences: Partial<Preferences>;
  covers: Record<string, number | 'app'>;
  missing: { store: StoreName; key: IDBValidKey; path?: string }[];
  /** Damaged items. */
  leftOut: Partial<Record<StoreName, number>>;
  /** Items that came in without a field. */
  trimmed: Partial<Record<StoreName, number>>;
};

// Chosen values.
const MAX_TEXT_BYTES = 200_000_000;
const MAX_PARTS = 10_000;
const MAX_DEPTH = 64;

const STORE_NAMES: StoreName[] = ['fichas', 'sons', 'fotos', 'encontros', 'licoes', 'ensinadas'];
// Never a page or a drawing with code kept as a photo.
const TYPES = new Set(['audio/wav', 'image/jpeg', 'image/png', 'image/webp']);
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
const COUNTRY = /^[A-Z]{2}$/;

type Listed = { part: number; bytes: number; crc32: string; type: string };
type Contents = {
  exportId: string;
  createdAt: number;
  number: number;
  total: number;
  stores: Record<StoreName, { key: unknown; value: unknown }[]>;
  files: Map<string, Listed>;
  preferences: Fields;
  missing: ValidBackup['missing'];
};
type Part = { contents: Contents; entries: Map<string, ZipEntry>; text: string };

const damaged = () => new BackupError('damaged');

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

const refOf = (value: unknown): string | null =>
  isObject(value) && Object.hasOwn(value, '$file') ? (value.$file as string) : null;

/** Every reference points to an entry of `files`, and nothing is nested without end. */
function checkRefs(value: unknown, files: Map<string, Listed>, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw damaged();
  }
  if (typeof value !== 'object' || value === null) {
    return;
  }
  const ref = refOf(value);
  if (ref !== null) {
    if (typeof ref !== 'string' || !files.has(ref)) {
      throw damaged();
    }
    return;
  }
  for (const one of Object.values(value)) {
    checkRefs(one, files, depth + 1);
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text, (key, value) => (FORBIDDEN.has(key) ? undefined : value));
  } catch (error) {
    // Too deep is damage; anything else is not our file. The message would quote the file.
    throw new BackupError(error instanceof RangeError ? 'damaged' : 'not-a-backup');
  }
}

function readContents(json: unknown): Contents {
  if (!isObject(json) || json.format !== 'coaxo-backup') {
    throw new BackupError('not-a-backup');
  }
  if (isNumber(json.version) && json.version > 1) {
    throw new BackupError('newer-version');
  }
  const { exportId, createdAt, part, stores, counts, files, preferences, missing } = json;
  if (
    json.version !== 1 ||
    typeof exportId !== 'string' ||
    !exportId ||
    !isTime(createdAt) ||
    !isObject(part) ||
    !isKey(part.total) ||
    part.total > MAX_PARTS ||
    !isKey(part.number) ||
    part.number > part.total ||
    !isObject(stores) ||
    !isObject(counts) ||
    !isObject(files) ||
    !isObject(preferences) ||
    !Array.isArray(missing)
  ) {
    throw damaged();
  }
  for (const name of STORE_NAMES) {
    const rows = stores[name];
    if (!Array.isArray(rows) || counts[name] !== rows.length || !rows.every(isObject)) {
      throw damaged();
    }
  }
  const listed = new Map<string, Listed>();
  for (const [path, value] of Object.entries(files)) {
    if (
      !isSafePath(path) ||
      !isObject(value) ||
      !isKey(value.part) ||
      value.part > part.total ||
      !isCount(value.bytes) ||
      typeof value.crc32 !== 'string' ||
      !/^[0-9a-f]{8}$/.test(value.crc32) ||
      typeof value.type !== 'string'
    ) {
      throw damaged();
    }
    listed.set(path, value as Listed);
  }
  checkRefs(stores, listed);
  return {
    exportId,
    createdAt,
    number: part.number,
    total: part.total,
    stores: stores as Contents['stores'],
    files: listed,
    preferences,
    missing: missing.filter(
      (one): one is ValidBackup['missing'][number] =>
        isObject(one) && STORE_NAMES.includes(one.store as StoreName),
    ),
  };
}

async function readPart(file: Blob, signal: AbortSignal): Promise<Part> {
  const entries = await readZip(file);
  signal.throwIfAborted();
  const entry = entries.get('backup.json');
  if (!entry) {
    throw new BackupError('not-a-backup');
  }
  if (entry.file.size > MAX_TEXT_BYTES || (await crc32Of(entry.file, signal)) !== entry.crc32) {
    throw damaged();
  }
  const text = await entry.file.text();
  const json = parse(text);
  const contents = readContents(json);
  // The parts of one copy differ only in their number.
  const same = JSON.stringify({ ...(json as Fields), part: null });
  return { contents, entries, text: same };
}

/** Each listed file of the chosen parts is there, with its size and its CRC. */
async function verifyMedia(
  parts: Part[],
  signal: AbortSignal,
  onProgress: (part: number) => void,
): Promise<void> {
  const wanted = parts.flatMap(({ contents, entries }) =>
    [...contents.files]
      .filter(([, listed]) => listed.part === contents.number)
      .map(([path, listed]) => ({ listed, entry: entries.get(path) })),
  );
  const total = wanted.reduce((sum, { listed }) => sum + listed.bytes, 0);
  let done = 0;
  for (const { listed, entry } of wanted) {
    if (!entry || entry.file.size !== listed.bytes || entry.crc32 !== listed.crc32) {
      throw damaged();
    }
    const crc = await crc32Of(entry.file, signal, (bytes) => {
      done += bytes;
      onProgress(done / total);
    });
    if (crc !== listed.crc32) {
      throw damaged();
    }
  }
  onProgress(1);
}

/** Opens the references of one backup.json against the parts that were chosen. */
function mediaReader(files: Map<string, Listed>, parts: ReadonlyMap<number, Part>) {
  const open = (path: string): Media => {
    const listed = files.get(path) as Listed;
    const entry = parts.get(listed.part)?.entries.get(path);
    if (!entry) {
      return 'other-part';
    }
    const type = TYPES.has(listed.type) ? listed.type : 'application/octet-stream';
    return entry.file.slice(0, entry.file.size, type);
  };
  return {
    /** null when the field has nothing: the export could not read it, or it is damaged. */
    blob(value: unknown): Media | null {
      const ref = refOf(value);
      return ref === null ? null : open(ref);
    },
    /** A list of numbers, with `length` a multiple of the summary of the model. */
    async floats(value: unknown): Promise<Float32Array | 'other-part' | null> {
      const ref = refOf(value);
      const length = (value as Fields | null)?.length;
      if (
        ref === null ||
        (value as Fields).array !== 'float32' ||
        !isKey(length) ||
        length % LESSON_NUMBERS !== 0 ||
        files.get(ref)?.bytes !== length * 4
      ) {
        return null;
      }
      const media = open(ref);
      if (!(media instanceof Blob)) {
        return 'other-part';
      }
      const data = new DataView(await media.arrayBuffer());
      const numbers = Float32Array.from({ length }, (_, i) => data.getFloat32(i * 4, true));
      return numbers.every(Number.isFinite) ? numbers : null;
    },
    print(value: unknown): string | null {
      const ref = refOf(value);
      const listed = ref === null ? undefined : files.get(ref);
      return listed ? `${listed.bytes}-${listed.crc32}` : null;
    },
    /**
     * The fields the app does not know stay as they came. A file among them comes back as one,
     * or leaves: a reference left behind would spoil the next export.
     */
    restore(value: unknown): unknown {
      if (Array.isArray(value)) {
        return value.map((one) => this.restore(one));
      }
      if (!isObject(value)) {
        return value;
      }
      const ref = refOf(value);
      if (ref !== null) {
        const media = open(ref);
        return media instanceof Blob && value.array === undefined ? media : undefined;
      }
      for (const [name, one] of Object.entries(value)) {
        const next = this.restore(one);
        if (next === undefined) {
          delete value[name];
        } else {
          value[name] = next;
        }
      }
      return value;
    },
  };
}

type Reader = ReturnType<typeof mediaReader>;

/** Whether the export itself said it could not read this; what it did not say is damage. */
const unreadAtExport = (contents: Contents, store: StoreName, key: unknown, field = '') =>
  contents.missing.some(
    (one) => one.store === store && one.key === key && (!one.path || one.path === field),
  );

/** The rows of a store that have a good key and an object, once for each key. */
function rowsOf(
  contents: Contents,
  store: StoreName,
  goodKey: (key: unknown) => boolean,
  leaveOut: (store: StoreName) => void,
): { key: number; value: Fields }[] {
  const seen = new Set<unknown>();
  // What the export could not read is told apart, as missing.
  const unread = new Set(
    contents.missing.filter((one) => one.store === store).map((one) => one.key),
  );
  const rows: { key: number; value: Fields }[] = [];
  for (const { key, value } of contents.stores[store]) {
    if (goodKey(key) && !seen.has(key) && isObject(value)) {
      seen.add(key);
      rows.push({ key: key as number, value: { ...value } });
    } else if (!(value === null && unread.has(key as IDBValidKey))) {
      leaveOut(store);
    }
  }
  return rows;
}

function readSounds(contents: Contents, media: Reader, leaveOut: (store: StoreName) => void) {
  const sounds = new Map<unknown, Media>();
  for (const { key, value } of contents.stores.sons) {
    const sound = value === null ? 'missing' : media.blob(value);
    if (sound === null || (value === null && !unreadAtExport(contents, 'sons', key))) {
      leaveOut('sons');
    }
    sounds.set(key, sound ?? 'missing');
  }
  return sounds;
}

function readPhotos(
  contents: Contents,
  media: Reader,
  trim: (store: StoreName) => () => void,
  leaveOut: (store: StoreName) => void,
): ValidBackup['photos'] {
  const photos: ValidBackup['photos'] = [];
  for (const { key, value } of rowsOf(contents, 'fotos', isKey, leaveOut)) {
    const noted = trim('fotos');
    const { de, quadro } = value;
    // The id goes into an address as it is, and without the credit the photo cannot stay.
    const credited =
      de === undefined ||
      de === null ||
      (isObject(de) && isKey(de.id) && typeof de.autor === 'string' && typeof de.lic === 'string');
    if (!credited) {
      leaveOut('fotos');
      continue;
    }
    let corte = media.blob(value.corte);
    let inteira = media.blob(value.inteira);
    const broken = (image: Media | null, field: string) =>
      image === null && !unreadAtExport(contents, 'fotos', key, field);
    if (broken(corte, 'corte') || broken(inteira, 'inteira')) {
      if (corte === null && inteira === null) {
        leaveOut('fotos');
        continue;
      }
      noted();
    }
    // One that could not be read is replaced by the other.
    const prints = [media.print(value.corte), media.print(value.inteira)];
    corte ??= inteira;
    inteira ??= corte;
    const print = {
      corte: prints[0] ?? prints[1] ?? '',
      inteira: prints[1] ?? prints[0] ?? '',
    };
    const waiting = corte === 'other-part' || inteira === 'other-part';
    const split = waiting && (corte instanceof Blob || inteira instanceof Blob);
    const frame =
      isObject(quadro) && isNumber(quadro.x) && isNumber(quadro.y) && isNumber(quadro.z);
    if (!frame) {
      // The current app looks at a photo with its frame and cannot do without one.
      value.quadro = { x: 0.5, y: 0.5, z: 1 };
      noted();
    }
    if (de === null) {
      delete value.de;
    }
    const whole =
      corte instanceof Blob && inteira instanceof Blob
        ? ({ ...(media.restore(omit(value)) as Fields), corte, inteira } as unknown as Photo)
        : null;
    photos.push({ key, value: whole, waiting, split, print });
  }
  return photos;
}

const omit = (value: Fields): Fields => {
  const { corte: _corte, inteira: _inteira, ...rest } = value;
  return rest;
};

async function readTeaching(
  contents: Contents,
  media: Reader,
  trim: (store: StoreName) => () => void,
  leaveOut: (store: StoreName) => void,
) {
  const held = new Set<string>();
  const lessons: LessonData[] = [];
  for (const { key, value } of rowsOf(contents, 'licoes', isKey, leaveOut)) {
    const { x, ...rest } = value;
    if (x === null && unreadAtExport(contents, 'licoes', key, 'x')) {
      continue;
    }
    const numbers = await media.floats(x);
    if (numbers === null || !checkLesson(rest, trim('licoes'))) {
      leaveOut('licoes');
    } else if (numbers === 'other-part') {
      held.add(rest.sci as string);
    } else {
      lessons.push({ ...(media.restore(rest) as Fields), x: numbers } as unknown as LessonData);
    }
  }
  const taught: TaughtSpecies[] = [];
  const names = new Set<string>();
  const isName = (key: unknown) => typeof key === 'string' && key !== '';
  for (const { key, value } of rowsOf(contents, 'ensinadas', isName, leaveOut)) {
    const { pesos, ...rest } = value;
    const learned = rest.estado === 'sabe';
    // The export could not read the weights: without them the app could not open.
    if (learned && pesos === null && unreadAtExport(contents, 'ensinadas', key, 'pesos')) {
      continue;
    }
    const numbers = learned ? await media.floats(pesos) : null;
    const species = checkTaught(rest, trim('ensinadas'));
    const weights = numbers instanceof Float32Array && numbers.length === LESSON_NUMBERS;
    if (!species || names.has(species.sci) || (learned && !weights && numbers !== 'other-part')) {
      leaveOut('ensinadas');
      continue;
    }
    names.add(species.sci);
    if (numbers === 'other-part') {
      held.add(species.sci);
    } else {
      const restored = media.restore(species) as TaughtSpecies;
      taught.push(learned ? { ...restored, pesos: numbers } : restored);
    }
  }
  return {
    lessons: lessons.filter((one) => !held.has(one.sci)),
    taught: taught.filter((one) => !held.has(one.sci)),
    heldSpecies: [...held].sort(),
  };
}

async function readItems(
  parts: ReadonlyMap<number, Part>,
  { contents }: Part,
): Promise<ValidBackup> {
  const leftOut: ValidBackup['leftOut'] = {};
  const trimmed: ValidBackup['trimmed'] = {};
  const leaveOut = (store: StoreName) => {
    leftOut[store] = (leftOut[store] ?? 0) + 1;
  };
  /** For one item: it counts once, whatever it lost. */
  const trim = (store: StoreName) => {
    let counted = false;
    return () => {
      if (!counted) {
        counted = true;
        trimmed[store] = (trimmed[store] ?? 0) + 1;
      }
    };
  };
  const media = mediaReader(contents.files, parts);

  const sounds = readSounds(contents, media, leaveOut);
  const records: ValidBackup['records'] = [];
  for (const { key, value } of rowsOf(contents, 'fichas', isKey, leaveOut)) {
    const record = checkRecord(value, trim('fichas'));
    if (!record) {
      leaveOut('fichas');
      continue;
    }
    records.push({
      key,
      value: media.restore(record.value) as Omit<RecordData, 'fotos'>,
      photos: record.photos,
      sound: sounds.get(key) ?? null,
    });
  }
  const encounters: ValidBackup['encounters'] = [];
  for (const { key, value } of rowsOf(contents, 'encontros', isKey, leaveOut)) {
    const encounter = checkEncounter(value, trim('encontros'));
    if (encounter) {
      encounters.push({ key, value: media.restore(encounter) as EncounterData });
    } else {
      leaveOut('encontros');
    }
  }
  const photos = readPhotos(contents, media, trim, leaveOut);
  const teaching = await readTeaching(contents, media, trim, leaveOut);

  const chosen = contents.preferences.capas;
  const covers = Object.fromEntries(
    Object.entries(isObject(chosen) ? chosen : {}).filter(
      (one): one is [string, number | 'app'] =>
        isSpecies(one[0]) && (one[1] === 'app' || isKey(one[1])),
    ),
  );
  const byKey = (a: { key: number }, b: { key: number }) => a.key - b.key;
  return {
    createdAt: contents.createdAt,
    parts: { total: contents.total, present: [...parts.keys()].sort((a, b) => a - b) },
    records: records.sort(byKey),
    photos: photos.sort(byKey),
    encounters: encounters.sort(byKey),
    ...teaching,
    preferences: checkPreferences(contents.preferences, COUNTRY),
    covers,
    missing: contents.missing,
    leftOut,
    trimmed,
  };
}

export async function validateBackup(
  files: Blob[],
  { signal, onProgress }: { signal: AbortSignal; onProgress(part: number): void },
): Promise<ValidBackup> {
  const parts = new Map<number, Part>();
  let first: Part | undefined;
  for (const file of files) {
    const part = await readPart(file, signal);
    first ??= part;
    if (part.contents.exportId !== first.contents.exportId) {
      throw new BackupError('different-exports');
    }
    if (part.text !== first.text) {
      throw damaged();
    }
    parts.set(part.contents.number, part);
  }
  if (!first) {
    throw new BackupError('not-a-backup');
  }
  await verifyMedia([...parts.values()], signal, onProgress);
  const backup = await readItems(parts, first);
  signal.throwIfAborted();
  return backup;
}
