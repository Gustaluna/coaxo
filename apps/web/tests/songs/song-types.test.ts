import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SongTypesContent } from '@/songs/SongTypesContent';
import { loadSongTypesPage } from '@/songs/song-types-page';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

// The buttons only need the toast to exist: nothing is played here.
vi.mock('@/frame/toast', () => ({ useToast: () => () => undefined }));

const read = (path: string) => JSON.parse(readLegacy(path));
const songs = read('dados/cantos.json') as Record<string, string[][]>;
const types = read('dados/tipos.json');
const model = read('modelo/especies.json') as { especies: { sci: string; pop?: string }[] };
const extra = read('modelo/extra.json') as { especies: { sci: string; pop?: string }[] };

/** The HTML that explicarTipos of cantos.js puts in the sheet. */
async function legacySheet(): Promise<string> {
  const source = sliceLegacy(
    'cantos.js',
    'export async function explicarTipos',
    '// guarda no aparelho',
  ).replace('export ', '');
  let html = '';
  const species = [...model.especies, ...extra.especies];
  const run = new Function(
    'tipos',
    'cantosDoApp',
    'credito',
    'limpo',
    'document',
    `${source}; return explicarTipos;`,
  )(
    async () => types,
    async (sci: string) =>
      (songs[sci] ?? []).map(([file, tipo, , quem, lic, link, onde]) => ({
        tipo,
        quem,
        lic,
        link,
        onde,
        url: file,
      })),
    (x: { quem: string; onde?: string; link: string; lic: string }) =>
      `Gravado por ${x.quem}${x.onde ? ` em ${x.onde}` : ''}, <a href="${x.link}">${x.lic.toUpperCase()}</a>. Trecho cortado e limpo.`,
    (text: unknown) => String(text ?? ''),
    { querySelectorAll: () => [] },
  ) as (options: object) => Promise<void>;
  await run({
    folha: (next: string) => {
      html = next;
    },
    TOCAR: '',
    nome: (sci: string) => species.find((each) => each.sci === sci)?.pop || `<i>${sci}</i>`,
  });
  return html;
}

/** Tags, texts and links in order, leaving out drawings, classes and styles. */
const outline = (markup: string) =>
  markup
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/ (class|style|type|target|rel)(="[^"]*")?/g, '')
    // The license names are compared in song-data.test.ts.
    .replace(/(<a href="[^"]*">)(CC[^<]*|domínio público)(<\/a>)/gi, '$1license$3')
    .replace(/data-fechar=""/g, 'data-fechar')
    .split(/(<[^>]+>)/)
    .map((piece) => piece.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

beforeAll(() => {
  const files: Record<string, unknown> = {
    '/coaxo/dados/cantos.json': songs,
    '/coaxo/dados/tipos.json': types,
    '/coaxo/modelo/especies.json': model,
    '/coaxo/modelo/extra.json': extra,
  };
  vi.stubGlobal('fetch', async (url: string) => new Response(JSON.stringify(files[url])));
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('the sheet of song types', () => {
  it('has the 8 types in the order of tipos.json, with an example in the 7 that have one', async () => {
    const page = await loadSongTypesPage();
    expect(page.types.map((type) => type.key)).toEqual(types.ordem);
    expect(page.types).toHaveLength(8);
    expect(page.types.filter((type) => type.example)).toHaveLength(7);
    expect(page.types.map((type) => type.example?.sci)).toEqual(
      types.ordem.map((key: string) => types.exemplos[key]),
    );
  });

  it('writes what explicarTipos writes', async () => {
    const page = await loadSongTypesPage();
    // React writes a separator between texts that sit next to each other.
    const markup = renderToStaticMarkup(createElement(SongTypesContent, page)).replace(
      /<!-- -->/g,
      '',
    );
    expect(outline(markup)).toEqual(outline(await legacySheet()));
  });
});
