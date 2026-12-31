import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { metadata, viewport } from '@/app/layout';
import HomePage from '@/app/page';
import { readLegacy } from './lib/legacy-source';

const html = renderToStaticMarkup(createElement(HomePage));

/** The text between tags, one item per run, without the drawings. */
const texts = (markup: string) =>
  markup
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .split(/<[^>]+>/)
    .map((text) => text.trim())
    .filter(Boolean);

const HIDDEN = ['6 kHz', '4', '2', '0:00'];

/** The same, for the parts of index.html that are on screen when the app opens. */
function legacyTexts(): string[] {
  const page = readLegacy('index.html');
  const part = (from: string, to: string) => page.slice(page.indexOf(from), page.indexOf(to));
  return [
    ...texts(part('<header', '</header>')),
    ...texts(part('<section id="tela-ouvir"', '<section id="tela-foto"'))
      // The clock and the scale of the spectrogram belong to the listening, which is hidden.
      .filter((text) => !HIDDEN.includes(text)),
    ...texts(part('<nav', '</nav>')),
  ];
}

describe('home page', () => {
  it('shows the texts and buttons of index.html, in its order', () => {
    expect(texts(html).filter((text) => !HIDDEN.includes(text))).toEqual(legacyTexts());
    expect(legacyTexts()).toContain('Quem está cantando?');
  });

  it('starts as the current app while the model loads', () => {
    expect(html).toContain('data-estado="carregando"');
    expect(html).toMatch(/<button[^>]*id="botao"[^>]*disabled=""[^>]*aria-label="Ouvir"/);
    for (const id of ['abrir-lugar', 'abrir-ajustes', 'fotografar', 'mais', 'folha', 'recado']) {
      expect(html).toContain(`id="${id}"`);
    }
  });

  it('keeps the title and theme color of index.html', () => {
    expect(metadata.title).toBe('Coaxo');
    expect(viewport.themeColor).toBe('#07130c');
    expect(metadata.robots).toBeUndefined();
  });
});
