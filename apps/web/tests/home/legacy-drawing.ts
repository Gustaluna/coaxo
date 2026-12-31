// Makes a drawing of the new app comparable with the text that the current app writes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const HOME = resolve(import.meta.dirname, '../../src/home');

const tokens = new Map(
  ['home.tokens.css', 'eyes.tokens.css'].flatMap((file) =>
    [...readFileSync(resolve(HOME, file), 'utf8').matchAll(/(--[\w-]+): ([^;]+);/g)].map(
      (match) => [match[1] ?? '', match[2] ?? ''] as const,
    ),
  ),
);

/** Puts back the colors that mata.js and olhos.js write by value. */
const withValues = (markup: string) =>
  markup.replace(/var\((--[\w-]+)\)/g, (whole, name: string) => tokens.get(name) ?? whole);

// The class names of the current app; those of the CSS Modules are left out.
const MARKS = new Set(
  (
    'longe esq dir atras frente chao fundo-da-mata frente-da-mata outro olhos acesos bicho ' +
    'papo olho pupila tampa'
  ).split(' '),
);

// The variables that stand for the style attribute of the peeking eyes.
const VARIABLES: Record<string, string> = { '--x': 'left', '--y': 'top', '--w': 'width' };

const style = (value: string) =>
  value
    .split(';')
    .filter(Boolean)
    .map((part) => {
      const [name = '', ...rest] = part.split(':');
      return `${VARIABLES[name] ?? name}:${rest.join(':')}`;
    })
    .join(';');

/** One line per tag, in order, with its attributes sorted. */
export function tags(markup: string): string[] {
  const found: string[] = [];
  for (const [, closing, name, attributes = '', selfClosing] of withValues(markup).matchAll(
    /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g,
  )) {
    if (closing) {
      found.push(`/${name}`);
      continue;
    }
    const list = [...attributes.matchAll(/([\w:-]+)="([^"]*)"/g)].map(
      ([, key = '', value = '']) => {
        if (key === 'class') {
          return `class=${value
            .split(' ')
            .filter((c) => MARKS.has(c))
            .join(' ')}`;
        }
        return `${key}=${key === 'style' ? style(value) : value}`;
      },
    );
    found.push(
      `${name} ${list
        .filter((item) => item !== 'class=')
        .sort()
        .join(' ')}`.trim(),
    );
    if (selfClosing) {
      found.push(`/${name}`);
    }
  }
  return found;
}
