// The fake internet of the browser tests.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Route } from '@playwright/test';

const LEGACY = resolve(import.meta.dirname, '../../legacy');

/** The same fake internet as testes/testar_app.mjs, with answers in the same format. */
export function fakeAnswer(route: Route): Promise<void> {
  const url = new URL(route.request().url());
  const headers = { 'access-control-allow-origin': '*' };
  const json = (body: unknown) =>
    route.fulfill({ contentType: 'application/json', headers, body: JSON.stringify(body) });
  const sound = () =>
    route.fulfill({
      contentType: 'audio/mpeg',
      body: readFileSync(resolve(LEGACY, 'modelo/exemplo.mp3')),
    });
  const photo = (id: number, license: string) => ({
    photo: {
      id,
      license_code: license,
      attribution_name: `Pessoa ${id}`,
      url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/square.jpg`,
    },
  });

  if (url.hostname === 'api.inaturalist.org') {
    const address = decodeURIComponent(url.href);
    const batch = /\/taxa\/([\d,]+)/.exec(address)?.[1];
    if (batch) {
      const closed = {
        photo: {
          id: 1,
          license_code: null,
          attribution_name: 'fechada',
          url: 'https://static.inaturalist.org/photos/1/square.jpg',
        },
      };
      const results = batch.split(',').map((id) => ({
        id: Number(id),
        taxon_photos: [
          closed,
          photo(Number(id) * 10 + 1, 'cc-by'),
          photo(Number(id) * 10 + 2, 'cc0'),
        ],
      }));
      return json({ results });
    }
    const name = /\/taxa\?q=([^&]+)/.exec(address)?.[1];
    if (name) {
      return json({ results: [{ id: 999, name }] });
    }
    if (address.includes('sounds=true')) {
      const recording = {
        id: 6,
        license_code: 'cc-by-nc',
        attribution: '(c) Pessoa',
        file_url: 'https://static.inaturalist.org/sounds/6.mp3',
      };
      const observation = {
        id: 5,
        place_guess: 'Manaus, Brasil',
        user: { name: 'Pessoa que gravou' },
        sounds: [recording],
      };
      return json({ results: [observation] });
    }
    return json({ results: [] });
  }
  if (url.hostname === 'inaturalist-open-data.s3.amazonaws.com') {
    const images = readdirSync(resolve(LEGACY, 'fotos')).filter((n) => /\d\.webp$/.test(n));
    const id = Number(/photos\/(\d+)/.exec(url.pathname)?.[1] ?? 0);
    const image = images[id % images.length] as string;
    return route.fulfill({
      contentType: 'image/webp',
      headers,
      body: readFileSync(resolve(LEGACY, 'fotos', image)),
    });
  }
  if (url.hostname === 'static.inaturalist.org' && url.pathname.startsWith('/sounds/')) {
    return sound();
  }
  if (url.hostname === 'api.gbif.org') {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">' +
      '<path d="M300 560l14 8v16l-14 8-14-8v-16z" fill="#f59e2c" fill-opacity=".7"/></svg>';
    return route.fulfill({ contentType: 'image/svg+xml', body: svg });
  }
  return route.abort();
}
