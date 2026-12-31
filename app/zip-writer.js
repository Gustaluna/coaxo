// CRC-32 and a minimal ZIP writer, used to export the album. Entries are stored (no compression),
// without ZIP64 or data descriptors, so the media blobs go into the archive by reference.
// Layout of the records: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT

const CHUNK_BYTES = 4 * 1024 * 1024;
// Without ZIP64 the all-ones values are reserved, so the real limits are one below them
const MAX_ENTRIES = 0xfffe;
const MAX_BYTES = 0xfffffffe;

const LOCAL_HEADER = 30;
const CENTRAL_HEADER = 46;
const END_RECORD = 22;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value;
});

/**
 * Reads a blob in chunks and resolves to its CRC-32, an unsigned integer. `onBytes` receives the
 * size of each chunk just read. Rejects with AbortError when `signal` is aborted.
 */
export async function crc32OfBlob(blob, { onBytes, signal, chunkBytes = CHUNK_BYTES } = {}) {
  const stopIfAborted = () => {
    if (signal?.aborted) {
      throw new DOMException('The export was cancelled', 'AbortError');
    }
  };
  let crc = 0xffffffff;
  stopIfAborted();
  for (let start = 0; start < blob.size; start += chunkBytes) {
    const chunk = new Uint8Array(await blob.slice(start, start + chunkBytes).arrayBuffer());
    stopIfAborted();
    for (let i = 0; i < chunk.length; i++) {
      crc = CRC_TABLE[(crc ^ chunk[i]) & 0xff] ^ (crc >>> 8);
    }
    onBytes?.(chunk.length);
    stopIfAborted();
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Local time in the MS-DOS format of ZIP, which only holds 1980 to 2107, in 2 second steps
function dosDateTime(modifiedAt) {
  let date = new Date(modifiedAt ?? Number.NaN);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError(`Invalid date in a ZIP entry: ${modifiedAt}`);
  }
  if (date.getFullYear() < 1980) {
    date = new Date(1980, 0, 1);
  } else if (date.getFullYear() > 2107) {
    date = new Date(2107, 11, 31, 23, 59, 58);
  }
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

// Printable ASCII, relative, with "/" as the only separator and no way up the tree
function checkPath(path) {
  const safe =
    /^[\x20-\x7e]+$/.test(path) &&
    !path.startsWith('/') &&
    !path.includes('\\') &&
    !path.split('/').includes('..');
  if (!safe) {
    throw new TypeError(`Invalid path in a ZIP entry: ${JSON.stringify(path)}`);
  }
}

// A fixed size record: each field is [bytes, value], little-endian, followed by the name
function record(fields, name = new Uint8Array(0)) {
  const length = fields.reduce((sum, [bytes]) => sum + bytes, 0);
  const out = new Uint8Array(length + name.length);
  const view = new DataView(out.buffer);
  let offset = 0;
  for (const [bytes, value] of fields) {
    if (bytes === 2) {
      view.setUint16(offset, value, true);
    } else {
      view.setUint32(offset, value, true);
    }
    offset += bytes;
  }
  out.set(name, length);
  return out;
}

/**
 * Builds the archive from `[{ path, blob, crc32, modifiedAt }]`, in that order, and returns it as
 * a Blob. The entry blobs are not read, so the result's `size` is cheap to ask for.
 */
export function buildZip(entries) {
  if (entries.length > MAX_ENTRIES) {
    throw new RangeError(`Too many entries for a ZIP: ${entries.length}`);
  }
  const body = [];
  const directory = [];
  let offset = 0;
  let directoryBytes = 0;
  for (const { path, blob, crc32, modifiedAt } of entries) {
    checkPath(path);
    if (!Number.isInteger(crc32) || crc32 < 0 || crc32 > 0xffffffff) {
      throw new TypeError(`Invalid CRC-32 for ${path}: ${crc32}`);
    }
    const name = new TextEncoder().encode(path);
    const { time, day } = dosDateTime(modifiedAt);
    const next = offset + LOCAL_HEADER + name.length + blob.size;
    directoryBytes += CENTRAL_HEADER + name.length;
    if (next + directoryBytes + END_RECORD > MAX_BYTES) {
      throw new RangeError('The archive is too big for a ZIP without ZIP64');
    }
    // Fields shared by both headers: version needed, flags, method, time, date, CRC-32,
    // compressed size, size, name length and extra field length
    const common = [
      [2, 10],
      [2, 0],
      [2, 0],
      [2, time],
      [2, day],
      [4, crc32],
      [4, blob.size],
      [4, blob.size],
      [2, name.length],
      [2, 0],
    ];
    body.push(record([[4, 0x04034b50], ...common], name), blob);
    // The central record adds: made by, comment length, disk, both attributes and the offset
    directory.push(
      record(
        [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]],
        name,
      ),
    );
    offset = next;
  }
  const end = record([
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, entries.length],
    [2, entries.length],
    [4, directoryBytes],
    [4, offset],
    [2, 0],
  ]);
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}
