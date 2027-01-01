// Every text and source of the page, against abrirPagina() of pagina.js, for all the species of
// the model and 200 from outside it. The parts of the page that belong to others are stood in for
// by their places.

import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { type AppSpecies, isInTesting, loadAppSpecies } from '@/lib/app-species';
import { loadWorld } from '@/lib/world';
import type { Situation } from '@/region/situations';
import { type Dossier, loadDossier } from '@/species/dossier';
import { SpeciesPage } from '@/species/page/SpeciesPage';
import { PageExtrasContext } from '@/species/page-extras';
import { fetchLegacy } from '../legacy-files';
import { legacyPage } from './legacy-page';
import { markup } from './markup';

vi.mock('@/frame/navigation', () => ({
  useNavigation: () => ({ open: () => undefined, back: () => undefined }),
}));
vi.mock('@/frame/toast', () => ({ useToast: () => () => undefined }));
vi.mock('@/photos/PhotoStrip', () => ({ PhotoStrip: () => null }));
vi.mock('@/songs/SongTypeButtons', () => ({
  SongTypeButtons: () =>
    createElement('div', { className: 'ouvir', 'data-ouvir': '', hidden: true }),
}));
vi.mock('@/songs/SpeciesSongs', () => ({
  SpeciesSongs: () => createElement('div', { 'data-cantos-app': '' }),
}));
vi.mock('@/songs/InternetSongs', () => ({
  InternetSongs: () =>
    createElement(
      'div',
      { 'data-cantos': '' },
      createElement('p', { className: 'suave' }, 'Procurando mais exemplos…'),
    ),
}));
vi.mock('@/species/SpeciesRow', () => ({
  SpeciesRow: ({ species }: { species: AppSpecies }) =>
    createElement('row', { 'data-sci': species.sci }),
}));
// The skeleton of the map, as the template of abrirPagina() writes it.
vi.mock('@/map/SpeciesMap', () => ({
  SpeciesMap: ({ children }: { children: ReactNode }) =>
    createElement(
      Fragment,
      null,
      createElement(
        'div',
        { className: 'mapa' },
        createElement('canvas', {
          'data-mapa': '',
          role: 'img',
          'aria-label': 'Mapa de onde a espécie ocorre',
        }),
        createElement(
          'button',
          { type: 'button', className: 'quieto', 'data-mundo': '' },
          'Ver o mundo',
        ),
      ),
      createElement('ul', { className: 'legenda', 'data-legenda': '' }),
      children,
      createElement('p', { className: 'fonte', 'data-fontemapa': '' }),
    ),
}));
const stages = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock('@/viewer3d/Viewer3d', () => ({
  Viewer3d: (props: Record<string, unknown>) => {
    stages.push(props);
    const size = { scale: 'escala', pair: 'escala dois' }[props.size as 'scale' | 'pair'];
    return createElement('div', {
      className: `palco ${size}`,
      'data-palco': props.mark as string,
      'data-label': props.label as string,
    });
  },
}));

type Case = {
  dossier: Dossier;
  similar?: AppSpecies[];
  byPhoto?: boolean;
  situation?: Situation;
  place?: { nome: string; lat: number; lon: number };
  encounters?: number;
};

function render(one: Case): string {
  const { dossier, similar = [], byPhoto = false, situation, place, encounters = 0 } = one;
  return renderToStaticMarkup(
    createElement(
      PageExtrasContext,
      { value: { similar, byPhoto, encounters } },
      createElement(SpeciesPage, { dossier, situation: situation ?? null, place: place ?? null }),
    ),
  );
}

// The stage of the model is compared by what it receives, below.
const withoutScene = (html: string) => html.replace(/ data-cena='[^']*'/g, '');

function legacyFor(one: Case) {
  const { dossier, similar = [], byPhoto = false, situation, place, encounters = 0 } = one;
  const species = dossier.species;
  return legacyPage({
    sci: dossier.sci,
    doModelo: species,
    situacao: situation ?? null,
    lugar: place ?? null,
    teste: !!species && isInTesting(species),
    ensinar: !species || isInTesting(species),
    parecidas: similar.map((one) => one.sci),
    byPhoto,
    noAlbum: encounters,
  });
}

async function compare(one: Case): Promise<string> {
  const legacy = await legacyFor(one);
  stages.length = 0;
  expect(markup(render(one)), one.dossier.sci).toEqual(markup(withoutScene(legacy)));
  const scene = /data-cena='([^']*)'/.exec(legacy)?.[1];
  const drawn = stages.map(({ items, scale, turn, tilt }) => ({
    itens: (items as { name: string; mm: number; sings?: boolean }[]).map((item) => ({
      nome: item.name,
      mm: item.mm,
      papo: item.sings,
    })),
    escala: scale,
    giro: turn,
    altura: tilt,
  }));
  expect(JSON.parse(JSON.stringify(drawn)), one.dossier.sci).toEqual(
    scene ? [JSON.parse(scene)] : [],
  );
  return legacy;
}

describe('species page', () => {
  let model: AppSpecies[];
  let outside: string[];

  beforeAll(async () => {
    vi.stubGlobal('fetch', fetchLegacy);
    model = await loadAppSpecies();
    const known = new Set(model.map((one) => one.sci));
    const rest = (await loadWorld()).especies.map((row) => row[0]).filter((s) => !known.has(s));
    const step = Math.floor(rest.length / 200);
    outside = rest.filter((_, i) => i % step === 0).slice(0, 200);
  });

  it.each([
    [0, 'Ainda falta no seu álbum'],
    [1, 'No seu álbum: 1 encontro'],
    [2, 'No seu álbum: 2 encontros'],
  ])('tells the %i encounters of the album as abrirPagina() does', async (encounters, text) => {
    const dossier = await loadDossier('Boana faber');
    const legacy = await compare({ dossier, encounters });
    expect(legacy).toContain(`>${text}</button>`);
  });

  it('writes what abrirPagina() writes, for every species of the model', async () => {
    expect(model.length).toBeGreaterThan(2000);
    for (const [i, species] of model.entries()) {
      const similar = i % 7 ? [] : model.slice(i + 1, i + 3);
      await compare({ dossier: await loadDossier(species.sci), similar, byPhoto: i % 2 === 0 });
    }
  }, 120_000);

  it('writes what abrirPagina() writes, for 200 species the app does not know', async () => {
    expect(outside.length).toBe(200);
    for (const [i, sci] of outside.entries()) {
      await compare({ dossier: await loadDossier(sci), byPhoto: i % 2 === 0 });
    }
  }, 60_000);

  it('says how it is where the person is, for E5', async () => {
    const dossier = await loadDossier('Boana faber');
    const place = { nome: 'Recife', lat: -8, lon: -35 };
    for (const situation of ['esperada', 'rara', 'longe', 'fora'] as const) {
      await compare({ dossier, situation, place });
    }
  });

  // No species of today's data reaches this notice: Adenomera saci falls before it, in the one of
  // a single recording.
  it('warns about the swapped name, and about the test without a recording', async () => {
    const dossier = await loadDossier('Boana faber');
    const species = { ...(dossier.species as AppSpecies), trocado: true, ensinada: undefined };
    const swapped = { ...dossier, species };
    expect(await compare({ dossier: swapped })).toContain('com o nome trocado');
    const few = { ...swapped, species: { ...species, trocado: false, am: 3 } };
    expect(await compare({ dossier: few })).toContain('está em teste');
  });

  it('covers the cases of the data', async () => {
    const pages = [];
    for (const sci of ['Phyllomedusa bicolor', 'Scinax pachycrus', 'Adenomera saci']) {
      pages.push(await compare({ dossier: await loadDossier(sci), byPhoto: true }));
    }
    const [bicolor, pachycrus, saci] = pages;
    expect(bicolor).toContain('Perigosa: não toque.');
    expect(pachycrus).toContain('mas a reconhece por foto');
    expect(saci).toContain('Não achei uma medida confiável');
  });
});
