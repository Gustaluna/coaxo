import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SongCredit } from '@/songs/SongCredit';
import type { Song } from '@/songs/song-data';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

const songs = JSON.parse(readLegacy('dados/cantos.json')) as Record<string, unknown[]>;
const types = JSON.parse(readLegacy('dados/tipos.json'));

type LegacySong = Record<'arquivo' | 'tipo' | 'nome' | 'quem' | 'lic' | 'link' | 'url', string> & {
  segundos: number;
  onde?: string;
  nota?: string;
};

/** cantosDoApp of cantos.js, fed with the same files. */
const legacySongs = new Function(
  'lista',
  'tipos',
  'endereco',
  `${sliceLegacy('cantos.js', 'export async function cantosDoApp', 'export const temCanto').replace('export ', '')}
   return cantosDoApp;`,
)(
  async () => songs,
  async () => types,
  async (file: string) => new URL(`cantos/${file}.mp3`, 'http://localhost/coaxo/cantos.js').href,
) as (sci: string) => Promise<LegacySong[]>;

const legacyCredit = new Function(
  'limpo',
  'LICENCAS',
  `${sliceLegacy('cantos.js', 'export const credito', '// o desenho de um canto').replace('export ', '')}
   return credito;`,
)(
  (text: unknown) => String(text ?? ''),
  new Function(
    `${sliceLegacy('fotos.js', 'export const LICENCAS', 'const ABERTAS').replace('export ', '')}
     return LICENCAS;`,
  )(),
) as (song: LegacySong) => string;

const asSong = (song: LegacySong) => ({
  file: song.arquivo,
  type: song.tipo,
  typeName: song.nome,
  seconds: song.segundos,
  author: song.quem,
  license: song.lic,
  link: song.link,
  place: song.onde,
  note: song.nota,
  url: song.url,
});

const fetchMock = vi.fn<(url: string) => Promise<Response>>();
let data: typeof import('@/songs/song-data');

function serve(files: Record<string, unknown>) {
  fetchMock.mockImplementation(async (url) =>
    url in files ? new Response(JSON.stringify(files[url])) : new Response('no', { status: 404 }),
  );
}
const ALL = { '/coaxo/dados/cantos.json': songs, '/coaxo/dados/tipos.json': types };

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('fetch', fetchMock);
  data = await import('@/songs/song-data');
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('loadSongs', () => {
  it('gives the same list, in the same order, as cantosDoApp for every species', async () => {
    serve(ALL);
    const species = Object.keys(songs);
    expect(species.length).toBeGreaterThan(1000);
    for (const sci of species) {
      const actual = (await data.loadSongs(sci)).map((song) => ({
        ...song,
        url: new URL(song.url, 'http://localhost').href,
      }));
      expect(actual, sci).toEqual((await legacySongs(sci)).map(asSong));
    }
  });

  it('puts the advertisement call first, whatever the file says', async () => {
    const row = (type: string) => [`x-${type}`, type, 1, 'a', 'cc0', 'https://x'];
    serve({
      ...ALL,
      '/coaxo/dados/cantos.json': { 'A b': [row('chuva'), row('soltura'), row('anuncio')] },
    });
    const list = await data.loadSongs('A b');
    expect(list.map((song) => song.type)).toEqual(['anuncio', 'soltura', 'chuva']);
    expect((await data.loadMainSong('A b'))?.type).toBe('anuncio');
  });

  it('has nothing for a species without songs, or without cantos.json', async () => {
    serve({ '/coaxo/dados/tipos.json': types });
    expect(await data.loadSongs('Boana faber')).toEqual([]);
    expect(await data.loadMainSong('Boana faber')).toBeNull();
  });

  it('fails without tipos.json, and loadMainSong answers null', async () => {
    serve({ '/coaxo/dados/cantos.json': songs });
    await expect(data.loadSongs('Boana faber')).rejects.toThrow('tipos.json');
    expect(await data.loadMainSong('Boana faber')).toBeNull();
  });
});

describe('SongCredit', () => {
  it('says what credito says, for every song', async () => {
    serve(ALL);
    const plain = (markup: string) => markup.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
    for (const sci of Object.keys(songs)) {
      for (const legacy of await legacySongs(sci)) {
        const markup = renderToStaticMarkup(createElement(SongCredit, { song: asSong(legacy) }));
        expect(plain(markup).replace(/&amp;/g, '&')).toBe(legacyCredit(legacy));
      }
    }
  });

  it('joins what comes before into the first text node, as the current app writes one', () => {
    const song = { author: 'Ana', license: 'cc0', link: 'https://example.org' } as Song;
    const markup = renderToStaticMarkup(createElement(SongCredit, { song, lead: 'Rococó. ' }));
    expect(markup).toMatch(/^Rococó\. Gravado por Ana, <a /);
  });
});
