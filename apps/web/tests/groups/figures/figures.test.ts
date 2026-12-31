// Each drawing against the string that FIGURAS of the current app returns: the same elements, in the
// same order, with the same attributes, numbers, texts and labels.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FamilyTree } from '@/groups/figures/FamilyTree';
import { Fingertip } from '@/groups/figures/Fingertip';
import { FoamNest } from '@/groups/figures/FoamNest';
import { Jump } from '@/groups/figures/Jump';
import { PoisonGland } from '@/groups/figures/PoisonGland';
import { Skin } from '@/groups/figures/Skin';
import { ToeDisc } from '@/groups/figures/ToeDisc';
import type { Group } from '@/groups/group-of';
import { readLegacy } from '../../lib/legacy-source';

type Figures = Record<'dedo' | 'pulo' | 'pele', (group: Group) => string> &
  Record<'disco' | 'glandula' | 'espuma' | 'arvore', () => string>;

/** FIGURAS exactly as figuras.js builds it. */
const legacy = new Function(
  `${readLegacy('figuras.js').replace('export const FIGURAS', 'const FIGURAS')}; return FIGURAS;`,
)() as Figures;

const GROUPS: Group[] = ['sapo', 'ra', 'perereca'];

// A helper, so that the list below does not read as a list of React children in need of keys.
const draw = (Drawing: () => ReactElement) => createElement(Drawing);

const DRAWINGS: [name: string, legacySvg: string, element: ReactElement][] = [
  ...GROUPS.flatMap((group): [string, string, ReactElement][] => [
    [`dedo ${group}`, legacy.dedo(group), createElement(Fingertip, { group })],
    [`pulo ${group}`, legacy.pulo(group), createElement(Jump, { group })],
    [`pele ${group}`, legacy.pele(group), createElement(Skin, { group })],
  ]),
  ['disco', legacy.disco(), draw(ToeDisc)],
  ['glandula', legacy.glandula(), draw(PoisonGland)],
  ['espuma', legacy.espuma(), draw(FoamNest)],
  ['arvore', legacy.arvore(), draw(FamilyTree)],
];

/** Each class of the CSS Module and the class of estilo.css that it replaces. */
const LEGACY_CLASS: Record<string, string> = {
  drawing: 'desenho',
  toad: 'g-sapo',
  frog: 'g-ra',
  treeFrog: 'g-perereca',
  color: 'cor',
  line: 'traco',
  faint: 'fraco',
  hop: 'salto',
  eyeDot: 'olhinho',
  leaf: 'folha',
  bump: 'calombo',
  shine: 'brilho',
  water: 'agua',
  spot: 'mancha',
  lens: 'lente',
  lensRing: 'aro-lente',
  connector: 'liga',
  lensTarget: 'mira-lente',
  miniHex: 'mini-hex',
  mucus: 'muco',
  cell: 'celula',
  peg: 'pino',
  dimple: 'covinha',
  scaleLine: 'regua-traco',
  measure: 'medida',
  glandBody: 'corpo-g',
  glandSkin: 'pele-g',
  alveolus: 'alveolo',
  venom: 'veneno',
  outlet: 'saida',
  plug: 'tampa-g',
  jet: 'jato',
  tooth: 'dente',
  guide: 'guia',
  pond: 'agua-lagoa',
  waterLine: 'linha-agua',
  bubble: 'bolha',
  jelly: 'gelatina',
  egg: 'ovo-g',
  tadpole: 'girino',
  tail: 'cauda',
  branch: 'ramo',
  rest: 'resto',
  band: 'faixa',
  impact: 'impacto',
  node: 'no',
  tip: 'ponta',
  fossil: 'fossil',
  bone: 'osso',
  era: 'era',
  light: 'claro',
  sci: 'cient',
  people: 'povo',
};

// In estilo.css a branch with a group is found by `[class*=g-]`; here it needs a class of its own.
const GROUPED = 'grouped';

const styleSheet = readFileSync(
  resolve(import.meta.dirname, '../../../src/groups/figures/figures.module.css'),
  'utf8',
);

/** The name written in the CSS Module, out of the `_name_hash` that Vitest generates. */
const moduleName = (className: string) => /^_(\w+)_[0-9a-f]+$/.exec(className)?.[1];

function translateClasses(value: string): string {
  const names = value.split(/\s+/).filter(Boolean);
  const translated = names.flatMap((className) => {
    const name = moduleName(className);
    if (!name) {
      return [className];
    }
    expect(styleSheet, `.${name} has no rule`).toMatch(new RegExp(`\\.${name}[\\s,:{.]`));
    if (name === GROUPED) {
      return [];
    }
    const old = LEGACY_CLASS[name];
    expect(old, `.${name} has no class in estilo.css`).toBeDefined();
    return [old as string];
  });
  return [...new Set(translated)].sort().join(' ');
}

/** Tags and texts of a drawing, one per item, with sorted attributes and no layout whitespace. */
function tokens(svg: string): string[] {
  return (svg.match(/<[^>]+>|[^<]+/g) ?? []).flatMap((piece) => {
    if (!piece.startsWith('<')) {
      return piece.trim() ? [piece] : [];
    }
    if (piece.startsWith('</')) {
      return [piece];
    }
    const tag = /^<([\w-]+)/.exec(piece)?.[1] as string;
    const attributes = [...piece.matchAll(/([\w:-]+)="([^"]*)"/g)]
      .map(([, name, value]) => {
        const text = name === 'class' ? translateClasses(value as string) : value;
        return name === 'class' && !text ? '' : ` ${name}="${text}"`;
      })
      .sort()
      .join('');
    const open = `<${tag}${attributes}>`;
    return piece.endsWith('/>') ? [open, `</${tag}>`] : [open];
  });
}

describe('the drawings of the groups page', () => {
  it('are the 13 of the current app', () => {
    expect(DRAWINGS).toHaveLength(13);
  });

  it.each(DRAWINGS)('%s is drawn as in figuras.js', (_name, legacySvg, element) => {
    expect(tokens(renderToStaticMarkup(element))).toEqual(tokens(legacySvg));
  });

  it('marks every branch that has a group, as [class*=g-] would find it', () => {
    const html = renderToStaticMarkup(createElement(FamilyTree));
    const branches = [...html.matchAll(/class="([^"]*_branch_[^"]*)"/g)].map(([, names]) =>
      (names as string).split(' '),
    );
    expect(branches.length).toBeGreaterThan(20);
    for (const names of branches) {
      const hasGroup = names.some((name) => name.startsWith('g-'));
      expect(names.some((name) => moduleName(name) === GROUPED)).toBe(hasGroup);
    }
  });
});
