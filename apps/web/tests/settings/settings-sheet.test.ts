import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SheetProvider } from '@/frame/sheet';
import { ToastProvider } from '@/frame/toast';
import { APP_VERSION } from '@/lib/app-version';
import { RarityLegend } from '@/settings/RarityLegend';
import { SettingsSheet } from '@/settings/SettingsSheet';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

const legend = new Function(
  `${sliceLegacy('app.js', 'const legendaBolinhas', 'const marcas')} return legendaBolinhas;`,
)() as string;

/** Runs folhaAjustes of app.js with the defaults and returns the HTML of the sheet. */
function legacySheet(): string {
  let html = '';
  const version = /const VERSAO = '([^']*)'/.exec(readLegacy('app.js'))?.[1] as string;
  const source = sliceLegacy('app.js', 'function folhaAjustes()', '// as contas saem');
  new Function(
    'folha',
    'prefs',
    'instalar',
    'legendaBolinhas',
    'VERSAO',
    'contarEspecies',
    `${source} folhaAjustes();`,
  )(
    (sheet: string) => {
      html = sheet;
    },
    { sensibilidade: 'normal', teste: true, vermelha: false },
    null,
    legend,
    version,
    async () => undefined,
  );
  // The only thing the current app does not have: the import, right below the export.
  const exported = /<button[^>]*data-exportar[^>]*>Exportar meu álbum<\/button>/;
  expect(html).toMatch(exported);
  return html
    .replace(exported, '$&<button class="quieto" data-importar>Importar um álbum</button>')
    .replace(version, APP_VERSION);
}

/** What is read on the screen: the text between the tags, one piece per line. */
const texts = (html: string) =>
  html
    .split(/<\/?(?:h2|div|p|button|label|span|details|summary|br)\b[^>]*>|<input[^>]*>/)
    .map((piece) => piece.trim())
    .filter(Boolean);

/** The tags in order: the same elements, whatever their classes. */
const tags = (html: string) => [...html.matchAll(/<([a-z0-9]+)/g)].map((match) => match[1]);

const render = () =>
  renderToStaticMarkup(
    createElement(
      ToastProvider,
      null,
      createElement(SheetProvider, null, createElement(SettingsSheet)),
    ),
    // The message of the toast comes after the sheet, and is not part of it.
  ).replace(/<div id="recado".*$/, '');

describe('SettingsSheet', () => {
  it('writes the texts of folhaAjustes, in the same order', () => {
    expect(texts(render())).toEqual(texts(legacySheet()));
  });

  it('has the same elements as folhaAjustes', () => {
    expect(tags(render())).toEqual(tags(legacySheet()));
  });

  it('draws the legend of the dots as the current app', () => {
    const html = renderToStaticMarkup(createElement(RarityLegend));
    expect(texts(html)).toEqual(texts(legend));
    expect(tags(html)).toEqual(tags(legend));
  });
});
