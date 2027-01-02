// guardar() of app.js run as written beside saveRecording, and every danger of "A gravação não se
// perde" of the E8 spec that happens when storing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Chance, loadRuler, songChance } from '@/certainty/chance';
import { Decider } from '@/certainty/decider';
import type { Ended } from '@/listening/session';
import type { Encounter, RecordData } from '@/storage/types.ts';
import { legacyChances, legacyDecider } from '../certainty/legacy-rules';
import { sliceLegacy } from '../lib/legacy-source';

const fake = vi.hoisted(() => ({
  records: [] as { record: RecordData; sound: Blob }[],
  addRecord: vi.fn(),
  replaceRecord: vi.fn(),
  changeRecord: vi.fn(),
  addPhoto: vi.fn(),
  addEncounter: vi.fn(),
  listEncounters: vi.fn(),
  noiseNames: vi.fn(),
  show: vi.fn(),
  toast: vi.fn(),
  changeAlbum: vi.fn(),
}));

vi.mock('@/storage/write.ts', () => ({
  addRecord: fake.addRecord,
  replaceRecord: fake.replaceRecord,
  changeRecord: fake.changeRecord,
  addPhoto: fake.addPhoto,
  addEncounter: fake.addEncounter,
}));
vi.mock('@/storage/read.ts', () => ({ listEncounters: fake.listEncounters }));
vi.mock('@/model/model-client', () => ({ noiseNames: fake.noiseNames }));
vi.mock('@/listening/bridge', () => ({ showRecord: fake.show, toast: fake.toast }));
vi.mock('@/album/album-store', () => ({
  loadAlbum: async () => ({}),
  reloadAlbum: async () => ({ encounters: await fake.listEncounters() }),
  changeAlbum: fake.changeAlbum,
}));

const SPECIES = [
  { sci: 'Boana faber', pop: 'Sapo-martelo', am: 100, ensinada: { uma: false } },
  { sci: 'Rhinella marina', am: 3 },
  { sci: 'Scinax x-signatus', am: 20, ensinada: { uma: true } },
];
vi.mock('@/lib/app-species', () => ({ loadAppSpecies: async () => SPECIES }));

const RULER = JSON.parse(
  (await import('../lib/legacy-source')).readLegacy('dados/regua.json'),
) as Parameters<typeof songChance>[1];
vi.mock('@/certainty/chance', async (original) => ({
  ...(await original<typeof import('@/certainty/chance')>()),
  loadRuler: async () => RULER,
}));

const NOISES = ['voz', 'chuva'];
const PLACE = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
const WHEN = 1_800_000_000_000;
const RATE = 32000;

/** The same listenings for both deciders: one clear species, one weaker, some rain. */
type Listening = (t: number, s: Float32Array, n: Float32Array, anuran: number) => unknown;

function feed(decider: { ouvir?: Listening; hear?: Listening }) {
  for (let t = 3; t <= 14; t++) {
    const scores = Float32Array.of(0.95, t % 3 ? 0.4 : 0.1, t > 8 ? 0.7 : 0.05);
    const noises = Float32Array.of(0.1, t % 2 ? 0.8 : 0.1);
    (decider.hear ?? decider.ouvir)?.call(decider, t, scores, noises, 0.9);
  }
}

const options = { total: SPECIES.length, situations: ['esperada', 'esperada', 'rara'] };

function ended(over: Partial<Ended> = {}): Ended {
  const decider = new Decider({
    ...options,
    isTrained: (i) => (SPECIES[i]?.am ?? 0) >= 10,
  });
  feed(decider);
  return {
    sound: Int16Array.from({ length: 6 * RATE }, (_, i) => (i % 100) * 100),
    rate: RATE,
    when: WHEN,
    place: PLACE,
    decider,
    origin: 'microfone',
    title: '',
    photos: [],
    ...over,
  };
}

const stored = (id: number, sci: string): Encounter => ({
  id,
  sci,
  quando: 1,
  lugar: null,
  como: 'visto',
});

beforeEach(() => {
  vi.resetModules();
  fake.records = [];
  let next = 1;
  fake.addRecord.mockReset().mockImplementation(async (record: RecordData, sound: Blob) => {
    fake.records.push({ record, sound });
    return { ...record, id: next++ };
  });
  fake.replaceRecord.mockReset();
  fake.changeRecord.mockReset().mockResolvedValue({});
  fake.addPhoto.mockReset().mockResolvedValue(9);
  fake.addEncounter.mockReset().mockImplementation(async (one) => ({ ...one, id: 100 }));
  fake.listEncounters.mockReset().mockResolvedValue([stored(1, 'Boana faber')]);
  fake.noiseNames.mockReset().mockResolvedValue(NOISES);
  fake.show.mockReset();
  fake.toast.mockReset();
  fake.changeAlbum.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const load = async () => ({
  ...(await import('@/listening/save-recording')),
  ...(await import('@/records/loose-records')),
});

const heard = (call = 0) => fake.records[call]?.record as RecordData;

/** guardar() of app.js, with everything around it replaced by what records. */
async function legacyFicha(): Promise<{ ficha: RecordData; counted: unknown[] }> {
  const rules = legacyDecider();
  const chances = legacyChances();
  await chances.abrirRegua();
  const decisor = new rules.Decisor({
    total: options.total,
    situacoes: options.situations,
    treinada: (i: number) => (SPECIES[i]?.am ?? 0) >= 10,
  });
  feed(decisor);
  const source = sliceLegacy('app.js', 'async function guardar(s, som', '\n/* -----');
  let ficha!: RecordData;
  let counted: unknown[] = [];
  const guardar = new Function(
    'prefs',
    'ruidos',
    'especies',
    'guardarFotosDa',
    'fazerWav',
    'cofre',
    'chanceDoCanto',
    'album',
    'registro',
    'recado',
    'indice',
    'ABAS',
    'atual',
    'abrir',
    `${source}; return guardar;`,
  )(
    { lugar: PLACE },
    NOISES,
    SPECIES,
    async () => [],
    () => new Blob([]),
    {
      guardar: async (value: RecordData) => {
        ficha = value;
        return { id: 1 };
      },
    },
    chances.chanceDoCanto,
    {
      contar: async (list: unknown[]) => {
        counted = list;
        return [];
      },
    },
    { soltas: new Map() },
    () => undefined,
    new Map(),
    ['ouvir'],
    { tela: 'ouvir' },
    () => undefined,
  );
  // comecar() and analisarArquivo() default dito to null.
  await guardar({ decisor, quando: WHEN, dito: null }, new Int16Array(6 * RATE), RATE, 'microfone');
  return { ficha, counted };
}

describe('saveRecording', () => {
  it('stores the ficha of the current app and asks to count the same encounters', async () => {
    const legacy = await legacyFicha();
    const { saveRecording } = await load();
    fake.listEncounters.mockResolvedValue([
      stored(1, 'Boana faber'),
      stored(2, 'Scinax x-signatus'),
      stored(3, 'Rhinella marina'),
    ]);
    await saveRecording(ended());
    expect(heard()).toEqual(legacy.ficha);
    expect(Object.keys(heard())).toEqual(Object.keys(legacy.ficha));
    const asked = fake.addEncounter.mock.calls.map(([one]) => one);
    expect(asked).toEqual(legacy.counted.map((one) => ({ ...(one as object), gravacao: 1 })));
    expect(asked.length).toBeGreaterThan(0);
    expect(fake.show).toHaveBeenCalledWith(1);
  });

  it('keeps the sound with no names when the sums fail', async () => {
    const { saveRecording } = await load();
    fake.noiseNames.mockRejectedValue(new Error('o navegador não conseguiu abrir o modelo'));
    await saveRecording(ended());
    expect(heard()).toMatchObject({ achados: [], duvida: [], anuro: false, barulho: null });
    expect(fake.records[0]?.sound.size).toBe(44 + 12 * RATE);
  });

  it('keeps in memory what does not fit, and says so', async () => {
    const { saveRecording, readLoose } = await load();
    fake.addRecord.mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    const id = await saveRecording(ended());
    expect(id).toMatch(/^solta\d+$/);
    expect(fake.toast).toHaveBeenCalledWith(
      'Sem espaço para guardar. Esta gravação vai sumir ao fechar.',
    );
    expect(readLoose(id)?.sound?.size).toBe(44 + 12 * RATE);
    expect(fake.show).toHaveBeenCalledWith(id);
  });

  it('keeps only the last 3 records in memory', async () => {
    const { saveRecording, readLoose } = await load();
    const ids: (number | string)[] = [];
    for (let n = 0; n < 4; n++) {
      ids.push(await saveRecording(ended({ origin: 'arquivo' })));
    }
    expect(readLoose(ids[0] as number)).toBeUndefined();
    expect(ids.slice(1).every((id) => readLoose(id))).toBe(true);
  });

  it('does not count what came from a file or from the example', async () => {
    const { saveRecording } = await load();
    await saveRecording(ended({ origin: 'arquivo', title: 'brejo.wav' }));
    await saveRecording(ended({ origin: 'exemplo' }));
    expect(fake.addEncounter).not.toHaveBeenCalled();
  });

  it('shows the record even if counting throws', async () => {
    const { saveRecording } = await load();
    fake.changeAlbum.mockImplementation(() => {
      throw new Error('boom');
    });
    await saveRecording(ended());
    expect(fake.show).toHaveBeenCalledWith(1);
  });

  it('stores the sound before the photos, and a photo that fails does not stop it', async () => {
    const { saveRecording } = await load();
    const order: string[] = [];
    fake.addRecord.mockImplementation(async (record) => {
      order.push('sound');
      return { ...record, id: 5 };
    });
    fake.addPhoto.mockImplementation(async () => {
      order.push('photo');
      throw new Error('full');
    });
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 50, close: () => 0 }));
    const photo = { file: new Blob(['x']), frame: { x: 10, y: 10, z: 0.5 } };
    await saveRecording(ended({ photos: [photo] }));
    expect(order).toEqual(['sound', 'photo']);
    expect(fake.toast).toHaveBeenCalledWith('Sem espaço para guardar a foto.');
    expect(fake.show).toHaveBeenCalledWith(5);
  });
});

describe('a photo-only record that gains its song', () => {
  const old = (id: number | string) => ({
    record: {
      id,
      quando: 1,
      origem: 'foto',
      duracao: 0,
      lugar: null,
      achados: [],
      fotos: [{ id: 4 }],
    },
    sound: null,
  });

  it.each([7, 'solta1'])('replaces the record %s, keeping its photos', async (id) => {
    const { saveRecording } = await load();
    fake.replaceRecord.mockResolvedValue({ id: 8 });
    expect(await saveRecording(ended(), old(id))).toBe(8);
    expect(fake.replaceRecord.mock.calls[0]?.[0]).toBe(id);
    expect(fake.replaceRecord.mock.calls[0]?.[1].fotos).toEqual([{ id: 4 }]);
    expect(fake.addRecord).not.toHaveBeenCalled();
  });

  it('leaves the old one and stores the new one apart when the replacing fails', async () => {
    const { saveRecording } = await load();
    fake.replaceRecord.mockRejectedValue(new Error('aborted'));
    expect(await saveRecording(ended(), old(7))).toBe(1);
    expect(heard().fotos).toEqual([{ id: 4 }]);
  });

  it('keeps the new one in memory when nothing can be written', async () => {
    const { saveRecording, readLoose } = await load();
    fake.replaceRecord.mockRejectedValue(new Error('aborted'));
    fake.addRecord.mockRejectedValue(new Error('full'));
    const id = await saveRecording(ended(), old(7));
    expect(readLoose(id)?.sound).toBeTruthy();
  });
});

describe('countEncounters', () => {
  const candidate = (sci: string, gravacao = 1) => ({
    sci,
    quando: 1,
    lugar: null,
    como: 'canto' as const,
    gravacao,
  });
  const count = async () => (await import('@/album/count-encounters')).countEncounters;

  it('counts only what is already in the album, and not twice for one recording', async () => {
    fake.listEncounters.mockResolvedValue([
      stored(1, 'Boana faber'),
      { ...stored(2, 'Rhinella marina'), gravacao: 1 },
    ]);
    const saved = await (await count())([
      candidate('Boana faber'),
      candidate('Rhinella marina'),
      candidate('Scinax x-signatus'),
    ]);
    expect(saved.map((one) => one.sci)).toEqual(['Boana faber']);
  });

  it('does not announce what the database did not take', async () => {
    fake.addEncounter.mockRejectedValue(new Error('full'));
    expect(await (await count())([candidate('Boana faber')])).toEqual([]);
  });

  it('writes nothing when the album cannot be read again, and says so', async () => {
    fake.listEncounters.mockRejectedValue(new Error('closed'));
    expect(await (await count())([candidate('Boana faber')])).toEqual([]);
    expect(fake.addEncounter).not.toHaveBeenCalled();
    expect(fake.toast).toHaveBeenCalledWith('Não consegui ler o álbum agora. Tente de novo.');
  });

  it('counts certainty from "provável" on: grau 2 does not, 3 does', async () => {
    const ruler = await loadRuler();
    const grades = [0.22, 0.95].map(
      (melhor): Chance =>
        songChance(
          {
            sci: 'Boana faber',
            melhor,
            vezes: melhor > 0.5 ? 5 : 1,
            momentos: [],
            situacao: 'esperada',
            treinada: true,
          },
          ruler,
        ),
    );
    expect(grades[0]?.grau).toBeLessThan(3);
    expect(grades[1]?.grau).toBeGreaterThanOrEqual(3);
  });
});

describe('the two halves of saveRecording, for E11 and E12', () => {
  it('describes a recording and stores nothing', async () => {
    const { describeRecording } = await load();
    const { record, wav } = await describeRecording(ended());
    expect(record).toMatchObject({ quando: WHEN, origem: 'microfone', duracao: 6, fotos: [] });
    expect(record.achados.length).toBeGreaterThan(0);
    expect(wav.size).toBe(44 + 6 * RATE * 2);
    expect(fake.addRecord).not.toHaveBeenCalled();
    expect(fake.show).not.toHaveBeenCalled();
  });

  it('stores it without counting nor opening, and gives null when it does not fit', async () => {
    const { describeRecording, storeRecording } = await load();
    const made = await describeRecording(ended());
    expect(await storeRecording(made)).toBe(1);
    fake.addRecord.mockRejectedValueOnce(new Error('full'));
    expect(await storeRecording(made)).toBeNull();
    expect(fake.toast).toHaveBeenCalledExactlyOnceWith(
      'Sem espaço para guardar. Esta gravação vai sumir ao fechar.',
    );
    expect(fake.addEncounter).not.toHaveBeenCalled();
    expect(fake.show).not.toHaveBeenCalled();
    const { readLoose } = await import('@/records/loose-records');
    expect(readLoose(1)).toBeUndefined();
  });
});
