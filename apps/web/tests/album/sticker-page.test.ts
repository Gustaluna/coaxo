// One sticker has the same HTML as abrirFigurinha() of album.js, style classes aside.

import { createElement, createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { historyOf, toSticker } from '@/album/collection';
import { type StickerActions, StickerPage } from '@/album/StickerPage';
import type { Encounter } from '@/storage/types';
import { legacyModel } from '../species/legacy-species';
import { bare } from './bare';
import { legacyAlbum } from './legacy-album';

vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({}) }));

const nothing = () => undefined;
const actions: StickerActions = {
  openSticker: nothing,
  openSpecies: nothing,
  openRecord: nothing,
  changePhoto: nothing,
  remove: nothing,
  note: nothing,
};

const at = (month: number, day: number, hour: number) =>
  new Date(2026, month, day, hour, 12).getTime();
const olinda = { nome: 'Olinda, PE', lat: -8, lon: -34.86 };
const recife = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };

const encounter = (id: number, extra: Partial<Encounter>): Encounter => ({
  id,
  sci: 'Boana faber',
  quando: at(0, id, 20),
  lugar: recife,
  como: 'canto',
  ...extra,
});

/** Every kind of encounter, with and without place, record and certainty. */
const ALL_KINDS: Encounter[] = [
  encounter(1, { gravacao: 3, certeza: { pct: 95, texto: 'muito provável' } }),
  encounter(2, { como: 'foto', lugar: olinda, quando: at(1, 2, 23) }),
  encounter(3, { como: 'canto e foto', gravacao: 'solta-1', quando: at(11, 3, 0) }),
  encounter(4, { como: 'visto', lugar: null, quando: at(11, 4, 21) }),
  encounter(5, { lugar: olinda, quando: at(11, 5, 12) }),
];

async function compare(sci: string, encounters: Encounter[]): Promise<void> {
  const { species } = await legacyModel();
  const cards = species as unknown as Record<string, unknown>[];
  const card = cards.find((one) => one.sci === sci);
  const sorted = [...encounters].sort((a, b) => a.quando - b.quando);
  const mine = sorted.filter((one) => one.sci === sci);
  const album = {
    encounters: sorted,
    bySpecies: new Map(mine.length ? [[sci, mine]] : []),
  };
  const model = {
    sticker: toSticker({ sci }, { album, species: new Map(card ? [[sci, card]] : []) }),
    recognized: !!card,
    history: mine.length ? historyOf(mine) : null,
  };
  const page = createElement(StickerPage, {
    model,
    credit: null,
    map: createRef<HTMLCanvasElement>(),
    actions,
  });
  const legacy = legacyAlbum({
    species: cards,
    data: { mundo: { especies: [], familias: [], paises: {} } },
    here: [],
    country: null,
    place: null,
    encounters,
    scope: 'aqui',
  });
  const back = '<button class="voltar" data-voltar>‹ Voltar</button>';
  expect(back + bare(renderToStaticMarkup(page))).toBe(bare(await legacy.sticker(sci)));
}

describe('one sticker', () => {
  it('that is missing, known or not by its song', async () => {
    await compare('Boana faber', []);
    await compare('Hylodes pipilans', []);
    await compare('Nome inventado', []);
  });

  it('with one encounter and with every kind of them', async () => {
    await compare('Boana faber', [encounter(1, {})]);
    await compare('Boana faber', ALL_KINDS);
  });

  it('with many encounters and no place at all', async () => {
    const many = Array.from({ length: 14 }, (_, i) =>
      encounter(i + 1, { lugar: null, quando: at(i % 3, i + 1, (i * 5) % 24) }),
    );
    await compare('Boana faber', many);
  });
});
