// CRC-32 of a file, read in pieces so that a large recording never sits whole in memory.

// The same piece the export reads (zip-writer.js).
const CHUNK_BYTES = 4 * 1024 * 1024;

const TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value;
});

/**
 * Receives a file and gives its CRC-32 as 8 hex digits. `onBytes` gets the size of each piece
 * just read. Rejects with AbortError at the first piece after `signal` is aborted.
 */
export async function crc32Of(
  file: Blob,
  signal?: AbortSignal,
  onBytes?: (bytes: number) => void,
): Promise<string> {
  let crc = 0xffffffff;
  signal?.throwIfAborted();
  for (let start = 0; start < file.size; start += CHUNK_BYTES) {
    const chunk = new Uint8Array(await file.slice(start, start + CHUNK_BYTES).arrayBuffer());
    signal?.throwIfAborted();
    for (let i = 0; i < chunk.length; i += 1) {
      crc = (TABLE[(crc ^ (chunk[i] as number)) & 0xff] as number) ^ (crc >>> 8);
    }
    onBytes?.(chunk.length);
    // Before the next piece is asked for.
    signal?.throwIfAborted();
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}
