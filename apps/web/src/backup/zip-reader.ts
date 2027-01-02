// Reads the ZIP that "Exportar meu álbum" writes (zip-writer.js), and refuses anything else:
// compressed, encrypted, ZIP64, data descriptors, strange paths, entries that overlap or headers
// that disagree. Layout: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT

import { BackupError } from './backup-error';

export type ZipEntry = { file: Blob; crc32: string };

const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const END_SIGNATURE = 0x06054b50;
const LOCAL_BYTES = 30;
const CENTRAL_BYTES = 46;
const END_BYTES = 22;
const MAX_COMMENT_BYTES = 0xffff;
// Chosen: far above what 60,000 entries with the paths of the export take.
const MAX_DIRECTORY_BYTES = 20_000_000;
// Encrypted, data descriptor and strong encryption.
const REFUSED_FLAGS = 0x0001 | 0x0008 | 0x0040;

const damaged = () => new BackupError('damaged');

async function view(file: Blob, start: number, end: number): Promise<DataView> {
  return new DataView(await file.slice(start, end).arrayBuffer());
}

/** Printable ASCII, relative, "/" as the only separator and no way up the tree. */
export function isSafePath(path: string): boolean {
  return (
    /^[\x20-\x7e]+$/.test(path) &&
    !path.startsWith('/') &&
    !path.includes('\\') &&
    !path.split('/').includes('..')
  );
}

function text(data: DataView, start: number, length: number): string {
  let value = '';
  for (let i = start; i < start + length; i += 1) {
    value += String.fromCharCode(data.getUint8(i));
  }
  return value;
}

async function findEnd(file: Blob): Promise<{ data: DataView; at: number }> {
  const start = Math.max(0, file.size - END_BYTES - MAX_COMMENT_BYTES);
  const tail = await view(file, start, file.size);
  for (let i = tail.byteLength - END_BYTES; i >= 0; i -= 1) {
    if (
      tail.getUint32(i, true) === END_SIGNATURE &&
      i + END_BYTES + tail.getUint16(i + 20, true) === tail.byteLength
    ) {
      return { data: new DataView(tail.buffer, i, END_BYTES), at: start + i };
    }
  }
  // It begins as a ZIP and has no end: cut on the way.
  const head = await view(file, 0, 4);
  const began = head.byteLength === 4 && head.getUint32(0, true) === LOCAL_SIGNATURE;
  throw new BackupError(began ? 'damaged' : 'not-a-backup');
}

type Listed = { path: string; crc: number; size: number; offset: number };

function readDirectory(data: DataView, count: number): Listed[] {
  const entries: Listed[] = [];
  const paths = new Set<string>();
  let at = 0;
  for (let i = 0; i < count; i += 1) {
    if (at + CENTRAL_BYTES > data.byteLength || data.getUint32(at, true) !== CENTRAL_SIGNATURE) {
      throw damaged();
    }
    const flags = data.getUint16(at + 8, true);
    const method = data.getUint16(at + 10, true);
    const size = data.getUint32(at + 24, true);
    const nameLength = data.getUint16(at + 28, true);
    const skip = data.getUint16(at + 30, true) + data.getUint16(at + 32, true);
    const offset = data.getUint32(at + 42, true);
    const next = at + CENTRAL_BYTES + nameLength + skip;
    if (
      flags & REFUSED_FLAGS ||
      method !== 0 ||
      size !== data.getUint32(at + 20, true) ||
      size === 0xffffffff ||
      offset === 0xffffffff ||
      next > data.byteLength
    ) {
      throw damaged();
    }
    const path = text(data, at + CENTRAL_BYTES, nameLength);
    if (!isSafePath(path) || paths.has(path)) {
      throw damaged();
    }
    paths.add(path);
    entries.push({ path, crc: data.getUint32(at + 16, true), size, offset });
    at = next;
  }
  if (at !== data.byteLength) {
    throw damaged();
  }
  return entries;
}

/** Entries are slices of the file: nothing is loaded in memory. */
export async function readZip(file: Blob): Promise<Map<string, ZipEntry>> {
  const end = await findEnd(file);
  const count = end.data.getUint16(10, true);
  const size = end.data.getUint32(12, true);
  const start = end.data.getUint32(16, true);
  if (
    end.data.getUint16(4, true) !== 0 ||
    end.data.getUint16(6, true) !== 0 ||
    end.data.getUint16(8, true) !== count ||
    count === 0xffff ||
    size > MAX_DIRECTORY_BYTES ||
    start + size !== end.at
  ) {
    throw damaged();
  }
  const listed = readDirectory(await view(file, start, start + size), count);
  listed.sort((a, b) => a.offset - b.offset);
  const entries = new Map<string, ZipEntry>();
  let free = 0;
  for (const { path, crc, size: bytes, offset } of listed) {
    if (offset < free || offset + LOCAL_BYTES > start) {
      throw damaged();
    }
    const head = await view(file, offset, offset + LOCAL_BYTES + path.length);
    if (
      head.byteLength !== LOCAL_BYTES + path.length ||
      head.getUint32(0, true) !== LOCAL_SIGNATURE ||
      head.getUint16(6, true) & REFUSED_FLAGS ||
      head.getUint16(8, true) !== 0 ||
      head.getUint32(14, true) !== crc ||
      head.getUint32(18, true) !== bytes ||
      head.getUint32(22, true) !== bytes ||
      head.getUint16(26, true) !== path.length ||
      text(head, LOCAL_BYTES, path.length) !== path
    ) {
      throw damaged();
    }
    const from = offset + LOCAL_BYTES + path.length + head.getUint16(28, true);
    free = from + bytes;
    if (free > start) {
      throw damaged();
    }
    entries.set(path, { file: file.slice(from, free), crc32: crc.toString(16).padStart(8, '0') });
  }
  return entries;
}
