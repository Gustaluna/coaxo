// readPhotoLook() and readWholeRecord() against interpretar() and juntarTudo(), with the real
// lugar.onnx.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readPhotoLook } from '@/certainty/read-photo';
import { readWholeRecord } from '@/certainty/read-record';
import { loadAppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import type { Finding, PhotoLook, RecordData } from '@/storage/types.ts';
import { readLegacy } from '../lib/legacy-source';
import { openLegacyPlaceModel } from '../model/legacy-place-model';
import { type LegacySpecies, legacyModel } from '../species/legacy-species';
import { legacyReading } from './legacy-rules';

const model = vi.hoisted(() => ({
  chances: null as null | ((at: unknown) => Promise<(number | null)[]>),
}));

// The app asks a Worker, which Node does not have: the same model is opened here.
vi.mock('@/model/model-client', () => ({
  placeChances: (at: unknown) => model.chances?.(at),
}));

const PLACES: [string, Place | null][] = [
  ['Recife', { nome: 'Recife', lat: -8.05, lon: -34.9 }],
  ['São Paulo', { nome: 'São Paulo', lat: -23.55, lon: -46.63 }],
  ['Lisboa', { nome: 'Lisboa', lat: 38.72, lon: -9.14 }],
  ['no place', null],
];
const WHEN = new Date(2026, 11, 31, 21).getTime();

let old: Awaited<ReturnType<typeof legacyReading>>;
let app: Record<string, unknown>;
let songs: string[];
let photoOnly: string;

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    return new Response(readLegacy(url.replace('/coaxo/', '')));
  });
  const species = await loadAppSpecies();
  const legacy: LegacySpecies[] = (await legacyModel()).species;
  model.chances = (await openLegacyPlaceModel(species.length)) as typeof model.chances;
  old = await legacyReading();
  const index = new Map(legacy.map((one, i) => [one.sci, i]));
  app = { especies: () => legacy, indice: () => index, chances: askModel };
  const byPhoto: string[] = JSON.parse(readLegacy('modelo/olho.json')).sci;
  songs = ['Boana faber', 'Rhinella diptycha', 'Boana albomarginata', 'Pelophylax perezi'];
  expect(songs.every((sci) => index.has(sci))).toBe(true);
  photoOnly = byPhoto.find((sci) => !index.has(sci)) as string;
  expect(photoOnly).toBeTruthy();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

// The current app asks with "semana"; the new one with "week".
function askModel({ lat, lon, semana }: { lat: number; lon: number; semana: number }) {
  return model.chances?.({ lat, lon, week: semana });
}

function look(anuro: number, outros: Record<string, number>, first = 0): PhotoLook {
  const names = [...songs, photoOnly, 'Nemo nemo'];
  const rotated = [...names.slice(first), ...names.slice(0, first)];
  const scores = [0.5, 0.2, 0.15, 0.1, 0.04, 0.01];
  return {
    anuro,
    outros,
    especies: rotated.map((sci, i) => [sci, scores[i] as number]),
  };
}

const LOOKS: [string, () => PhotoLook][] = [
  ['anuran', () => look(0.99, { lagarto: 0.01 })],
  ['anuran in doubt', () => look(0.92, { cobra: 0.05, ave: 0.03 })],
  ['tadpole', () => look(0.1, { girino: 0.6, ovos: 0.1 })],
  ['spawn', () => look(0.1, { girino: 0.1, ovos: 0.7 })],
  ['another animal', () => look(0.3, { inseto: 0.5, planta: 0.2 })],
  ['something unnamed', () => look(0.3, {})],
];

const finding = (sci: string, melhor: number): Finding => ({
  sci,
  melhor,
  vezes: 6,
  momentos: [[0, 9]],
  situacao: 'esperada',
  treinada: true,
  rivais: [],
});

function record(place: Place | null, achados: Finding[], looks: [PhotoLook, boolean?][]) {
  const fotos = looks.map(([olhar, sim], id) => ({ id, olhar, sim }));
  return {
    quando: WHEN,
    origem: 'microfone',
    duracao: 10,
    lugar: place,
    achados,
    fotos,
  } as RecordData;
}

describe.each(PLACES)('a record read in %s', (_, place) => {
  it.each(LOOKS)('reads the photo as the current app: %s', async (_name, build) => {
    const one = build();
    for (const sure of [false, true]) {
      expect(await readPhotoLook(one, place, WHEN, sure)).toEqual(
        await old.interpretar(app, structuredClone(one), place, WHEN, sure),
      );
    }
  });

  it('joins photo and song as the current app', async () => {
    const heard = [finding('Boana faber', 0.6), finding('Rhinella diptycha', 0.9)];
    const records = [
      record(place, heard, []),
      record(place, [], [[look(0.99, {})]]),
      // The photo agrees with the song, then does not, then is not an anuran.
      record(place, heard, [[look(0.99, {})]]),
      record(place, heard, [[look(0.99, {}, 3)]]),
      record(place, [finding('Boana faber', 0.1)], [[look(0.99, {}, 3)]]),
      record(place, heard, [[look(0.3, { inseto: 0.5 })]]),
      record(place, heard, [[look(0.3, { inseto: 0.5 }), true], [look(0.99, {}, 2)]]),
      record(place, [finding('Nemo nemo', 0.9)], [[look(0.99, {})]]),
    ];
    for (const one of records) {
      const expected = await old.juntarTudo(app, structuredClone(one));
      for (const photo of expected.fotos) {
        delete photo.mudou; // read nowhere in the current app, and not part of the contract
      }
      expect(await readWholeRecord(one)).toEqual(expected);
    }
  });
});

describe('a photo not looked at yet', () => {
  it('is left out, as in the current app, and the record is not changed', async () => {
    const one = record(PLACES[0]?.[1] ?? null, [finding('Boana faber', 0.6)], [[look(0.99, {})]]);
    one.fotos?.push({ id: 7 });
    const before = structuredClone(one);
    const reading = await readWholeRecord(one);
    expect(reading.fotos.map((photo) => photo.id)).toEqual([0]);
    expect(one).toEqual(before);
  });
});

// So that the comparisons above are not of empty or trivial readings.
it('reaches every outcome of a photo with a song', async () => {
  const place = PLACES[0]?.[1] ?? null;
  const heard = [finding('Boana faber', 0.6), finding('Rhinella diptycha', 0.9)];
  const read = (first: number) => readWholeRecord(record(place, heard, [[look(0.99, {}, first)]]));
  const agrees = await read(0);
  expect(agrees.fotos[0]?.combina).toBe('sim');
  expect(agrees.cantos.some((one) => one.comFoto)).toBe(true);
  expect(agrees.fotos[0]?.r.lista.some((one) => one.situacao === 'esperada')).toBe(true);
  // A singer that the photo does not show at all.
  const other = [finding('Scinax x-signatus', 0.95)];
  const differs = await readWholeRecord(record(place, other, [[look(0.99, {})]]));
  expect(differs.fotos[0]?.combina).toBe('nao');
});
