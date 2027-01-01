import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { InternetSongList } from '@/songs/InternetSongList';
import { SongTypeRow } from '@/songs/SongTypeButtons';
import { SpeciesSongsContent } from '@/songs/SpeciesSongsContent';
import { loadSongs, loadSongTypeData } from '@/songs/song-data';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

// The buttons only need the toast to exist: nothing is played here.
vi.mock('@/frame/toast', () => ({ useToast: () => () => undefined }));

const songs = JSON.parse(readLegacy('dados/cantos.json')) as Record<string, unknown[][]>;
const types = JSON.parse(readLegacy('dados/tipos.json'));
const everySpecies = [...new Set([...Object.keys(songs), ...Object.keys(types.especies)])];

const LICENSES = new Function(
  `${sliceLegacy('fotos.js', 'export const LICENCAS', 'const ABERTAS').replace('export ', '')}
   return LICENCAS;`,
)();
const escapeHtml = (text: unknown) => String(text ?? '');

/** cantosDoApp, credito and mostrarCantos of cantos.js, fed with the same files. */
const legacySongs = new Function(
  'lista',
  'tipos',
  'endereco',
  'limpo',
  'LICENCAS',
  'quandoChegar',
  `${sliceLegacy('cantos.js', 'export async function cantosDoApp', 'export const temCanto').replace('export ', '')}
   ${sliceLegacy('cantos.js', 'export const credito', '// o desenho de um canto').replace('export ', '')}
   ${sliceLegacy('cantos.js', 'export async function mostrarCantos', '// A explicação dos tipos').replace('export ', '')}
   return { cantosDoApp, mostrarCantos };`,
)(
  async () => songs,
  async () => types,
  async (file: string) => `/coaxo/cantos/${file}.mp3`,
  escapeHtml,
  LICENSES,
  () => undefined,
) as {
  cantosDoApp(sci: string): Promise<{ url: string }[]>;
  mostrarCantos(box: object, sci: string, options: object): Promise<number>;
};

/** Tags, texts and links in order, leaving out drawings, classes, styles and handlers. */
const outline = (markup: string) =>
  markup
    .replace(/<!-- -->/g, '')
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/ (class|style|type|target|rel)(="[^"]*")?/g, '')
    .replace(/ (data-tipos-de-canto|data-ouvir|open|hidden)=""/g, ' $1')
    .split(/(<[^>]+>)/)
    .map((piece) => piece.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

const render = (element: ReactElement) => outline(renderToStaticMarkup(element));

beforeAll(() => {
  const files: Record<string, unknown> = {
    '/coaxo/dados/cantos.json': songs,
    '/coaxo/dados/tipos.json': types,
  };
  vi.stubGlobal('fetch', async (url: string) => new Response(JSON.stringify(files[url])));
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('the songs of the species page', () => {
  it('writes what mostrarCantos writes, for every species of cantos.json and tipos.json', async () => {
    const data = await loadSongTypeData();
    expect(everySpecies.length).toBeGreaterThan(1000);
    for (const sci of everySpecies) {
      const box = { innerHTML: '', querySelectorAll: () => [] };
      await legacySongs.mostrarCantos(box, sci, { TOCAR: '', vivo: () => true });
      const actual = render(
        createElement(SpeciesSongsContent, {
          sci,
          songs: await loadSongs(sci),
          types: data,
          onExplain: () => undefined,
        }),
      );
      expect(actual, sci).toEqual(outline(box.innerHTML));
    }
  });

  it('draws one canvas for each song', async () => {
    const list = await loadSongs('Boana faber');
    const markup = renderToStaticMarkup(
      createElement(SpeciesSongsContent, {
        sci: 'Boana faber',
        songs: list,
        types: await loadSongTypeData(),
        onExplain: () => undefined,
      }),
    );
    expect(markup.match(/<canvas/g)).toHaveLength(list.length);
    expect(outline(markup)).toContain('<canvas data-tela="0" aria-hidden="true">');
  });

  it('has the pills of the top of the page, one for each type, for every species', async () => {
    const line = sliceLegacy('pagina.js', '  cantosDoApp(sci).then(l =>', '\n');
    for (const sci of Object.keys(songs)) {
      const box = { hidden: true, innerHTML: '' };
      await new Function(
        'cantosDoApp',
        'sci',
        'achar',
        'vivo',
        'TOCAR',
        'tocar',
        `return ${line.trim()}`,
      )(
        legacySongs.cantosDoApp,
        sci,
        () => box,
        () => true,
        '',
        () => undefined,
      );
      expect(box.hidden, sci).toBe(false);
      const actual = renderToStaticMarkup(
        createElement(SongTypeRow, { songs: await loadSongs(sci) }),
      );
      // Without the <div> around the pills.
      expect(outline(actual).slice(1, -1), sci).toEqual(outline(box.innerHTML));
    }
  });
});

describe('the examples from the internet', () => {
  const block = sliceLegacy(
    'pagina.js',
    '    const tem = await noApp;',
    "    c.onclick = e => { const b = e.target.closest('[data-canto]')",
  );
  const legacy = new Function(
    'l',
    'noApp',
    'vivo',
    'achar',
    'limpo',
    'TOCAR',
    'SEM_REDE',
    `return (async () => { ${block} })();`,
  ) as (...args: unknown[]) => Promise<void>;

  const found = [1, 2].map((n) => ({
    url: `https://static.inaturalist.org/sounds/${n}.mp3`,
    lic: 'CC BY',
    autor: `Pessoa ${n}`,
    onde: 'Recife, Brasil',
    link: `https://www.inaturalist.org/observations/${n}`,
  }));

  it.each([
    ['two, and the app has songs', found, 2],
    ['two, and the app has none', found, 0],
    ['none free, and the app has songs', [], 1],
    ['none free, and the app has none', [], 0],
    ['no internet, and the app has songs', null, 1],
    ['no internet, and the app has none', null, 0],
  ])('writes what abrirPagina writes: %s', async (_case, list, count) => {
    const box = { innerHTML: '' };
    await legacy(
      list,
      Promise.resolve(count),
      () => true,
      () => box,
      escapeHtml,
      '',
      false,
    );
    const actual = render(createElement(InternetSongList, { songs: list, appSongs: count }));
    expect(actual).toEqual(outline(box.innerHTML));
  });

  it('keeps searching while one of the two lists is not known', () => {
    for (const props of [
      { songs: undefined, appSongs: 1 },
      { songs: found, appSongs: null },
    ]) {
      expect(render(createElement(InternetSongList, props))).toContain('Procurando mais exemplos…');
    }
  });
});
