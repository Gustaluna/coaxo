// Runs grupos.js of the current app and compares what it writes with the new page, element by
// element. The 3D models and the drawings belong to other folders: both sides get a placeholder.

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@/groups/cited-texts';
import { GroupsPage, type PageData } from '@/groups/GroupsPage';
import type { AppSpecies } from '@/lib/app-species';
import { readLegacy } from '../lib/legacy-source';

vi.mock('@/viewer3d/Viewer3d', () => ({
  Viewer3d: ({ mark, label }: { mark: string; label: string }) =>
    createElement('div', { 'data-stage': mark, title: label }),
}));

// vi.mock runs before the imports, so what its factories use has to be hoisted with them.
const { drawing } = vi.hoisted(() => ({ drawing: () => 'DRAWING' }));
vi.mock('@/groups/figures/FamilyTree', () => ({ FamilyTree: drawing }));
vi.mock('@/groups/figures/Fingertip', () => ({ Fingertip: drawing }));
vi.mock('@/groups/figures/FoamNest', () => ({ FoamNest: drawing }));
vi.mock('@/groups/figures/Jump', () => ({ Jump: drawing }));
vi.mock('@/groups/figures/PoisonGland', () => ({ PoisonGland: drawing }));
vi.mock('@/groups/figures/Skin', () => ({ Skin: drawing }));
vi.mock('@/groups/figures/ToeDisc', () => ({ ToeDisc: drawing }));

const data: PageData = {
  references: JSON.parse(readLegacy('dados/grupos.json')),
  world: JSON.parse(readLegacy('dados/mundo.json')),
  species: (JSON.parse(readLegacy('modelo/especies.json')) as { especies: AppSpecies[] }).especies,
};

const element = () => ({
  innerHTML: '',
  scrollTop: 0,
  insertAdjacentHTML(_: string, html: string) {
    this.innerHTML += html;
  },
});

/** What abrir() of grupos.js leaves in #tela-grupos. */
async function legacyPage(tab: Tab): Promise<string> {
  const source = readLegacy('grupos.js')
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '');
  const stubs: Record<string, unknown> = {
    cantoPrincipal: async () => null,
    dados: async (name: string) => (name === 'grupos' ? data.references : data.world),
    apagar3d: () => undefined,
    montar3d: async () => null,
    palco: (mark: string, label: string) => `<div data-stage="${mark}" title="${label}"></div>`,
    FIGURAS: new Proxy({}, { get: () => () => 'DRAWING' }),
    quandoChegar: () => undefined,
  };
  const create = new Function(...Object.keys(stubs), `${source}\nreturn criarGrupos;`)(
    ...Object.values(stubs),
  );
  const body = element();
  const screen = {
    ...element(),
    querySelectorAll: () => [],
    querySelector: (selector: string) => {
      if (selector === '.grupo-corpo') {
        return body;
      }
      return selector === '[data-texto-parte]' ? element() : null;
    },
  };
  const app = {
    $: () => screen,
    especies: () => data.species,
    indice: () => new Map(data.species.map((one, i) => [one.sci, i])),
    daqui: () => [],
    olhar: () => undefined,
    prefs: {},
  };
  await create(app).abrir({ grupo: tab }, () => true);
  return screen.innerHTML.replace(/><\/div>$/, () => `>${body.innerHTML}</div>`);
}

const newPage = (tab: Tab) => {
  const ignore = () => undefined;
  return renderToStaticMarkup(
    createElement(GroupsPage, {
      tab,
      data,
      onBack: ignore,
      onTab: ignore,
      onSource: ignore,
      onSongTypes: ignore,
    }),
  );
};

const decode = (text: string) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

type Element = { tag: string; attributes: string; classes: string[] };

/** Splits markup into elements and texts. "type" and classes are not part of the attributes. */
function read(markup: string): { elements: Element[]; content: string[] } {
  const elements: Element[] = [];
  const content: string[] = [];
  const clean = markup.replaceAll('<!-- -->', '');
  for (const [, close, tag, rest = '', text] of clean.matchAll(
    /<(\/?)([a-z][a-z0-9]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g,
  )) {
    if (text !== undefined) {
      if (text.trim()) {
        content.push(decode(text).replace(/\s+/g, ' '));
      }
      continue;
    }
    if (close) {
      content.push(`</${tag}>`);
      continue;
    }
    const attributes: string[] = [];
    let classes: string[] = [];
    for (const [, name = '', value = ''] of rest.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) {
      if (name === 'class') {
        classes = value.split(/\s+/).filter(Boolean);
      } else if (name !== 'type' && name !== 'style') {
        attributes.push(`${name}=${decode(value)}`);
      } else if (name === 'style' && value.startsWith('--')) {
        attributes.push(`${name}=${value}`);
      }
    }
    const one = { tag: tag as string, attributes: attributes.sort().join(' '), classes };
    elements.push(one);
    content.push(`<${one.tag} ${one.attributes}>`);
  }
  return { elements, content };
}

describe.each<Tab>(['geral', 'sapo', 'ra', 'perereca'])('part "%s" of the groups page', (tab) => {
  it('has the elements, texts, source numbers and addresses of grupos.js', async () => {
    const current = read(await legacyPage(tab));
    const next = read(newPage(tab));

    expect(current.elements.length).toBeGreaterThan(40);
    expect(next.content).toEqual(current.content);
  });

  it('keeps the class names of the current app as marks', async () => {
    const current = read(await legacyPage(tab));
    const next = read(newPage(tab));
    const missing = current.elements.flatMap(({ tag, classes }, i) =>
      classes
        .filter((name) => !next.elements[i]?.classes.includes(name))
        .map((name) => `${tag}.${name}`),
    );

    expect([...new Set(missing)]).toEqual([]);
  });
});
