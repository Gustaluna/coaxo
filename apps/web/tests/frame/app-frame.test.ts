import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AppFrame } from '@/frame/AppFrame';
import { readLegacy } from '../lib/legacy-source';

const html = renderToStaticMarkup(createElement(AppFrame));
const page = readLegacy('index.html');

const paths = (markup: string, from: string, to: string) =>
  [...markup.slice(markup.indexOf(from), markup.indexOf(to)).matchAll(/ d="([^"]+)"/g)].map(
    (match) => match[1],
  );

it('draws the header and the tabs with the paths of index.html', () => {
  for (const [from, to] of [
    ['<header', '</header>'],
    ['<nav', '</nav>'],
  ] as const) {
    expect(paths(html, from, to)).toEqual(paths(page, from, to));
  }
});

it('carries the red light filter of index.html', () => {
  const values = /<feColorMatrix values="([^"]+)"/;
  expect(html.match(values)?.[1]).toBe(page.match(values)?.[1]);
});

it('has the sheet with no label, and the place button lit for lack of a place', () => {
  expect(html).toMatch(/<dialog id="folha" class="[^"]*"><div id="conteudo-folha"/);
  expect(html).toMatch(/id="abrir-lugar" data-falta=""/);
});
