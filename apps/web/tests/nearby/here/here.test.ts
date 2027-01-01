// "Aqui" against abrir() of perto.js: the same HTML, out of the style classes, for the places of
// the spec of E5 with the chances of the real lugar.onnx.

import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadAppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { HereCount } from '@/nearby/here/HereCount';
import { HereList } from '@/nearby/here/HereList';
import { KeepRegion } from '@/nearby/here/KeepRegion';
import type { GroupFilter } from '@/nearby/here/types';
import { type Here, toRegion } from '@/region/region';
import { situationsAt } from '@/region/situations';
import { weekOfYear } from '@/region/week';
import { readLegacy, sliceLegacy } from '../../lib/legacy-source';
import { openLegacyPlaceModel } from '../../model/legacy-place-model';

vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({ open: () => undefined }) }));
vi.mock('@/frame/toast', () => ({ useToast: () => () => undefined }));
vi.mock('@/species/Portrait', () => ({
  // The portrait and its eyes are compared in the tests of their own parts.
  Portrait: ({ sci }: { sci: string }) =>
    createElement('span', { className: 'mini', 'data-mini': sci }, createElement('svg')),
}));

const GROUPS: GroupFilter[] = ['todos', 'Perereca', 'Rã', 'Sapo', 'faltam'];
const WEEK_48 = new Date(2026, 11, 31);
const JUNE_15 = new Date(2026, 5, 15);

// "Medido no site atual" of the spec.
const CASES: [string, number, number, Date][] = [
  ['Recife', -8.05, -34.9, WEEK_48],
  ['Recife in June', -8.05, -34.9, JUNE_15],
  ['Manaus', -3.1, -60.02, WEEK_48],
  ['São Paulo', -23.55, -46.63, WEEK_48],
  ['Campinas', -22.9, -47.06, WEEK_48],
  ['Bogotá', 4.61, -74.08, WEEK_48],
  ['Lisboa', 38.72, -9.14, WEEK_48],
  ['Nairóbi', -1.29, 36.82, WEEK_48],
  ['Tóquio', 35.68, 139.69, WEEK_48],
  ['Townsville', -19.26, 146.8, WEEK_48],
  ['Honolulu', 21.3, -157.85, WEEK_48],
  ['Reykjavik', 64.15, -21.94, WEEK_48],
  ['Nuuk', 64.17, -51.73, WEEK_48],
  ['Middle of the Atlantic', -30, -20, WEEK_48],
  ['Antarctica', -77.8, 166.7, WEEK_48],
];

type Element = { innerHTML: string; querySelectorAll(): never[] };
type Button = { hidden: boolean; textContent: string; disabled: boolean };

type Legacy = {
  place: Place;
  here: Here[];
  album: ReadonlySet<string>;
  group: GroupFilter;
  kept?: string;
};

/** Runs cartao(), abrir() and guardar() of perto.js and returns what they write. */
async function legacy({ place, here, album, group, kept = '' }: Legacy) {
  const source = sliceLegacy('perto.js', '  const cartao =', '  return { abrir');
  const rarity = sliceLegacy('juntar.js', 'export const RARIDADE', '\n').replace('export ', '');
  const button = {} as Button;
  const app = {
    especies: () => here.map((one) => one.species),
    indice: () => new Map(here.map((one, i) => [one.species.sci, i])),
    daqui: () => here.map((one) => ({ sci: one.species.sci, situacao: one.situation })),
    retrato: (sci: string) => `<span class="mini" data-mini="${sci}"><svg></svg></span>`,
    olhar: () => undefined,
  };
  const open = new Function(
    'app',
    'album',
    'prefs',
    '$',
    'lembrar',
    'grupo',
    `const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => \`&#\${c.charCodeAt(0)};\`);
     const quandoChegar = () => {}; let vez = 0;
     ${sliceLegacy('perto.js', 'const MESES', '\n\n')}
     ${rarity}
     ${source}
     return abrir;`,
  )(
    app,
    { tem: (sci: string) => album.has(sci), pronto: null },
    { lugar: place },
    () => button,
    () => kept,
    group,
  ) as (box: Element, count: Element) => Promise<void>;
  const box: Element = { innerHTML: '', querySelectorAll: () => [] };
  const count: Element = { innerHTML: '', querySelectorAll: () => [] };
  await open(box, count);
  return { box: box.innerHTML, count: count.innerHTML, button };
}

const MARKS = [
  'bichos',
  'bicho',
  'foto-bicho',
  'mini',
  'tem',
  'nome-bicho',
  'raro',
  'bolinha',
  'laranja',
  'vermelha',
  'fichas',
  'suave',
  'vazio',
];

/** The HTML without what only the style needs. */
function bare(html: string): string {
  return html
    .replace(/<svg.*?<\/svg>/g, '<svg/>')
    .replace(/ (type="button"|style="[^"]*")/g, '')
    .replace(/ class="([^"]*)"/g, (_, names: string) => {
      const marks = names.split(/\s+/).filter((name) => MARKS.includes(name));
      return marks.length ? ` class="${marks.join(' ')}"` : '';
    })
    .replace(/\n\s*/g, '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

const render = (node: ReactNode) => bare(renderToStaticMarkup(node));

const lists = new Map<string, { place: Place; here: Here[] }>();

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    return new Response(readLegacy(url.replace('/coaxo/', '')));
  });
  const species = await loadAppSpecies();
  const chancesAt = await openLegacyPlaceModel(species.length);
  for (const [name, lat, lon, date] of CASES) {
    const place = { nome: name, lat, lon };
    const chances = await chancesAt({ lat, lon, week: weekOfYear(date) });
    const situations = await situationsAt(species, place, chances);
    lists.set(name, { place, here: toRegion(place, species, situations, chances).here });
  }
}, 60_000);

afterAll(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.useRealTimers();
});

async function compare(input: Legacy) {
  const { place, here, album, group } = input;
  const expected = await legacy(input);
  const list = createElement(HereList, { place, here, album, group, onGroup: () => undefined });
  expect(render(list), `${place.nome}, ${group}`).toBe(bare(expected.box));
  const count = createElement(HereCount, { place, here, album });
  expect(render(count), place.nome).toBe(bare(expected.count));
}

describe('"Aqui"', () => {
  it.each(CASES)('is that of perto.js in %s, with every filter', async (name) => {
    const { place, here } = lists.get(name) as { place: Place; here: Here[] };
    // Three found: the first, one further down and the last, as far as the list goes.
    const three = [here[0], here[13], here.at(-1)].flatMap((one) => (one ? [one.species.sci] : []));
    for (const album of [new Set<string>(), new Set(three)]) {
      for (const group of GROUPS) {
        await compare({ place, here, album, group });
      }
    }
  });

  it('tells that all were found', async () => {
    const { place, here } = lists.get('Lisboa') as { place: Place; here: Here[] };
    const album = new Set(here.map((one) => one.species.sci));
    await compare({ place, here, album, group: 'faltam' });
    const list = createElement(HereList, {
      place,
      here,
      album,
      group: 'faltam',
      onGroup: () => undefined,
    });
    expect(render(list)).toContain('Você já encontrou todas. Que coleção!');
  });

  it('names each of the twelve months', async () => {
    const { place, here } = lists.get('Tóquio') as { place: Place; here: Here[] };
    vi.useFakeTimers({ toFake: ['Date'] });
    const seen = new Set<string>();
    for (let month = 0; month < 12; month++) {
      vi.setSystemTime(new Date(2027, month, 15));
      await compare({ place, here, album: new Set<string>(), group: 'todos' });
      seen.add(render(createElement(HereCount, { place, here, album: new Set<string>() })));
    }
    expect(seen.size).toBe(12);
  });
});

describe('the button that keeps the region', () => {
  const states: [string, string, string, boolean][] = [
    ['nothing kept', 'Lisboa', '', true],
    ['this place kept', 'Lisboa', 'Lisboa', true],
    ['another place kept', 'Lisboa', 'Recife', true],
    ['no species', 'Nuuk', '', true],
    ['no caches in the browser', 'Lisboa', '', false],
  ];

  it.each(states)('is that of guardar() with %s', async (_, name, kept, hasCaches) => {
    const { place, here } = lists.get(name) as { place: Place; here: Here[] };
    vi.stubGlobal('caches', hasCaches ? {} : undefined);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'coaxo-fotos' && kept ? JSON.stringify(kept) : null),
    });
    const { button } = await legacy({
      place,
      here,
      album: new Set<string>(),
      group: 'todos',
      kept,
    });
    const html = render(createElement(KeepRegion, { place, here }));
    expect(html.includes('hidden=""')).toBe(button.hidden);
    expect(html).toContain(`>${button.textContent}<`);
  });
});
