import { describe, expect, it } from 'vitest';
import { bringsNothing, type Current, planMerge } from '@/backup/merge-plan';
import type { ValidBackup } from '@/backup/validate';

const blob = (text: string) => new Blob([text]);
const photo = (name: string) => ({
  corte: blob(name),
  inteira: blob(`${name}!`),
  quadro: { x: 0.5, y: 0.5, z: 1 },
});
const print = (name: string) => ({ corte: name, inteira: `${name}!` });
const filePhoto = (key: number, name: string) => ({
  key,
  value: photo(name),
  waiting: false,
  split: false,
  print: print(name),
});
const value = (quando: number, titulo = '') => ({
  quando,
  origem: 'arquivo',
  titulo,
  duracao: 6,
  lugar: null,
  achados: [],
});
const record = (key: number, quando: number, ids: number[] = [], sound: Blob | null = null) => ({
  key,
  value: value(quando),
  photos: ids.map((id) => ({ id })),
  sound,
});
const meeting = (key: number, sci: string, more: object = {}) => ({
  key,
  value: { sci, quando: key, lugar: null, como: 'canto' as const, ...more },
});
const lesson = (sci: string, quando: number) => ({
  sci,
  quando,
  origem: 'minha',
  x: new Float32Array(1280),
});

const backup = (more: Partial<ValidBackup> = {}): ValidBackup => ({
  createdAt: 1,
  parts: { total: 1, present: [1] },
  records: [],
  photos: [],
  encounters: [],
  lessons: [],
  taught: [],
  heldSpecies: [],
  preferences: {},
  covers: {},
  missing: [],
  leftOut: {},
  trimmed: {},
  ...more,
});

type Stored = { fotos?: { id: number | string }[] };

/** What is here. Photos are given by name, which is also their print. */
function current(
  more: {
    records?: [number, number, Stored['fotos']?][];
    photos?: [number, string][];
    sounds?: number[];
    encounters?: [number, object][];
    lessons?: [number, ReturnType<typeof lesson>][];
    taught?: string[];
    stored?: string[];
    covers?: Record<string, number | 'app'>;
  } = {},
): Current {
  return {
    fichas: (more.records ?? []).map(([key, quando, fotos]) => ({
      key,
      value: { ...value(quando), id: key, ...(fotos ? { fotos } : {}) },
    })),
    sons: (more.sounds ?? []).map((key) => ({ key, value: blob('s') })),
    fotos: (more.photos ?? []).map(([key, name]) => ({ key, value: photo(name) })),
    encontros: (more.encounters ?? []).map(([key, data]) => ({ key, value: data })),
    licoes: (more.lessons ?? []).map(([key, one]) => ({ key, value: one })),
    ensinadas: (more.taught ?? []).map((sci) => ({ key: sci, value: { sci, estado: 'sabia' } })),
    prints: new Map((more.photos ?? []).map(([key, name]) => [key, print(name)])),
    stored: new Set(more.stored),
    covers: more.covers ?? {},
  };
}

describe('an empty device', () => {
  it('takes everything, with new links', () => {
    const file = backup({
      records: [record(5, 10, [7], blob('s'))],
      photos: [filePhoto(7, 'a'), filePhoto(8, 'loose')],
      encounters: [meeting(1, 'A b', { gravacao: 5, foto: 7 }), meeting(2, 'A c', { gravacao: 9 })],
      covers: { 'A b': 8, 'A c': 'app' },
      preferences: { teste: false },
    });
    const plan = planMerge(file, current());
    expect(plan.batch.photos).toHaveLength(2);
    expect(plan.batch.records[0]?.photos).toEqual([{ link: { added: 0 } }]);
    expect(plan.batch.records[0]?.sound).toBeDefined();
    expect(plan.batch.encounters.map(({ record: r, photo: p }) => [r, p])).toEqual([
      [{ added: 0 }, { added: 0 }],
      // The record of the other was deleted there.
      [null, null],
    ]);
    expect(plan.covers).toEqual({ 'A b': { added: 1 }, 'A c': 'app' });
    expect(plan.preferences).toEqual({ teste: false });
    expect(plan.counts.fichas).toEqual({ total: 1, added: 1, here: 0 });
  });
});

describe('what is already here', () => {
  it('is left as it is, and nothing is new', () => {
    const file = backup({
      records: [record(1, 10, [1], blob('s')), record(2, 10, [2], blob('s'))],
      photos: [filePhoto(1, 'a'), filePhoto(2, 'b'), filePhoto(3, 'loose')],
      encounters: [meeting(1, 'A b', { gravacao: 1, foto: 1 }), meeting(2, 'A b', { gravacao: 9 })],
      lessons: [lesson('A b', 1), lesson('A b', 1)],
      taught: [{ sci: 'A b', estado: 'sabia' }],
      covers: { 'A b': 3 },
      preferences: { lugar: null },
    });
    const here = current({
      records: [
        [4, 10, [{ id: 40 }]],
        [6, 10, [{ id: 41 }]],
      ],
      // The frame of the first was adjusted here: the images changed, the place did not.
      photos: [
        [40, 'a, adjusted'],
        [41, 'b'],
        [42, 'loose'],
      ],
      sounds: [4, 6],
      encounters: [
        [8, { ...meeting(1, 'A b').value, gravacao: 4, foto: 40 }],
        [9, { ...meeting(2, 'A b').value, gravacao: 500 }],
      ],
      lessons: [
        [1, lesson('A b', 1)],
        [2, lesson('A b', 1)],
      ],
      taught: ['A b'],
      stored: ['lugar'],
      covers: { 'A b': 99 },
    });
    const plan = planMerge(file, here);
    expect(bringsNothing(plan)).toBe(true);
    expect(plan.lessonsLeftOut).toEqual([]);
    expect(plan.counts.fichas).toEqual({ total: 2, added: 0, here: 2 });
    expect(plan.counts.fotos).toEqual({ total: 3, added: 0, here: 3 });
  });

  it('matches twins in the order of the key, and adds the ones left over', () => {
    const file = backup({ records: [record(1, 10), record(2, 10), record(3, 10)] });
    const plan = planMerge(file, current({ records: [[9, 10]] }));
    expect(plan.batch.records).toHaveLength(2);
    expect(plan.counts.fichas).toEqual({ total: 3, added: 2, here: 1 });
  });

  it('brings back a record deleted here, with the photo the album kept', () => {
    const file = backup({
      records: [record(1, 10, [1])],
      photos: [filePhoto(1, 'a')],
      encounters: [meeting(1, 'A b', { gravacao: 1, foto: 1 })],
    });
    const plan = planMerge(
      file,
      current({ photos: [[5, 'a']], encounters: [[1, { ...meeting(1, 'A b').value, foto: 5 }]] }),
    );
    expect(plan.batch.records[0]?.photos).toEqual([{ link: { existing: 5 } }]);
    expect(plan.batch.photos).toEqual([]);
    expect(plan.batch.links.encounters).toEqual([{ encounter: 1, record: { added: 0 } }]);
  });

  it('does not share a photo that belongs to another record', () => {
    const file = backup({ records: [record(1, 20, [1])], photos: [filePhoto(1, 'a')] });
    const plan = planMerge(file, current({ records: [[3, 10, [{ id: 5 }]]], photos: [[5, 'a']] }));
    expect(plan.batch.photos).toHaveLength(1);
  });

  it('fills the sound, the photo and the links that are empty', () => {
    const file = backup({
      records: [record(1, 10, [1], blob('s'))],
      photos: [filePhoto(1, 'a')],
      encounters: [meeting(1, 'A b', { gravacao: 1, foto: 1 })],
    });
    const plan = planMerge(
      file,
      current({
        records: [[3, 10, [{ id: 'solta1' }]]],
        encounters: [[7, { ...meeting(1, 'A b').value, gravacao: 'solta2' }]],
      }),
    );
    expect(plan.batch.sounds).toEqual([{ record: 3, sound: expect.any(Blob) }]);
    expect(plan.batch.links.recordPhotos).toEqual([{ record: 3, index: 0, photo: { added: 0 } }]);
    expect(plan.batch.links.encounters).toEqual([
      { encounter: 7, record: { existing: 3 }, photo: { added: 0 } },
    ]);
  });

  it('adds no photo beyond the ones of the record here', () => {
    const file = backup({
      records: [record(1, 10, [1, 2])],
      photos: [filePhoto(1, 'a'), filePhoto(2, 'b')],
    });
    const plan = planMerge(file, current({ records: [[3, 10, [{ id: 5 }]]], photos: [[5, 'a']] }));
    expect(bringsNothing(plan)).toBe(true);
  });

  it('keeps out a photo that waits for another part', () => {
    const file = backup({
      records: [record(1, 10, [1])],
      photos: [{ ...filePhoto(1, 'a'), value: null, waiting: true, split: true }],
    });
    const plan = planMerge(file, current());
    expect(plan.batch.records[0]?.photos).toEqual([{ link: null }]);
    expect(plan.batch.photos).toEqual([]);
    expect(plan.waiting.photos).toBe(1);
    // Already here: it does not wait for anything.
    expect(planMerge(file, current({ photos: [[5, 'a']] })).waiting.photos).toBe(0);
  });
});

describe('lessons', () => {
  const file = backup({
    lessons: [lesson('A b', 1), lesson('A b', 2), lesson('A c', 3)],
    taught: [
      { sci: 'A b', estado: 'sabia' },
      { sci: 'A c', estado: 'sabia' },
    ],
  });

  it('come only for a species with nothing here', () => {
    const plan = planMerge(file, current({ lessons: [[1, lesson('A b', 1)]] }));
    expect(plan.batch.lessons.map((one) => one.sci)).toEqual(['A c']);
    expect(plan.batch.taught.map((one) => one.sci)).toEqual(['A c']);
    expect(plan.lessonsLeftOut).toEqual(['A b']);
  });

  it('do not come for a species only taught here', () => {
    const plan = planMerge(file, current({ taught: ['A c'] }));
    expect(plan.lessonsLeftOut).toEqual(['A c']);
    expect(plan.batch.lessons).toHaveLength(2);
  });
});

it('plans 5,000 records and 10,000 encounters in less than 2 s', () => {
  const many = <T>(n: number, make: (i: number) => T) =>
    Array.from({ length: n }, (_, i) => make(i));
  const file = backup({
    records: many(5000, (i) => record(i + 1, i, [i + 1])),
    photos: many(5000, (i) => filePhoto(i + 1, `p${i}`)),
    encounters: many(10_000, (i) => meeting(i + 1, 'A b', { gravacao: (i % 5000) + 1 })),
  });
  const here = current({
    records: many(2500, (i) => [i + 1, i, [{ id: i + 1 }]]),
    photos: many(2500, (i) => [i + 1, `p${i}`]),
    encounters: many(5000, (i) => [i + 1, meeting(i + 1, 'A b').value]),
  });
  const start = performance.now();
  const plan = planMerge(file, here);
  expect(performance.now() - start).toBeLessThan(2000);
  expect(plan.batch.records).toHaveLength(2500);
  expect(plan.batch.encounters).toHaveLength(5000);
});
