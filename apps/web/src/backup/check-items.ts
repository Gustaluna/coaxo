// The checks of each item of the file: a bad item stays out, and a bad field that can be spared
// leaves alone. The limits come from what the two apps do with each field: the current one writes
// some of them to the page as HTML, and a damaged one can stop it from opening.

import type { Place } from '@/lib/place';
import type { Preferences } from '@/preferences/preferences';
import type { EncounterData, RecordData, RecordPhoto, TaughtSpecies } from '@/storage/types.ts';

export type Fields = Record<string, unknown>;

/** What a `{ "$file" }` reference stands for. */
export type Media = Blob | 'other-part' | 'missing';

export const LESSON_NUMBERS = 1280;

// FRASES of juntar.js.
const PHRASES = new Set(['muito provável', 'provável', 'talvez', 'pouco provável']);
const HOW = new Set(['canto', 'foto', 'canto e foto', 'visto']);
const VERDICTS = new Set(['sim', 'talvez', 'nao']);

export const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
export const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isName = (value: unknown): value is string => isText(value) && value !== '';
// Names of species are keys of plain objects in the current app: one such as
// "constructor" or "toString" stops it from opening. The real ones begin with a capital letter.
export const isSpecies = (value: unknown): value is string => isText(value) && /^[A-Z]/.test(value);
const isSpeciesList = (value: unknown): boolean => Array.isArray(value) && value.every(isSpecies);
const isFlag = (value: unknown): value is boolean => typeof value === 'boolean';
export const isTime = (value: unknown): value is number => isNumber(value) && value >= 0;
export const isKey = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0;
const isPair = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 2 && value.every(isNumber);
const isRate = (value: unknown): boolean => isNumber(value) && value >= 8000 && value <= 192000;

export function isPlace(value: unknown): value is Place {
  return (
    isObject(value) &&
    isText(value.nome) &&
    isNumber(value.lat) &&
    Math.abs(value.lat) <= 90 &&
    isNumber(value.lon) &&
    Math.abs(value.lon) <= 180
  );
}

/** Notes that the item came in without something it had. */
type Trim = () => void;

/** Removes the field when it is there and is not what it should be. */
function spare(item: Fields, name: string, good: (value: unknown) => boolean, trim: Trim): void {
  if (item[name] !== undefined && !good(item[name])) {
    delete item[name];
    trim();
  }
}

/** The same, for a field whose null means "none". */
const spareOrNull = (item: Fields, name: string, good: (v: unknown) => boolean, trim: Trim) =>
  spare(item, name, (value) => value === null || good(value), trim);

/** The items of a list that pass; anything that is not a list becomes an empty one. */
function cleanList<T>(value: unknown, good: (item: unknown) => item is T, trim: Trim): T[] {
  const list = Array.isArray(value) ? value : [];
  const kept = list.filter(good);
  if (!Array.isArray(value) || kept.length !== list.length) {
    trim();
  }
  return kept;
}

function checkFinding(trim: Trim) {
  return (value: unknown): value is Fields => {
    if (!isObject(value) || !isSpecies(value.sci) || !isNumber(value.melhor)) {
      return false;
    }
    if (!isNumber(value.vezes)) {
      return false;
    }
    value.momentos = cleanList(value.momentos, (one): one is unknown => isPair(one), trim);
    spareOrNull(value, 'situacao', isText, trim);
    spare(value, 'rivais', isSpeciesList, trim);
    spare(value, 'uma', isFlag, trim);
    spare(value, 'treinada', isFlag, trim);
    return true;
  };
}

// What interpretar() of foto.js needs. Without it the app looks at the photo again.
function isLook(value: unknown): boolean {
  return (
    isObject(value) &&
    isNumber(value.anuro) &&
    isObject(value.outros) &&
    Object.values(value.outros).every(isNumber) &&
    Array.isArray(value.especies) &&
    value.especies.length > 0 &&
    value.especies.every(
      (one) => Array.isArray(one) && one.length === 2 && isSpecies(one[0]) && isNumber(one[1]),
    )
  );
}

function checkRecordPhoto(trim: Trim) {
  return (value: unknown): value is RecordPhoto => {
    if (!isObject(value) || !(isKey(value.id) || isText(value.id))) {
      return false;
    }
    spare(value, 'olhar', isLook, trim);
    spare(value, 'sim', isFlag, trim);
    return true;
  };
}

// conferir of julgar() (app.js). `bate` goes into an attribute as it is.
function isVerdict(value: unknown): boolean {
  const optional = (one: unknown) => one === undefined || one === null || isText(one);
  return (
    !value ||
    (isObject(value) &&
      VERDICTS.has(value.bate as string) &&
      isText(value.texto) &&
      isText(value.motivo) &&
      [value.qual, value.outra, value.sci].every(optional))
  );
}

/** null: the record stays out. Changes `value`, which is a copy made by the reading. */
export function checkRecord(
  value: Fields,
  trim: Trim,
): { value: Omit<RecordData, 'fotos'>; photos: RecordPhoto[] } | null {
  const { quando, origem, duracao } = value;
  if (!isTime(quando) || !isText(origem) || !isTime(duracao)) {
    return null;
  }
  spare(value, 'titulo', isText, trim);
  spare(value, 'taxa', isRate, trim);
  if (value.lugar !== null && !isPlace(value.lugar)) {
    value.lugar = null;
    trim();
  }
  // The list of records of the current app does not open without it.
  value.achados = cleanList(value.achados, checkFinding(trim), trim);
  spare(value, 'duvida', isSpeciesList, trim);
  spareOrNull(value, 'barulho', isText, trim);
  spare(value, 'resumo', isSpecies, trim);
  spare(value, 'parece', isText, trim);
  spare(value, 'anuro', isFlag, trim);
  spare(value, 'conferir', isVerdict, trim);
  const photos =
    value.fotos === undefined ? [] : cleanList(value.fotos, checkRecordPhoto(trim), trim);
  delete value.fotos;
  delete value.id;
  return { value: value as unknown as Omit<RecordData, 'fotos'>, photos };
}

export function checkEncounter(value: Fields, trim: Trim): EncounterData | null {
  if (!isSpecies(value.sci) || !isTime(value.quando) || !HOW.has(value.como as string)) {
    return null;
  }
  if (value.lugar !== null && !isPlace(value.lugar)) {
    value.lugar = null;
    trim();
  }
  spareOrNull(value, 'situacao', isText, trim);
  // Both are written as HTML by the current app (album.js).
  spare(
    value,
    'certeza',
    (one) =>
      isObject(one) &&
      isNumber(one.pct) &&
      one.pct >= 0 &&
      one.pct <= 100 &&
      PHRASES.has(one.texto as string),
    trim,
  );
  spareOrNull(value, 'gravacao', (one) => isKey(one) || isText(one), trim);
  spareOrNull(value, 'foto', isKey, trim);
  for (const name of ['gravacao', 'foto']) {
    if (value[name] === null) {
      delete value[name];
    }
  }
  delete value.id;
  return value as unknown as EncounterData;
}

/** The fields of a lesson but `x`, which is read apart. */
export function checkLesson(value: Fields, trim: Trim): boolean {
  if (!isSpecies(value.sci) || !isTime(value.quando)) {
    return false;
  }
  spare(value, 'origem', isText, trim);
  value.origem ??= '';
  spare(value, 'credito', isText, trim);
  spareOrNull(value, 'lugar', isPlace, trim);
  // montarEspecies() maps over them.
  spare(value, 'soa', isSpeciesList, trim);
  delete value.id;
  return true;
}

// The card of a species the model does not have: its texts are compared and split as texts.
function isCard(value: unknown): boolean {
  const texts = ['sci', 'pop', 'ap', 'en', 'fam', 'grupo', 'pa', 'intro'];
  return (
    isObject(value) &&
    texts.every((name) => value[name] === undefined || isText(value[name])) &&
    // The current app looks both up in plain objects: the eyes by the group, the count of the
    // album by the family.
    ![value.grupo, value.fam].some((name) => typeof name === 'string' && name in {}) &&
    ['inat', 'gbif'].every((name) => value[name] === undefined || isNumber(value[name]))
  );
}

/** Everything but `pesos`, which is read apart. null: the species stays out. */
export function checkTaught(value: Fields, trim: Trim): TaughtSpecies | null {
  const list = (good: (one: unknown) => boolean) => (one: unknown) =>
    one === undefined || (Array.isArray(one) && one.every(good));
  // montarEspecies() of app.js reads all of these when the current app opens.
  if (
    !isSpecies(value.sci) ||
    !isName(value.estado) ||
    !isNumber(value.am) ||
    !list(isSpecies)(value.parecidas) ||
    !list(isPair)(value.pontos) ||
    !list(isText)(value.creditos) ||
    !list(isSpecies)(value.gemeas) ||
    !(value.ficha === undefined || isCard(value.ficha)) ||
    (value.estado === 'sabe' && !isNumber(value.vies))
  ) {
    return null;
  }
  // Written to the page without protection by "O que eu ensinei" and by the species page.
  spare(
    value,
    'teste',
    (one) => isObject(one) && ['acertou', 'de', 'contra', 'falsos'].every((k) => isNumber(one[k])),
    trim,
  );
  spare(value, 'gravacoes', isNumber, trim);
  spare(value, 'noites', isNumber, trim);
  spare(value, 'uma', isFlag, trim);
  return value as TaughtSpecies;
}

/** The chosen preferences that have a value the app takes; the others stay out in silence. */
export function checkPreferences(value: Fields, codes: RegExp): Partial<Preferences> {
  const rules: { [K in keyof Preferences]: (one: unknown) => boolean } = {
    lugar: (one) => one === null || isPlace(one),
    sensibilidade: (one) => ['baixa', 'normal', 'alta'].includes(one as string),
    vermelha: isFlag,
    teste: isFlag,
    pais: (one) => one === null || (isText(one) && codes.test(one)),
    escopo: (one) => ['aqui', 'pais', 'minhas'].includes(one as string),
  };
  return Object.fromEntries(
    Object.entries(rules)
      .filter(([name, good]) => Object.hasOwn(value, name) && good(value[name]))
      .map(([name]) => [name, value[name]]),
  );
}
