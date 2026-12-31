// Tests CRC-32 and the ZIP writer (zip-writer.js), no browser needed: node testes/testar_zip.mjs
// Needs `unzip` and `python3` on the PATH: the archive is checked by programs we did not write.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const legacy = new URL('../apps/legacy/', import.meta.url);
const root = existsSync(legacy) ? legacy : new URL('../app/', import.meta.url);
const { buildZip, crc32OfBlob } = await import(new URL('zip-writer.js', root));

const folder = await mkdtemp(join(tmpdir(), 'coaxo-zip-'));
after(() => rm(folder, { recursive: true, force: true }));

// Deterministic noise, so that every byte value shows up and a failure can be repeated
function noise(length) {
  const bytes = new Uint8Array(length);
  let state = 1;
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    bytes[i] = state >>> 24;
  }
  return bytes;
}

const hex = (crc) => crc.toString(16).padStart(8, '0');

async function entry(path, bytes, modifiedAt = Date.now()) {
  const blob = new Blob([bytes]);
  return { path, blob, crc32: await crc32OfBlob(blob), modifiedAt };
}

async function save(name, zip) {
  const file = join(folder, name);
  await writeFile(file, new Uint8Array(await zip.arrayBuffer()));
  return file;
}

// What Python's zipfile sees: each entry with its bytes (in hex), date and header fields
function readWithPython(file) {
  const script = `
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    print(json.dumps([dict(path=i.filename, data=z.read(i).hex(), date=i.date_time,
        method=i.compress_type, flags=i.flag_bits, crc=i.CRC, extra=i.extra.hex())
        for i in z.infolist()]))
`;
  const out = execFileSync('python3', ['-I', '-c', script, file], { maxBuffer: 1 << 28 });
  return JSON.parse(out);
}

test('CRC-32 matches the published check values', async () => {
  assert.equal(hex(await crc32OfBlob(new Blob(['123456789']))), 'cbf43926');
  assert.equal(hex(await crc32OfBlob(new Blob([]))), '00000000');
});

test('CRC-32 is an unsigned integer even with the high bit set', async () => {
  assert.equal(await crc32OfBlob(new Blob(['123456789'])), 0xcbf43926);
});

test('CRC-32 does not depend on the chunk size', async () => {
  const blob = new Blob([noise(10_000)]);
  const whole = await crc32OfBlob(blob);
  for (const chunkBytes of [1, 7, 4096, 9999, 10_000]) {
    assert.equal(await crc32OfBlob(blob, { chunkBytes }), whole, `chunk of ${chunkBytes}`);
  }
});

test('onBytes receives each increment, once per chunk', async () => {
  const seen = [];
  await crc32OfBlob(new Blob([noise(10)]), { chunkBytes: 4, onBytes: (n) => seen.push(n) });
  assert.deepEqual(seen, [4, 4, 2]);
});

test('onBytes is not called for an empty blob', async () => {
  await crc32OfBlob(new Blob([]), { onBytes: () => assert.fail('called') });
});

test('reads in chunks of 4 MB by default, never the whole blob', async () => {
  const size = 9 * 1024 * 1024;
  const blob = new Blob([new Uint8Array(size)]);
  blob.arrayBuffer = () => assert.fail('the whole blob was read');
  const seen = [];
  await crc32OfBlob(blob, { onBytes: (n) => seen.push(n) });
  assert.deepEqual(seen, [4 * 1024 * 1024, 4 * 1024 * 1024, 1024 * 1024]);
});

test('cancelling rejects with AbortError, before or during the reading', async () => {
  const blob = new Blob([noise(100)]);
  const aborted = { name: 'AbortError' };
  await assert.rejects(crc32OfBlob(blob, { signal: AbortSignal.abort() }), aborted);
  for (const stopAt of [1, 10]) {
    const controller = new AbortController();
    let calls = 0;
    const onBytes = () => {
      if (++calls === stopAt) controller.abort(new Error('any reason'));
    };
    const options = { chunkBytes: 10, onBytes, signal: controller.signal };
    await assert.rejects(crc32OfBlob(blob, options), aborted);
    assert.equal(calls, stopAt);
  }
});

test('a read failure reaches the caller', async () => {
  const blob = new Blob(['x']);
  blob.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException('', 'NotFoundError')) });
  await assert.rejects(crc32OfBlob(blob), { name: 'NotFoundError' });
});

test('unzip and Python open the archive and get the original bytes', async () => {
  const originals = [
    ['backup.json', new TextEncoder().encode('{"format":"coaxo-backup","nome":"perereca-de-é"}')],
    ['README.txt', new TextEncoder().encode('linha\r\n')],
    ['sons/12.wav', noise(300_000)],
    ['fotos/7-corte.jpg', noise(1)],
    ['licoes/1-x.f32', new Uint8Array(0)],
  ];
  const entries = [];
  for (const [path, bytes] of originals) entries.push(await entry(path, bytes));
  const zip = buildZip(entries);
  assert.equal(zip.type, 'application/zip');
  const file = await save('full.zip', zip);
  execFileSync('unzip', ['-tqq', file]);
  const read = readWithPython(file);
  assert.deepEqual(
    read.map((item) => item.path),
    originals.map(([path]) => path),
  );
  for (const [i, [path, bytes]] of originals.entries()) {
    assert.equal(read[i].data, Buffer.from(bytes).toString('hex'), path);
    assert.equal(read[i].crc, entries[i].crc32, path);
    // stored, no data descriptor (bit 3), no ZIP64 or other extra field
    assert.deepEqual([read[i].method, read[i].flags, read[i].extra], [0, 0, ''], path);
  }
});

test('the local header carries the size and CRC-32 of the entry', async () => {
  const zip = buildZip([await entry('a.txt', new TextEncoder().encode('123456789'))]);
  const view = new DataView(await zip.arrayBuffer());
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(14, true), 0xcbf43926);
  assert.equal(view.getUint32(18, true), 9);
  assert.equal(view.getUint32(22, true), 9);
});

test('dates are local time with 2 second precision, from milliseconds or a Date', async () => {
  const when = new Date(2026, 11, 31, 23, 59, 41);
  const file = await save(
    'dates.zip',
    buildZip([
      await entry('ms', noise(1), when.getTime()),
      await entry('date', noise(1), when),
      await entry('old', noise(1), 0),
      await entry('far', noise(1), new Date(2200, 0, 1)),
    ]),
  );
  assert.deepEqual(
    readWithPython(file).map((item) => item.date),
    [
      [2026, 12, 31, 23, 59, 40],
      [2026, 12, 31, 23, 59, 40],
      // the format only holds 1980 to 2107
      [1980, 1, 1, 0, 0, 0],
      [2107, 12, 31, 23, 59, 58],
    ],
  );
});

test('buildZip does not read the blobs', async () => {
  class Unreadable extends Blob {
    arrayBuffer() {
      throw new Error('read');
    }
    slice() {
      throw new Error('read');
    }
    stream() {
      throw new Error('read');
    }
    text() {
      throw new Error('read');
    }
  }
  const blob = new Unreadable(['abc']);
  const zip = buildZip([{ path: 'a', blob, crc32: 0x352441c2, modifiedAt: 0 }]);
  // local header 30 + name + data, central record 46 + name, end record 22
  assert.equal(zip.size, 30 + 1 + 3 + 46 + 1 + 22);
});

test('refuses what would make a broken or unsafe archive', () => {
  const good = { path: 'a', blob: new Blob(['a']), crc32: 0, modifiedAt: 0 };
  for (const path of ['', '/a', '../a', 'a/../b', 'a\\b', 'pé.wav', 'a\nb']) {
    assert.throws(() => buildZip([{ ...good, path }]), /path/, JSON.stringify(path));
  }
  for (const crc32 of ['cbf43926', -1, 2 ** 32, 1.5, undefined]) {
    assert.throws(() => buildZip([{ ...good, crc32 }]), /CRC-32/, String(crc32));
  }
  assert.throws(() => buildZip([{ ...good, modifiedAt: undefined }]), /date/);
  // without ZIP64: 4 GB and 65535 entries are the ceiling
  assert.throws(() => buildZip([{ ...good, blob: { size: 2 ** 32 } }]), RangeError);
  assert.throws(() => buildZip(Array(65_535).fill(good)), RangeError);
});
