// The limits around src/storage/, checked on the source itself.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

const SRC = resolve(import.meta.dirname, '../../src');

const sources = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => ({ name, text: readFileSync(resolve(SRC, name), 'utf8') }));
const inside = sources.filter(({ name }) => name.startsWith('storage/'));
const outside = sources.filter(({ name }) => !name.startsWith('storage/'));

test('only src/storage/ uses indexedDB', () => {
  expect(inside.length).toBeGreaterThan(0);
  expect(outside.filter(({ text }) => /\bindexedDB\b/.test(text)).map(({ name }) => name)).toEqual(
    [],
  );
});

// What stores a recording and counts its encounters (E8), and the importing of an export file
// (E7b), which is not a screen; merge-plan.ts takes only types.
const WRITERS = [
  'album/count-encounters.ts',
  'backup/apply.ts',
  'backup/merge-plan.ts',
  'listening/save-recording.ts',
];

test('no screen imports the writing of the database', () => {
  expect(
    outside
      .filter(({ text }) => /storage\/(write|import)(\.ts)?['"]/.test(text))
      .map(({ name }) => name)
      .sort(),
  ).toEqual(WRITERS);
});

// So that the browser tests can load these files as they are, without the types.
test('src/storage/ imports only types from outside, and its own files with ".ts"', () => {
  for (const { name, text } of inside) {
    for (const [line, type, from] of text.matchAll(/^import (type )?[^;]*?from '([^']+)';/gm)) {
      if (!type) {
        expect(from, `${name}: ${line}`).toMatch(/^\.\/[\w-]+\.ts$/);
      }
    }
  }
});
