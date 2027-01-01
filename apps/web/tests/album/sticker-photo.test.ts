// The three origins of the photo of a sticker, and the chosen one that is gone.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadStickerPhoto } from '@/album/sticker-photo';
import type { Encounter } from '@/storage/types';

const stored = new Map<number, { corte: Blob; de?: { id: number; autor: string; lic: string } }>();

vi.mock('@/storage/read.ts', () => ({ readPhoto: async (id: number) => stored.get(id) }));
vi.mock('@/photos/species-photos', () => ({
  loadThumbnail: async () => ({ mini: 'mini', media: 'media', foco: [0.5, 0.2], id: 7 }),
}));

const encounter = (foto?: number) => ({ id: 1, sci: 'Boana faber', foto }) as Encounter;
const chosen = (covers: unknown) =>
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(covers) });
const load = (encounters: Encounter[], card = { inat: 1 }) =>
  loadStickerPhoto('Boana faber', card, encounters);

afterEach(() => {
  vi.unstubAllGlobals();
  stored.clear();
});

describe('the photo of a sticker', () => {
  const blob = new Blob(['x']);

  it('is the newest of the person when none was chosen', async () => {
    chosen({});
    stored.set(1, { corte: blob });
    stored.set(2, { corte: blob, de: { id: 9, autor: 'Alguém', lic: 'cc0' } });
    const photo = await load([encounter(1), encounter(2), encounter()]);
    expect(photo).toMatchObject({ mine: true, source: { id: 9 } });
  });

  it('is the chosen one', async () => {
    chosen({ 'Boana faber': 1 });
    stored.set(1, { corte: blob });
    stored.set(2, { corte: blob });
    expect(await load([encounter(2)])).toMatchObject({ mine: true, source: null });
  });

  it('is that of the app when chosen, when there is no other and when the chosen is gone', async () => {
    const ours = { url: 'media', mine: false, focus: [0.5, 0.2], source: { id: 7 } };
    stored.set(1, { corte: blob });
    chosen({ 'Boana faber': 'app' });
    expect(await load([encounter(1)])).toMatchObject(ours);
    chosen({});
    expect(await load([encounter()])).toMatchObject(ours);
    chosen({ 'Boana faber': 99 });
    expect(await load([encounter(1)])).toMatchObject(ours);
  });

  it('is none for a species the app does not know', async () => {
    chosen({});
    expect(await loadStickerPhoto('Nome inventado', undefined, [])).toBeNull();
  });
});
