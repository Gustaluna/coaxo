import { describe, expect, it } from 'vitest';
import { crc32Of } from '@/backup/crc32';
import { readZip } from '@/backup/zip-reader';
import { media, zip } from './make-zip';

const refusal = (reason: string) => expect.objectContaining({ reason });

const good = () =>
  zip([
    ['backup.json', media('{}')],
    ['sons/1.wav', media('0123456789')],
  ]);

/** The archive with some bytes changed. `at` counts from the start, or from the end if negative. */
async function patched(at: number | 'directory', bytes: number[]): Promise<Blob> {
  const data = new Uint8Array(await (await good()).arrayBuffer());
  const view = new DataView(data.buffer);
  const directory = view.getUint32(data.length - 6, true);
  const where = at === 'directory' ? directory : at < 0 ? data.length + at : at;
  data.set(bytes, where);
  return new Blob([data]);
}

const inDirectory = async (offset: number, bytes: number[]) => {
  const data = new Uint8Array(await (await good()).arrayBuffer());
  const directory = new DataView(data.buffer).getUint32(data.length - 6, true);
  data.set(bytes, directory + offset);
  return new Blob([data]);
};

describe('crc32Of', () => {
  it('matches the known values', async () => {
    expect(await crc32Of(new Blob(['123456789']))).toBe('cbf43926');
    expect(await crc32Of(new Blob([]))).toBe('00000000');
  });

  /** A file of 500 MB that only makes the pieces asked for. */
  function hugeFile(size: number, asked: number[]): Blob {
    return {
      size,
      slice: (start: number, end: number) => {
        const length = Math.min(end, size) - start;
        asked.push(length);
        return { arrayBuffer: async () => new ArrayBuffer(length) };
      },
    } as unknown as Blob;
  }

  it('reads 500 MB one piece at a time', async () => {
    const asked: number[] = [];
    let done = 0;
    await crc32Of(hugeFile(500_000_000, asked), undefined, (bytes) => {
      // Nothing is asked before the piece before it was used.
      done += bytes;
      expect(asked.reduce((sum, one) => sum + one, 0)).toBe(done);
    });
    expect(done).toBe(500_000_000);
    expect(Math.max(...asked)).toBe(4 * 1024 * 1024);
  }, 60_000);

  it('stops at the next piece when cancelled', async () => {
    const asked: number[] = [];
    const controller = new AbortController();
    const reading = crc32Of(hugeFile(100_000_000, asked), controller.signal, () =>
      controller.abort(),
    );
    await expect(reading).rejects.toMatchObject({ name: 'AbortError' });
    expect(asked).toHaveLength(1);
  });
});

describe('readZip', () => {
  it('gives each entry as a slice, with its CRC', async () => {
    const entries = await readZip(await good());
    const sound = entries.get('sons/1.wav');
    expect([...entries.keys()]).toEqual(['backup.json', 'sons/1.wav']);
    expect(await sound?.file.text()).toBe('0123456789');
    expect(sound?.crc32).toBe(await crc32Of(media('0123456789')));
  });

  it('tells what is not a ZIP from a ZIP cut on the way', async () => {
    const whole = await good();
    await expect(readZip(new Blob(['a photo, not an archive, long enough']))).rejects.toEqual(
      refusal('not-a-backup'),
    );
    await expect(readZip(new Blob([]))).rejects.toEqual(refusal('not-a-backup'));
    await expect(readZip(whole.slice(0, whole.size - 10))).rejects.toEqual(refusal('damaged'));
    await expect(readZip(whole.slice(0, 60))).rejects.toEqual(refusal('damaged'));
  });

  it.each([
    ['compressed', () => inDirectory(10, [8, 0])],
    ['with a password', () => inDirectory(8, [1, 0])],
    ['with a data descriptor', () => inDirectory(8, [8, 0])],
    ['ZIP64 sizes', () => inDirectory(20, [255, 255, 255, 255, 255, 255, 255, 255])],
    ['a size that disagrees', () => inDirectory(24, [1, 0, 0, 0])],
    ['a CRC that disagrees with the local header', () => inDirectory(16, [1, 2, 3, 4])],
    ['a local header that is not one', () => patched(0, [0, 0, 0, 0])],
    ['a local name that disagrees', () => patched(30, [0x78])],
    ['a directory that is not one', () => patched('directory', [0, 0, 0, 0])],
    ['a count that disagrees', () => patched(-14, [1, 0, 1, 0])],
    ['an entry that points into another', () => inDirectory(42, [30, 0, 0, 0])],
  ])('refuses: %s', async (_name, make) => {
    await expect(readZip(await make())).rejects.toEqual(refusal('damaged'));
  });

  it('refuses the same path twice', async () => {
    const twice = await zip([
      ['a', media('1')],
      ['a', media('2')],
    ]);
    await expect(readZip(twice)).rejects.toEqual(refusal('damaged'));
  });

  // The writer of the current app refuses them too, so the name is changed after.
  it.each(['../x.txt', '/abcd.txt', 'a\\bc.txt', 'a\u0001bc.txt'])(
    'refuses the path %j',
    async (path) => {
      const name = 'abcd.txt'.slice(0, path.length).padEnd(path.length, 'z');
      const data = new Uint8Array(await (await zip([[name, media('1')]])).arrayBuffer());
      const text = [...path].map((letter) => letter.charCodeAt(0));
      const directory = new DataView(data.buffer).getUint32(data.length - 6, true);
      data.set(text, 30);
      data.set(text, directory + 46);
      await expect(readZip(new Blob([data]))).rejects.toEqual(refusal('damaged'));
    },
  );
});
