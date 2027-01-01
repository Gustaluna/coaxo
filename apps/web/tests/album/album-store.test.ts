// The album in memory and the covers (organizar() and capas() of album.js).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Encounter } from '@/storage/types.ts';

const fake = vi.hoisted(() => ({ list: vi.fn<() => Promise<Encounter[]>>() }));

vi.mock('@/storage/read.ts', () => ({ listEncounters: fake.list }));

const at = (id: number, sci: string, quando: number): Encounter => ({
  id,
  sci,
  quando,
  lugar: null,
  como: 'visto',
});

const STORED = [at(1, 'Boana faber', 300), at(2, 'Rhinella marina', 100), at(3, 'Boana faber', 50)];

/** A fresh copy of the module, which keeps what it read. */
async function fresh() {
  vi.resetModules();
  return import('@/album/album-store');
}

const ids = (list: Encounter[] | undefined) => list?.map((one) => one.id);

beforeEach(() => {
  fake.list.mockReset().mockResolvedValue(STORED);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loadAlbum', () => {
  it('reads once, with the oldest first, whole and by species', async () => {
    const { loadAlbum } = await fresh();
    const [album, again] = await Promise.all([loadAlbum(), loadAlbum()]);
    expect(again).toBe(album);
    expect(fake.list).toHaveBeenCalledTimes(1);
    expect(ids(album.encounters)).toEqual([3, 2, 1]);
    expect(ids(album.bySpecies.get('Boana faber'))).toEqual([3, 1]);
    expect(album.bySpecies.size).toBe(2);
  });

  it('is empty when the database fails, and asks again at the next call', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fake.list.mockRejectedValueOnce(new Error('UnknownError'));
    const { loadAlbum } = await fresh();
    await expect(loadAlbum()).resolves.toEqual({ encounters: [], bySpecies: new Map() });
    expect(ids((await loadAlbum()).encounters)).toEqual([3, 2, 1]);
    expect(fake.list).toHaveBeenCalledTimes(2);
  });
});

describe('reloadAlbum', () => {
  it('reads the database again and gives what is there now', async () => {
    const { loadAlbum, reloadAlbum } = await fresh();
    await loadAlbum();
    fake.list.mockResolvedValue([at(9, 'Boana faber', 1)]);
    expect(ids((await reloadAlbum()).encounters)).toEqual([9]);
    expect(ids((await loadAlbum()).encounters)).toEqual([9]);
  });

  it('fails when the reading fails, and keeps what is in memory', async () => {
    const { loadAlbum, reloadAlbum } = await fresh();
    await loadAlbum();
    fake.list.mockRejectedValue(new Error('UnknownError'));
    await expect(reloadAlbum()).rejects.toThrow('UnknownError');
    expect(ids((await loadAlbum()).encounters)).toEqual([3, 2, 1]);
  });
});

describe('refreshAlbum', () => {
  it('gives what is in memory when the reading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { loadAlbum, refreshAlbum } = await fresh();
    await loadAlbum();
    fake.list.mockRejectedValue(new Error('UnknownError'));
    expect(ids((await refreshAlbum()).encounters)).toEqual([3, 2, 1]);
  });

  it('gives an empty album when nothing could ever be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fake.list.mockRejectedValue(new Error('UnknownError'));
    const { refreshAlbum } = await fresh();
    await expect(refreshAlbum()).resolves.toEqual({ encounters: [], bySpecies: new Map() });
  });
});

describe('changeAlbum', () => {
  it('gives a new album with the change, in order, and leaves the one read as it was', async () => {
    const { loadAlbum, changeAlbum } = await fresh();
    const before = await loadAlbum();
    changeAlbum((list) => {
      list.push(at(4, 'Boana faber', 1));
      return list;
    });
    const after = await loadAlbum();
    expect(ids(after.encounters)).toEqual([4, 3, 2, 1]);
    expect(ids(after.bySpecies.get('Boana faber'))).toEqual([4, 3, 1]);
    expect(ids(before.encounters)).toEqual([3, 2, 1]);
  });

  it('does not paste twice an encounter that a reading already brought', async () => {
    const { loadAlbum, changeAlbum } = await fresh();
    await loadAlbum();
    // The same id: the one given now replaces the one in memory, as guardar() of album.js does.
    changeAlbum((list) => [...list, at(1, 'Rhinella marina', 300)]);
    const album = await loadAlbum();
    expect(ids(album.encounters)).toEqual([3, 2, 1]);
    expect(ids(album.bySpecies.get('Rhinella marina'))).toEqual([2, 1]);
  });

  it('called before any reading does not apply twice what the reading already has', async () => {
    const { loadAlbum, changeAlbum } = await fresh();
    // The database already said yes: what is read has the new encounter.
    changeAlbum((list) => [...list, at(1, 'Boana faber', 1)]);
    await new Promise((done) => setTimeout(done));
    expect(ids((await loadAlbum()).encounters)).toEqual([3, 2, 1]);
  });

  it('called before the reading ends applies over what was read', async () => {
    const { loadAlbum, changeAlbum } = await fresh();
    const seen: number[][] = [];
    loadAlbum();
    changeAlbum((list) => {
      seen.push(list.map((one) => one.id));
      return list;
    });
    await vi.waitFor(() => expect(seen).toEqual([[3, 2, 1]]));
  });
});

describe('readCovers', () => {
  const withStorage = (text: string | null) => {
    vi.stubGlobal('localStorage', { getItem: () => text });
  };

  it('reads coaxo-capas at each call', async () => {
    const { readCovers } = await import('@/album/covers');
    withStorage('{"Boana faber":7,"Rhinella marina":"app"}');
    expect(readCovers()).toEqual({ 'Boana faber': 7, 'Rhinella marina': 'app' });
    withStorage('{}');
    expect(readCovers()).toEqual({});
  });

  it.each([null, 'null', '{'])('is empty for %s', async (text) => {
    const { readCovers } = await import('@/album/covers');
    withStorage(text);
    expect(readCovers()).toEqual({});
  });
});
