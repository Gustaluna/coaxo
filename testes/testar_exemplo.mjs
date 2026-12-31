// Checks testes/exemplos/backup-v1.zip, the sample the new app uses to test its import, against
// the format in docs/specs/2026-12-31-exportar-album/spec.md. It reads only the file.
// Run: node testes/testar_exemplo.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, 'exemplos', 'backup-v1.zip');
const STORES = ['fichas', 'sons', 'fotos', 'encontros', 'licoes', 'ensinadas'];

const code = `
import base64, json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    print(json.dumps([[i.filename, i.compress_type, base64.b64encode(z.read(i)).decode()]
                      for i in z.infolist()]))
`;
const list = JSON.parse(execFileSync('python3', ['-I', '-c', code, file]));
assert.ok(list.every(([, method]) => method === 0), 'every entry is stored');
const entries = new Map(list.map(([name, , data]) => [name, Buffer.from(data, 'base64')]));

assert.equal(list[0][0], 'backup.json');
const text = entries.get('backup.json').toString();
const backup = JSON.parse(text);
assert.equal(backup.format, 'coaxo-backup');
assert.equal(backup.version, 1);
assert.deepEqual(backup.source, { app: 'legacy', appVersion: '10.2', databaseVersion: 3 });
assert.deepEqual(backup.part, { number: 1, total: 1 });
assert.ok(entries.get('README.txt').toString().startsWith('COAXO: CÓPIA DO SEU ÁLBUM\r\n'));

for (const store of STORES) {
  assert.ok(backup.stores[store].length > 0, `${store} has records`);
  assert.equal(backup.counts[store], backup.stores[store].length);
}

const media = [...entries.keys()].filter((n) => n !== 'backup.json' && n !== 'README.txt');
assert.deepEqual(Object.keys(backup.files).sort(), media.sort());
for (const [name, info] of Object.entries(backup.files)) {
  const bytes = entries.get(name);
  assert.equal(info.bytes, bytes.length, name);
  assert.equal(info.crc32, crc32(bytes).toString(16).padStart(8, '0'), name);
  assert.equal(info.part, 1);
}

// every `$file` points to an entry; a float list has 4 bytes per number
const references = [];
const walk = (value) => {
  if (value === null || typeof value !== 'object') return;
  if (value.$file) references.push(value);
  else Object.values(value).forEach(walk);
};
walk(backup.stores);
assert.deepEqual(references.map((r) => r.$file).sort(), media);
for (const { $file, array, length } of references) {
  if (array) {
    assert.equal(array, 'float32');
    assert.equal(entries.get($file).length, length * 4);
  }
}
for (const name of media.filter((n) => n.startsWith('sons/'))) {
  assert.equal(entries.get(name).toString('latin1', 0, 4), 'RIFF');
}
for (const name of media.filter((n) => n.startsWith('fotos/'))) {
  assert.equal(entries.get(name).readUInt16BE(0), 0xffd8, `${name} is a JPEG`);
}

// one item that could not be read, left as null where it belongs
assert.equal(backup.missing.length, 1);
const [lost] = backup.missing;
const record = backup.stores[lost.store].find((r) => r.key === lost.key);
assert.equal(lost.path ? record.value[lost.path] : record.value, null);

// a sticker whose record was deleted
const records = new Set(backup.stores.fichas.map((r) => r.key));
assert.ok(
  backup.stores.encontros.some((e) => e.value.gravacao && !records.has(e.value.gravacao)),
  'one broken link',
);
// the other four links have at least one good case each
const photos = new Set(backup.stores.fotos.map((r) => r.key));
assert.ok(backup.stores.sons.every((s) => records.has(s.key)));
assert.ok(backup.stores.fichas.some((f) => f.value.fotos?.some((p) => photos.has(p.id))));
assert.ok(backup.stores.encontros.some((e) => photos.has(e.value.foto)));
assert.ok(Object.values(backup.preferences.capas).some((id) => photos.has(id)));
assert.ok(Object.values(backup.preferences.capas).includes('app'));
assert.ok(!('fotos' in backup.preferences));
assert.deepEqual(
  new Set(backup.stores.ensinadas.map((r) => r.value.estado)),
  new Set(['sabe', 'sabia', 'ainda nao']),
);

// photos as the app writes them: always a frame; the credit of an iNaturalist photo is an object
for (const { value } of backup.stores.fotos) {
  if (value) assert.deepEqual(Object.keys(value.quadro), ['x', 'y', 'z']);
}
const credits = backup.stores.fotos.map((r) => r.value.de).filter(Boolean);
assert.ok(credits.length > 0, 'a photo with a credit');
for (const credit of credits) {
  assert.deepEqual(Object.keys(credit).sort(), ['autor', 'id', 'lic']);
  assert.equal(typeof credit.id, 'number');
  assert.equal(typeof credit.autor, 'string');
  assert.equal(typeof credit.lic, 'string');
}

// the other shapes of a record
const fichas = backup.stores.fichas.map((r) => r.value);
assert.ok(
  fichas.some((f) => f.origem === 'foto' && f.duracao === 0 && f.fotos.length && f.parece),
  'a record with only a photo',
);
assert.ok(fichas.some((f) => f.fotos?.some((p) => p.olhar?.especies.length)), 'what was seen');
const finds = fichas.flatMap((f) => f.achados);
for (const field of ['situacao', 'treinada', 'uma']) {
  assert.ok(finds.length && finds.every((a) => field in a), `finds have ${field}`);
}

// text that an importer must treat as text, never as HTML
assert.ok(text.includes('<b>'), 'has markup');
assert.match(text, /[ãçéíó]/, 'has accents');

console.log('  ok  backup-v1.zip follows the format of version 1');
