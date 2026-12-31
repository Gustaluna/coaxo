// Tests the data half of "export my album" without a browser: the database snapshot, the counts,
// backup.json, README.txt, the parts and the missing media.
// Run: node testes/testar_exportar.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const legacy = path.join(root, 'apps', 'legacy');
const app = existsSync(legacy) ? legacy : path.join(root, 'app');

// Stand-in for app/zip-writer.js, used only while that file does not exist.
const ZIP_STAND_IN = `
import { crc32 } from 'node:zlib';
export async function crc32OfBlob(blob, { onBytes, signal } = {}) {
  let crc = 0;
  for (let at = 0; at < blob.size; at += 4_000_000) {
    signal?.throwIfAborted();
    const chunk = new Uint8Array(await blob.slice(at, at + 4_000_000).arrayBuffer());
    crc = crc32(chunk, crc);
    onBytes?.(chunk.length);
  }
  return crc;
}
export function buildZip(entries) {
  const bytes = (...fields) => {
    const view = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)));
    let at = 0;
    for (const [size, value] of fields) {
      view[size === 2 ? 'setUint16' : 'setUint32'](at, value, true);
      at += size;
    }
    return view.buffer;
  };
  const local = [];
  const index = [];
  let offset = 0;
  for (const { path, blob, crc32 } of entries) {
    const name = new TextEncoder().encode(path);
    const shared = [[2, 20], [2, 0], [2, 0], [2, 0], [2, 33], [4, crc32], [4, blob.size],
      [4, blob.size], [2, name.length], [2, 0]];
    local.push(bytes([4, 0x04034b50], ...shared), name, blob);
    index.push(bytes([4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0],
      [4, offset]), name);
    offset += 30 + name.length + blob.size;
  }
  const size = entries.reduce((n, e) => n + 46 + new TextEncoder().encode(e.path).length, 0);
  const end = bytes([4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length],
    [4, size], [4, offset], [2, 0]);
  return new Blob([...local, ...index, end], { type: 'application/zip' });
}
`;

const work = mkdtempSync(path.join(tmpdir(), 'coaxo-export-'));
writeFileSync(path.join(work, 'package.json'), '{"type":"module"}');
for (const file of ['album-export.js', 'gravacoes.js']) {
  copyFileSync(path.join(app, file), path.join(work, file));
}
const realZip = path.join(app, 'zip-writer.js');
if (existsSync(realZip)) {
  copyFileSync(realZip, path.join(work, 'zip-writer.js'));
} else {
  writeFileSync(path.join(work, 'zip-writer.js'), ZIP_STAND_IN);
  console.log('  (app/zip-writer.js is not here yet: using the stand-in)');
}
const load = (file) => import(pathToFileURL(path.join(work, file)).href);
const { prepareExport, readPreferences, summarize, MAX_PART_BYTES } =
  await load('album-export.js');

const tests = [];
const test = (name, run) => tests.push({ name, run });

const NOW = new Date(2026, 11, 31, 15, 30).getTime();
const blob = (size, type, fill = 1) => new Blob([new Uint8Array(size).fill(fill)], { type });
// Values that a 16-bit or rounded copy would change.
const floats = () => new Float32Array([0.1, -1 / 3, 1e-20, 3.4e38, -0]);

function sample() {
  return {
    fichas: [
      {
        key: 12,
        value: {
          id: 12,
          quando: 1,
          origem: 'microfone',
          titulo: undefined,
          fotos: [{ id: 7 }, { id: 'solta1' }],
        },
      },
    ],
    sons: [{ key: 12, value: blob(1000, 'audio/wav', 2) }],
    fotos: [
      {
        key: 7,
        value: {
          corte: blob(300, 'image/jpeg', 3),
          inteira: blob(500, 'image/webp', 4),
          quadro: { x: 0.5, y: 0.5, z: 1 },
        },
      },
    ],
    encontros: [
      { key: 1, value: { id: 1, sci: 'Boana boans', gravacao: 12, foto: 7 } },
      // The record was deleted: the link stays broken.
      { key: 2, value: { id: 2, sci: 'Boana faber', gravacao: 99, foto: null } },
    ],
    licoes: [
      { key: 1, value: { id: 1, sci: 'Boana boans', x: floats() } },
      { key: 2, value: { id: 2, sci: 'Boana boans', x: floats() } },
      { key: 3, value: { id: 3, sci: 'Scinax x-signatus', x: floats() } },
    ],
    ensinadas: [
      { key: 'Boana boans', value: { sci: 'Boana boans', estado: 'sabe', pesos: floats() } },
    ],
  };
}
const preferences = { lugar: null, capas: { 'Boana boans': 7 } };
const run = (extra = {}) =>
  prepareExport({ snapshot: sample(), preferences, appVersion: '10.2', now: NOW, ...extra });

// Reads a stored ZIP through its index, checking every CRC-32 on the way.
async function unzip(part) {
  const zip = part.build();
  assert.equal(zip.size, part.bytes, 'announced size');
  const data = Buffer.from(await zip.arrayBuffer());
  const end = data.length - 22;
  let at = data.readUInt32LE(end + 16);
  const entries = new Map();
  for (let i = 0; i < data.readUInt16LE(end + 10); i += 1) {
    assert.equal(data.readUInt16LE(at + 10), 0, 'stored');
    const size = data.readUInt32LE(at + 24);
    const nameLength = data.readUInt16LE(at + 28);
    const local = data.readUInt32LE(at + 42);
    const name = data.toString('utf8', at + 46, at + 46 + nameLength);
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const bytes = data.subarray(start, start + size);
    assert.equal(crc32(bytes), data.readUInt32LE(at + 16), `crc of ${name}`);
    entries.set(name, bytes);
    at += 46 + nameLength + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
  }
  return entries;
}
const readBackup = (entries) => JSON.parse(entries.get('backup.json').toString());

test('readPreferences drops the prefix, the absent, the broken and `fotos`', () => {
  const stored = {
    'coaxo-lugar': 'null',
    'coaxo-capas': '{"Boana boans":"app"}',
    'coaxo-vermelha': 'false',
    'coaxo-escopo': '"minhas"',
    'coaxo-teste': '{broken',
    'coaxo-fotos': '"Recife"',
  };
  assert.deepEqual(readPreferences({ getItem: (name) => stored[name] ?? null }), {
    lugar: null,
    capas: { 'Boana boans': 'app' },
    vermelha: false,
    escopo: 'minhas',
  });
  const blocked = {
    getItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(readPreferences(blocked), {});
});

test('summarize counts species from lessons, without repeating', () => {
  const summary = summarize(sample(), preferences);
  assert.deepEqual(summary, {
    encontros: 2,
    registros: 1,
    gravacoes: 1,
    fotos: 1,
    cantosEnsinados: 3,
    especiesEnsinadas: 2,
    capas: 1,
    estimatedBytes: 1000 + 300 + 500 + 4 * floats().byteLength,
    estimatedParts: 1,
    isEmpty: false,
  });
});

test('summarize: empty, only covers, and more than one part', () => {
  const empty = { fichas: [], sons: [], fotos: [], encontros: [], licoes: [], ensinadas: [] };
  assert.equal(summarize(empty, {}).isEmpty, true);
  assert.equal(summarize(empty, { lugar: { nome: 'Recife' } }).isEmpty, true);
  assert.equal(summarize(empty, { capas: { 'Boana boans': 'app' } }).isEmpty, false);
  // Fake sizes: splitting only looks at them.
  const huge = new Blob([]);
  Object.defineProperty(huge, 'size', { value: MAX_PART_BYTES - 10 });
  const big = { ...empty, sons: [{ key: 1, value: huge }, { key: 2, value: huge }] };
  assert.equal(summarize(big, {}).estimatedParts, 2);
});

test('backup.json keeps the records, the links and every float bit', async () => {
  const { parts, counts, missing } = await run();
  assert.equal(parts.length, 1);
  assert.equal(parts[0].name, 'coaxo-album-2026-12-31.zip');
  assert.deepEqual(missing, []);
  assert.deepEqual(counts, {
    fichas: 1, sons: 1, fotos: 1, encontros: 2, licoes: 3, ensinadas: 1,
  });
  const entries = await unzip(parts[0]);
  assert.equal([...entries.keys()][0], 'backup.json');
  const backup = readBackup(entries);
  assert.equal(backup.format, 'coaxo-backup');
  assert.equal(backup.version, 1);
  assert.ok(backup.exportId);
  assert.equal(backup.createdAt, NOW);
  assert.deepEqual(backup.source, { app: 'legacy', appVersion: '10.2', databaseVersion: 3 });
  assert.deepEqual(backup.part, { number: 1, total: 1 });
  assert.deepEqual(backup.counts, counts);
  assert.deepEqual(backup.preferences, preferences);

  const { fichas, sons, fotos, encontros, licoes, ensinadas } = backup.stores;
  assert.deepEqual(fichas[0], {
    key: 12,
    value: { id: 12, quando: 1, origem: 'microfone', fotos: [{ id: 7 }, { id: 'solta1' }] },
  });
  assert.deepEqual(sons[0], { key: 12, value: { $file: 'sons/12.wav' } });
  assert.deepEqual(fotos[0].value.corte, { $file: 'fotos/7-corte.jpg' });
  assert.deepEqual(fotos[0].value.inteira, { $file: 'fotos/7-inteira.webp' });
  assert.deepEqual(encontros.map((e) => [e.value.gravacao, e.value.foto]), [[12, 7], [99, null]]);
  assert.deepEqual(licoes[2].value.x, { $file: 'licoes/3-x.f32', array: 'float32', length: 5 });
  assert.equal(ensinadas[0].key, 'Boana boans');
  assert.equal(ensinadas[0].value.pesos.$file, 'ensinadas/0-pesos.f32');

  for (const file of ['licoes/1-x.f32', 'ensinadas/0-pesos.f32']) {
    const bytes = entries.get(file);
    const back = Float32Array.from({ length: 5 }, (_, i) => bytes.readFloatLE(i * 4));
    assert.deepEqual(Buffer.from(back.buffer), Buffer.from(floats().buffer));
  }
  assert.deepEqual(
    Object.keys(backup.files).sort(),
    [...entries.keys()].filter((n) => n !== 'backup.json' && n !== 'README.txt').sort(),
  );
  for (const [name, file] of Object.entries(backup.files)) {
    assert.match(file.crc32, /^[0-9a-f]{8}$/);
    assert.equal(parseInt(file.crc32, 16), crc32(entries.get(name)));
    assert.equal(file.bytes, entries.get(name).length);
    assert.equal(file.part, 1);
  }
  assert.equal(backup.files['sons/12.wav'].type, 'audio/wav');
});

test('a value of unknown type stops the export', async () => {
  for (const value of [new Map(), new Date(), new Float64Array(1)]) {
    const snapshot = { fichas: [{ key: 1, value: { bad: value } }] };
    await assert.rejects(run({ snapshot }), /unsupported value/);
  }
});

test('parts: each has the whole backup.json and no medium is lost or repeated', async () => {
  for (const limits of [{ maxPartBytes: 1000 }, { maxPartEntries: 4 }]) {
    const { parts } = await run(limits);
    assert.ok(parts.length > 1);
    const seen = [];
    let first;
    for (const [i, part] of parts.entries()) {
      assert.equal(part.name, `coaxo-album-2026-12-31-parte-${i + 1}-de-${parts.length}.zip`);
      const entries = await unzip(part);
      const backup = readBackup(entries);
      assert.deepEqual(backup.part, { number: i + 1, total: parts.length });
      first ??= backup;
      assert.deepEqual({ ...backup, part: null }, { ...first, part: null });
      const media = [...entries.keys()].slice(2);
      for (const name of media) {
        assert.equal(backup.files[name].part, i + 1);
      }
      if (limits.maxPartEntries) {
        assert.ok(entries.size <= limits.maxPartEntries);
      }
      seen.push(...media);
    }
    assert.deepEqual(seen.sort(), Object.keys(first.files).sort());
  }
});

// The expected text is read from the spec itself, so the two cannot drift apart.
function specReadme(number, total) {
  const spec = readFileSync(
    path.join(root, 'docs/specs/2026-12-31-exportar-album/spec.md'), 'utf8');
  const text = /### `README\.txt`[\s\S]*?```text\n([\s\S]*?)```/.exec(spec)[1];
  return text
    .replace(/\[\[([\s\S]*?)\]\]/, total > 1 ? '$1' : '')
    .replace('{data}', '31 de dezembro de 2026')
    .replace('{versao}', '10.2')
    .replace('{n}', number)
    .replace('{t}', total)
    .replaceAll('\n', '\r\n');
}

test('README.txt is the text of the spec, with and without the parts note', async () => {
  const one = await run();
  assert.equal((await unzip(one.parts[0])).get('README.txt').toString(), specReadme(1, 1));
  const many = await run({ maxPartBytes: 1000 });
  const second = (await unzip(many.parts[1])).get('README.txt').toString();
  assert.equal(second, specReadme(2, many.parts.length));
});

test('an unreadable blob goes to `missing` and the rest is exported', async () => {
  const snapshot = sample();
  const broken = (size) => {
    const bad = blob(size, 'image/jpeg');
    bad.slice = bad.arrayBuffer = () => {
      throw new DOMException('gone', 'NotReadableError');
    };
    return bad;
  };
  snapshot.sons[0].value = broken(1000);
  snapshot.fotos[0].value.corte = broken(300);
  const progress = [];
  const { parts, missing, counts } = await run({ snapshot, onProgress: (p) => progress.push(p) });
  assert.deepEqual(missing, [
    { store: 'sons', key: 12, path: '', reason: 'NotReadableError' },
    { store: 'fotos', key: 7, path: 'corte', reason: 'NotReadableError' },
  ]);
  assert.equal(counts.sons, 1);
  const entries = await unzip(parts[0]);
  const backup = readBackup(entries);
  assert.equal(backup.stores.sons[0].value, null);
  assert.equal(backup.stores.fotos[0].value.corte, null);
  assert.ok(entries.has('fotos/7-inteira.webp'));
  assert.ok(!entries.has('sons/12.wav') && !('sons/12.wav' in backup.files));
  assert.deepEqual(backup.missing, missing);
  assert.equal(progress.at(-1), 1);
});

test('progress goes from 0 to 1 without going back, even with nothing to read', async () => {
  const seen = [];
  await run({ onProgress: (p) => seen.push(p) });
  assert.ok(seen.every((p, i) => p >= (seen[i - 1] ?? 0) && p <= 1));
  assert.equal(seen.at(-1), 1);
  const none = [];
  await run({ snapshot: {}, onProgress: (p) => none.push(p) });
  assert.deepEqual(none, [1]);
});

test('cancelling rejects with AbortError, before or during the reading', async () => {
  const before = new AbortController();
  before.abort();
  await assert.rejects(run({ signal: before.signal }), { name: 'AbortError' });
  const during = new AbortController();
  await assert.rejects(
    run({ signal: during.signal, onProgress: () => during.abort(new Error('closed')) }),
    { name: 'AbortError' },
  );
});

test('the real zip tools open the file', async () => {
  const { parts } = await run();
  const file = path.join(work, 'album.zip');
  writeFileSync(file, Buffer.from(await parts[0].build().arrayBuffer()));
  execFileSync('unzip', ['-tq', file]);
  execFileSync('python3', [
    '-I', '-c',
    'import sys, zipfile; assert zipfile.ZipFile(sys.argv[1]).testzip() is None', file,
  ]);
});

// Just enough IndexedDB for `retrato`: it records the transactions and answers getAll.
test('retrato reads the six stores in one read-only transaction', async () => {
  const data = sample();
  const transactions = [];
  const later = (run_) => setTimeout(run_);
  const database = {
    transaction(names, mode) {
      transactions.push({ names, mode });
      const t = {
        objectStore: (name) => ({
          getAllKeys: () => ({ result: data[name].map((r) => r.key) }),
          getAll: () => ({ result: data[name].map((r) => r.value) }),
        }),
      };
      later(() => t.oncomplete());
      return t;
    },
  };
  globalThis.indexedDB = {
    open(name, version) {
      assert.deepEqual([name, version], ['coaxo', 3]);
      const request = { result: database };
      later(() => request.onsuccess());
      return request;
    },
  };
  const { retrato } = await load('gravacoes.js');
  assert.deepEqual(await retrato(), data);
  assert.deepEqual(transactions, [{ names: Object.keys(data), mode: 'readonly' }]);
});

let failed = 0;
for (const { name, run: body } of tests) {
  try {
    await body();
    console.log(`  ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  ${name}\n${error.stack}`);
  }
}
rmSync(work, { recursive: true, force: true });
console.log(failed ? `${failed} of ${tests.length} failed` : `${tests.length} tests passed`);
process.exitCode = failed ? 1 : 0;
