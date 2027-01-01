import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SheetProvider } from '@/frame/sheet';
import { ToastProvider } from '@/frame/toast';
import { PlaceSheet } from '@/place/PlaceSheet';
import { readLegacy } from '../lib/legacy-source';

const app = readLegacy('app.js');
const html = renderToStaticMarkup(
  createElement(ToastProvider, null, createElement(SheetProvider, null, createElement(PlaceSheet))),
);

it('says what folhaLugar says, letter by letter', () => {
  const texts = [
    ...html.matchAll(/>([^<]+)</g),
    ...html.matchAll(/(?:placeholder|label)="([^"]+)"/g),
  ].map((match) => match[1] as string);
  expect(texts).toHaveLength(5);
  for (const text of texts) {
    expect(app).toContain(text);
  }
});

it.each([
  'Lugar escolhido: ',
  'Sem lugar escolhido.',
  'Pronto: ',
  ' anuros esperados em ',
  'Não usar lugar',
  'Procurando…',
  'Não achei. Tente uma cidade maior por perto.',
  'Não consegui sua localização. Busque a cidade mais perto.',
])('has "%s" in app.js', (text) => {
  expect(app).toContain(text);
});

it('opens with no cities and, with no place, no button to remove it', () => {
  expect(html).toMatch(/<div id="cidades" class="[^"]*"><\/div><div id="recado"/);
});
