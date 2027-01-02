import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type ValidBackup, validateBackup } from '@/backup/validate';
import {
  type Archive,
  closeArchive,
  exportParts,
  media,
  numbers,
  openArchive,
  PLACE,
  replaceFile,
  snapshot,
  zip,
} from './make-zip';

const EXAMPLE = resolve(import.meta.dirname, '../../../../testes/exemplos/backup-v1.zip');

const check = (files: Blob[], signal = new AbortController().signal) =>
  validateBackup(files, { signal, onProgress: () => undefined });

const refusal = (reason: string) => expect.objectContaining({ reason });

/** Validates the export of snapshot() after `change`. */
async function changed(change: (archive: Archive) => unknown): Promise<ValidBackup> {
  const archive = await openArchive();
  await change(archive);
  return check([await closeArchive(archive)]);
}

const value = (archive: Archive, store: string) =>
  archive.backup.stores[store]?.[0]?.value as Record<string, unknown>;

const record = (backup: ValidBackup) => backup.records[0]?.value as Record<string, unknown>;

describe('the example of the repository', () => {
  it('is read whole, with its missing item and its texts as they are', async () => {
    const backup = await check([new Blob([readFileSync(EXAMPLE)])]);
    expect(backup.parts).toEqual({ total: 1, present: [1] });
    expect(backup.records).toHaveLength(3);
    expect(backup.photos).toHaveLength(2);
    expect(backup.encounters).toHaveLength(3);
    expect(backup.lessons).toHaveLength(4);
    expect(backup.taught).toHaveLength(3);
    expect(backup.records.map((one) => one.sound && typeof one.sound)).toEqual([
      'object',
      'string',
      null,
    ]);
    expect(backup.records[1]?.sound).toBe('missing');
    expect(backup.missing).toEqual([expect.objectContaining({ store: 'sons', key: 2 })]);
    expect(backup.records[0]?.value.titulo).toBe('<b>Brejo</b> à noite');
    expect(backup.encounters[0]?.value.lugar?.nome).toBe('Lugar <b>inventado</b>, São João');
    expect(backup.covers).toEqual({ 'Boana boans': 2, 'Boana faber': 'app' });
    expect(backup.preferences).toMatchObject({ escopo: 'minhas', vermelha: false });
    expect(backup.taught[0]?.pesos).toBeInstanceOf(Float32Array);
    expect(backup.leftOut).toEqual({});
    expect(backup.trimmed).toEqual({});
  });
});

describe('what the current app exports', () => {
  /** Enough media to need three parts. */
  const split = () => exportParts(snapshot(), { maxPartBytes: 6000 });

  it('is taken in one part and in three, in any order', async () => {
    const [whole] = await exportParts(snapshot());
    const parts = await split();
    expect(parts.length).toBeGreaterThanOrEqual(2);
    const one = await check([whole as Blob]);
    const all = await check([...parts].reverse());
    expect(all.parts.present).toEqual(parts.map((_, i) => i + 1));
    expect(all.records.map((r) => r.value)).toEqual(one.records.map((r) => r.value));
    expect(all.lessons).toEqual(one.lessons);
    expect(all.photos.every((photo) => photo.value)).toBe(true);
    expect(all.heldSpecies).toEqual([]);
  });

  it('waits for the part of what is split between two', async () => {
    const parts = await exportParts(snapshot(), { maxPartEntries: 3 });
    // One medium in each part: the crop and the whole photo are apart.
    const first = await check([parts[1] as Blob]);
    expect(first.records[0]?.sound).toBe('other-part');
    expect(first.photos[0]).toMatchObject({ value: null, waiting: true, split: true });
    expect(first.heldSpecies).toEqual(['Boana faber']);
    expect(first.lessons).toEqual([]);
    expect(first.taught).toEqual([]);
  });
});

describe('a file that is refused whole', () => {
  it.each<[string, string, (archive: Archive) => unknown]>([
    ['another format', 'not-a-backup', ({ backup }) => (backup.format = 'zip')],
    ['a newer version', 'newer-version', ({ backup }) => (backup.version = 2)],
    ['a version that is no number', 'damaged', ({ backup }) => (backup.version = '1')],
    ['no exportId', 'damaged', ({ backup }) => delete backup.exportId],
    ['a part out of range', 'damaged', ({ backup }) => (backup.part = { number: 2, total: 1 })],
    ['a store that is no list', 'damaged', ({ backup }) => (backup.stores.fotos = {} as never)],
    ['counts that disagree', 'damaged', ({ backup }) => (backup.counts.fichas = 2)],
    [
      'a reference to no file',
      'damaged',
      (a) => (value(a, 'licoes').x = { $file: 'licoes/9-x.f32', array: 'float32', length: 1280 }),
    ],
    ['a listed file that is not there', 'damaged', ({ files }) => files.delete('sons/1.wav')],
    [
      'a file that changed',
      'damaged',
      ({ files }) => files.set('sons/1.wav', media('sound two', 'audio/wav')),
    ],
    [
      'a size that is not the one said',
      'damaged',
      ({ backup }) => Object.assign(backup.files['sons/1.wav'] as object, { bytes: 1 }),
    ],
    [
      'a strange path in the list',
      'damaged',
      ({ backup }) => (backup.files['../x'] = backup.files['sons/1.wav'] as never),
    ],
  ])('%s', async (_name, reason, change) => {
    await expect(changed(change)).rejects.toEqual(refusal(reason));
  });

  it('is not ours without backup.json, or with one that is no JSON', async () => {
    await expect(check([await zip([['README.txt', media('oi')]])])).rejects.toEqual(
      refusal('not-a-backup'),
    );
    const archive = await openArchive();
    await expect(check([await closeArchive(archive, '<html>')])).rejects.toEqual(
      refusal('not-a-backup'),
    );
  });

  it('is damaged when nested without end', async () => {
    const archive = await openArchive();
    value(archive, 'fichas').novo = 'here';
    const text = JSON.stringify(archive.backup).replace(
      '"here"',
      `${'['.repeat(100_000)}${']'.repeat(100_000)}`,
    );
    await expect(check([await closeArchive(archive, text)])).rejects.toEqual(refusal('damaged'));
  });

  it('refuses parts of two copies, and parts that disagree', async () => {
    const [a, b] = [await openArchive(), await openArchive()];
    await expect(check([await closeArchive(a), await closeArchive(b)])).rejects.toEqual(
      refusal('different-exports'),
    );
    const other = await openArchive();
    other.backup.exportId = a.backup.exportId;
    other.backup.createdAt = 1;
    await expect(check([await closeArchive(a), await closeArchive(other)])).rejects.toEqual(
      refusal('damaged'),
    );
  });

  it('stops when cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const [file] = await exportParts(snapshot());
    await expect(check([file as Blob], controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});

describe('an item that is damaged stays out, alone', () => {
  it.each<[string, string, string, unknown]>([
    ['fichas', 'quando', 'fichas', null],
    ['fichas', 'quando', 'fichas', -1],
    ['fichas', 'duracao', 'fichas', '6'],
    ['fichas', 'origem', 'fichas', 5],
    ['encontros', 'sci', 'encontros', ''],
    ['encontros', 'quando', 'encontros', null],
    ['encontros', 'como', 'encontros', 'ouvido'],
    ['encontros', 'como', 'encontros', null],
    ['licoes', 'sci', 'licoes', 5],
    ['licoes', 'x', 'licoes', { $file: 'licoes/1-x.f32', array: 'float32', length: 1279 }],
    ['ensinadas', 'am', 'ensinadas', '1'],
    ['ensinadas', 'vies', 'ensinadas', null],
    ['ensinadas', 'pesos', 'ensinadas', [1, 2]],
    ['ensinadas', 'parecidas', 'ensinadas', 'Boana'],
    ['ensinadas', 'pontos', 'ensinadas', [null]],
    ['ensinadas', 'creditos', 'ensinadas', [1]],
    ['ensinadas', 'gemeas', 'ensinadas', {}],
    ['ensinadas', 'ficha', 'ensinadas', 'x'],
    ['ensinadas', 'ficha', 'ensinadas', { pop: 5 }],
    ['fotos', 'de', 'fotos', { id: '1" onmouseover="alert(1)', autor: 'x', lic: 'cc-by' }],
  ])('%s.%s = %j', async (store, field, counted, bad) => {
    const backup = await changed((archive) => {
      value(archive, store)[field] = bad;
    });
    expect(backup.leftOut).toEqual({ [counted]: 1 });
  });

  it('numbers that are not finite leave the lesson and the species out', async () => {
    const backup = await changed(async (archive) => {
      const bad = numbers(1);
      bad[3] = Number.NaN;
      await replaceFile(archive, 'licoes/1-x.f32', new Blob([bad]));
      await replaceFile(archive, 'ensinadas/0-pesos.f32', new Blob([bad]));
    });
    expect(backup.leftOut).toEqual({ licoes: 1, ensinadas: 1 });
  });

  it('a key that is no number, or comes twice', async () => {
    const backup = await changed(({ backup: { stores, counts } }) => {
      const rows = stores.encontros as { key: unknown; value: never }[];
      rows.push({ ...(rows[0] as object), key: 1 } as never);
      rows.push({ ...(rows[0] as object), key: '2' } as never);
      counts.encontros = 3;
    });
    expect(backup.encounters).toHaveLength(1);
    expect(backup.leftOut).toEqual({ encontros: 2 });
  });
});

describe('a field that can be spared leaves alone', () => {
  const finding = (a: Archive) =>
    (value(a, 'fichas').achados as Record<string, unknown>[])[0] as Record<string, unknown>;

  it.each<[string, string, unknown]>([
    ['encontros', 'certeza', { pct: 101, texto: 'provável' }],
    ['encontros', 'certeza', { pct: 50, texto: '<img src=x onerror=alert(1)>' }],
    ['encontros', 'certeza', { pct: '50', texto: 'provável' }],
    ['encontros', 'lugar', { nome: 'x', lat: 91, lon: 0 }],
    ['encontros', 'lugar', { nome: 'x', lat: 0, lon: -181 }],
    ['encontros', 'situacao', 3],
    ['encontros', 'gravacao', { a: 1 }],
    ['encontros', 'foto', '1'],
    ['fichas', 'lugar', { nome: 1, lat: 0, lon: 0 }],
    ['fichas', 'achados', 'x'],
    ['fichas', 'taxa', 100],
    ['fichas', 'titulo', 5],
    ['fichas', 'duvida', [1]],
    ['fichas', 'barulho', 1],
    ['fichas', 'conferir', { bate: '"><img src=x>', texto: 'a', motivo: 'b' }],
    ['fichas', 'fotos', 'x'],
    ['ensinadas', 'teste', { acertou: '<img src=x>', de: 1, contra: 1, falsos: 0 }],
    ['ensinadas', 'gravacoes', '<i>'],
    ['licoes', 'lugar', { nome: 'x' }],
    ['licoes', 'soa', 'Boana'],
  ])('%s.%s = %j', async (store, field, bad) => {
    const backup = await changed((archive) => {
      value(archive, store)[field] = bad;
    });
    expect(backup.leftOut).toEqual({});
    expect(backup.trimmed).toEqual({ [store]: 1 });
    const item = {
      encontros: backup.encounters[0]?.value,
      fichas: record(backup),
      ensinadas: backup.taught[0],
      licoes: backup.lessons[0],
    }[store] as Record<string, unknown>;
    expect(item[field]).not.toEqual(bad);
  });

  it('one of the moments, and what the model saw in a photo', async () => {
    const backup = await changed((archive) => {
      finding(archive).momentos = [[0, 3], ['<img>', 1], null];
      const [photo] = value(archive, 'fichas').fotos as Record<string, unknown>[];
      (photo as Record<string, unknown>).olhar = { anuro: 'x' };
    });
    expect(backup.records[0]?.value.achados[0]?.momentos).toEqual([[0, 3]]);
    expect(backup.records[0]?.photos).toEqual([{ id: 1 }]);
    expect(backup.trimmed).toEqual({ fichas: 1 });
  });

  it('keeps the version of the model as it came, text or number', async () => {
    for (const versao of ['2026-12-29', 1]) {
      const backup = await changed((archive) => {
        const [photo] = value(archive, 'fichas').fotos as { olhar: Record<string, unknown> }[];
        (photo as { olhar: Record<string, unknown> }).olhar.versao = versao;
      });
      expect(backup.records[0]?.photos[0]?.olhar?.versao).toBe(versao);
      expect(backup.trimmed).toEqual({});
    }
  });

  it('a photo with no frame gets the middle one', async () => {
    const backup = await changed((archive) => {
      value(archive, 'fotos').quadro = null;
    });
    expect(backup.photos[0]?.value?.quadro).toEqual({ x: 0.5, y: 0.5, z: 1 });
    expect(backup.trimmed).toEqual({ fotos: 1 });
  });
});

describe('a species name that does not begin with a capital letter', () => {
  // The current app looks these up in plain objects: "constructor" or "toString" stop it from
  // opening, or a record from opening.
  const BAD = ['constructor', 'constructor x', 'toString', 'boana boans', ''];
  const first = (a: Archive, field: string) =>
    (value(a, 'fichas')[field] as Record<string, unknown>[])[0] as Record<string, unknown>;

  it.each(BAD)('leaves the taught species out: %j', async (bad) => {
    const backup = await changed((a) => {
      value(a, 'ensinadas').sci = bad;
    });
    expect(backup.taught).toEqual([]);
    expect(backup.leftOut).toEqual({ ensinadas: 1 });
  });

  it.each(BAD)('leaves the encounter out: %j', async (bad) => {
    const backup = await changed((a) => {
      value(a, 'encontros').sci = bad;
    });
    expect(backup.encounters).toEqual([]);
    expect(backup.leftOut).toEqual({ encontros: 1 });
  });

  it.each(BAD)('leaves the lesson out: %j', async (bad) => {
    const backup = await changed((a) => {
      value(a, 'licoes').sci = bad;
    });
    expect(backup.lessons).toEqual([]);
    expect(backup.leftOut).toEqual({ licoes: 1 });
  });

  it.each(BAD)('takes the finding out of the record: %j', async (bad) => {
    const backup = await changed((a) => {
      first(a, 'achados').sci = bad;
    });
    expect(backup.records[0]?.value.achados).toEqual([]);
    expect(backup.trimmed).toEqual({ fichas: 1 });
  });

  it.each(BAD)('drops what the model saw in the photo: %j', async (bad) => {
    const backup = await changed((a) => {
      const look = first(a, 'fotos').olhar as { especies: unknown[] };
      look.especies = [[bad, 0.8]];
    });
    expect(backup.records[0]?.photos).toEqual([{ id: 1 }]);
    expect(backup.trimmed).toEqual({ fichas: 1 });
  });

  it.each<[string, string, unknown]>([
    ['fichas', 'duvida', ['constructor']],
    ['fichas', 'resumo', 'toString'],
    ['licoes', 'soa', ['constructor x']],
  ])('is spared in %s.%s too', async (store, field, bad) => {
    const backup = await changed((a) => {
      value(a, store)[field] = bad;
    });
    expect(backup.leftOut).toEqual({});
    expect(backup.trimmed).toEqual({ [store]: 1 });
  });

  it.each<[string, unknown]>([
    ['parecidas', ['constructor']],
    ['gemeas', ['toString']],
    ['ficha', { grupo: 'constructor' }],
    ['ficha', { fam: 'constructor' }],
    ['ficha', { fam: '__proto__' }],
  ])('leaves out a taught species with it in %s', async (field, bad) => {
    const backup = await changed((a) => {
      value(a, 'ensinadas')[field] = bad;
    });
    expect(backup.leftOut).toEqual({ ensinadas: 1 });
  });

  it('is not taken as the species of a cover', async () => {
    const archive = await openArchive(snapshot(), { capas: { toString: 1, 'Boana boans': 1 } });
    const backup = await check([await closeArchive(archive)]);
    expect(backup.covers).toEqual({ 'Boana boans': 1 });
  });
});

describe('media that is damaged and not listed as missing is counted', () => {
  const gone = (a: Archive, store: string) => {
    (a.backup.stores[store]?.[0] as { value: unknown }).value = null;
  };

  it('a sound', async () => {
    const backup = await changed((a) => gone(a, 'sons'));
    expect(backup.records[0]?.sound).toBe('missing');
    expect(backup.leftOut).toEqual({ sons: 1 });
  });

  it('both images of a photo', async () => {
    const backup = await changed((a) => {
      value(a, 'fotos').corte = null;
      value(a, 'fotos').inteira = 'x';
    });
    expect(backup.photos).toEqual([]);
    expect(backup.leftOut).toEqual({ fotos: 1 });
  });

  it('one image of a photo, replaced by the other', async () => {
    const backup = await changed((a) => {
      value(a, 'fotos').inteira = null;
    });
    expect(backup.leftOut).toEqual({});
    expect(backup.trimmed).toEqual({ fotos: 1 });
  });

  it('the numbers of a lesson and of a species', async () => {
    const backup = await changed((a) => {
      value(a, 'licoes').x = null;
      value(a, 'ensinadas').pesos = null;
    });
    expect(backup.leftOut).toEqual({ licoes: 1, ensinadas: 1 });
  });

  it('but not what the export itself could not read', async () => {
    const backup = await changed((a) => {
      gone(a, 'sons');
      value(a, 'fotos').corte = null;
      value(a, 'fotos').inteira = null;
      value(a, 'licoes').x = null;
      value(a, 'ensinadas').pesos = null;
      a.backup.missing = [
        { store: 'sons', key: 1, path: '' },
        { store: 'fotos', key: 1, path: 'corte' },
        { store: 'fotos', key: 1, path: 'inteira' },
        { store: 'licoes', key: 1, path: 'x' },
        { store: 'ensinadas', key: 'Boana faber', path: 'pesos' },
      ];
    });
    expect(backup.leftOut).toEqual({});
    expect(backup.trimmed).toEqual({});
  });
});

describe('the rest', () => {
  it('uses one image for both when only one could be read', async () => {
    const backup = await changed((archive) => {
      value(archive, 'fotos').inteira = null;
    });
    const photo = backup.photos[0];
    expect(await photo?.value?.inteira.text()).toBe('crop');
    expect(photo?.print.inteira).toBe(photo?.print.corte);
  });

  it('never keeps a page or a drawing as a photo', async () => {
    const backup = await changed(({ backup: { files } }) => {
      Object.assign(files['fotos/1-corte.jpg'] as object, { type: 'text/html' });
    });
    expect(backup.photos[0]?.value?.corte.type).toBe('application/octet-stream');
    expect(backup.photos[0]?.value?.inteira.type).toBe('image/jpeg');
  });

  it('keeps unknown fields, but never the ones that reach the prototype', async () => {
    const archive = await openArchive();
    value(archive, 'fichas').novo = { texto: '<b>', here: 1 };
    const text = JSON.stringify(archive.backup).replace(
      '"here":1',
      '"__proto__":{"a":1},"constructor":2,"prototype":3,"here":1',
    );
    const backup = await check([await closeArchive(archive, text)]);
    expect(record(backup).novo).toEqual({ texto: '<b>', here: 1 });
    expect(Object.keys(record(backup).novo as object)).toEqual(['texto', 'here']);
    expect(({} as Record<string, unknown>).a).toBeUndefined();
  });

  it('takes only the preferences the app accepts', async () => {
    const preferences = {
      lugar: PLACE,
      sensibilidade: 'enorme',
      vermelha: 1,
      teste: false,
      pais: '<b>',
      escopo: 'pais',
      capas: { 'Boana boans': '1"', 'Boana faber': 'app' },
      fotos: 'Recife',
    };
    const archive = await openArchive(snapshot(), preferences);
    const backup = await check([await closeArchive(archive)]);
    expect(backup.preferences).toEqual({ lugar: PLACE, teste: false, escopo: 'pais' });
    expect(backup.covers).toEqual({ 'Boana faber': 'app' });
  });
});
