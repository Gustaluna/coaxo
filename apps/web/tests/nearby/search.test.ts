// The list and the search against listarEspecies() of app.js, run as it is.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { loadAppSpecies } from '@/lib/app-species';
import { loadPhotoSpecies } from '@/lib/photo-species';
import { formatCount, toSearchKey } from '@/lib/text';
import { loadWorld } from '@/lib/world';
import { countText, listAll, type NearbyLists, searchSpecies } from '@/nearby/search';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';
import { fetchLegacy } from '../species/legacy-files';
import { legacyModel } from '../species/legacy-species';

const SEARCHES = [
  ...['', 'a', 'sapo', 'rã', 'RA', 'ra', 'perereca', 'Perereca-', 'sapo cururu', 'cururu'],
  ...['sapo-cururu', 'sapo_cururu', 'cururu.', 'pererec', 'jia', 'gia', 'intanha', 'ferreiro'],
  ...['uranoscopa', 'vitreorana uranoscopa', 'Vitreorana parvula', 'boana', 'Boana faber'],
  ...['scinax pachycrus', 'hylodes pipilans', 'hylodes', 'pipidae', 'Hylidae', 'bufonidae'],
  ...['leptodactylidae', 'phyllomedus', 'tree frog', 'bullfrog', 'toad', "cook's", 'poison'],
  ...[
    'smith',
    'l.',
    'x-signatus',
    'x signatus',
    'signatus',
    'v-signatus',
    'v signatus',
    'ação',
    'acao',
    'órgão',
    '  boana  ',
  ],
  ...[
    'boana   faber',
    'zzzz',
    'nada disso',
    '123',
    '-',
    'bufo bufo',
    'rhinella marina',
    'ololygon',
  ],
];

type Run = { count: string; items: string[]; empty: boolean };

let lists: NearbyLists;
let runLegacy: (typed: string, filter: string) => Promise<Run>;

beforeAll(async () => {
  vi.stubGlobal('fetch', fetchLegacy);
  const [species, world, byPhoto] = await Promise.all([
    loadAppSpecies(),
    loadWorld(),
    loadPhotoSpecies(),
  ]);
  lists = { species, world, byPhoto };

  const legacy = await legacyModel();
  const source = [
    sliceLegacy('catalogo.js', 'const semAcento', 'export const codigos'),
    sliceLegacy('app.js', 'const chaveNome', 'function acharNomes'),
    sliceLegacy('app.js', 'async function listarEspecies()', 'async function listarPais'),
  ].join('\n');
  const build = new Function(
    'especies',
    'mundo',
    'foto',
    'typed',
    'filtro',
    `const elements = {}, $ = id => elements[id] ??= { value: id === 'busca' ? typed : '' };
     const document = { querySelectorAll: () => [] }, asDaFoto = async () => foto;
     const indice = new Map(especies.map((e, i) => [e.sci, i])), prefs = {}, situacoes = null;
     const dados = async () => mundo, milhar = n => n.toLocaleString('pt-BR');
     const linha = i => especies[i].sci, linhaDeFora = sci => sci;
     let pintura = 0, items = [];
     const encher = (ul, all, draw) => { items = all.map(draw); };
     ${source}
     return listarEspecies().then(() => ({ count: $('conta').textContent, items,
       empty: /Nenhum anuro/.test($('especies').innerHTML ?? '') }));`,
  );
  runLegacy = (typed, filter) =>
    build(legacy.species, JSON.parse(readLegacy('dados/mundo.json')), lists.byPhoto, typed, filter);
});

describe('search', () => {
  test('has at least 50 searches', () => {
    expect(SEARCHES.length).toBeGreaterThanOrEqual(50);
  });

  test('finds the same species as the current app, in the same order', async () => {
    for (const typed of SEARCHES.filter((one) => toSearchKey(one))) {
      const old = await runLegacy(typed, 'todas');
      const found = searchSpecies(toSearchKey(typed), lists);
      expect(
        found.map((one) => one.sci),
        typed,
      ).toEqual(old.items);
      expect(countText(found.length), typed).toBe(old.count);
      expect(found.length === 0, typed).toBe(old.empty);
    }
  });

  test('writes one, several and none as the current app', () => {
    expect([countText(0), countText(1), countText(3000)]).toEqual([
      '0 encontradas',
      '1 encontrada',
      `${formatCount(3000)} encontradas`,
    ]);
  });
});

test('"Todas" has the species, the order and the sentence of the current app', async () => {
  const old = await runLegacy('', 'todas');
  const all = listAll(lists);
  expect(all.items.map((one) => one.sci)).toEqual(old.items);
  expect(all.text).toBe(old.count);
});
