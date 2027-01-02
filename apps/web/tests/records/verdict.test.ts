// The frame .veredito, and reading the verdict of a record.
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AppSpecies } from '@/lib/app-species';
import { VerdictBlock } from '@/records/VerdictBlock';
import { type Verdict, verdictOf } from '@/records/verdict';
import type { RecordData } from '@/storage/types.ts';

const species = new Map([
  ['Boana faber', { sci: 'Boana faber', pop: 'sapo-martelo' } as AppSpecies],
  ['Boana boans', { sci: 'Boana boans' } as AppSpecies],
]);
const VERDICT: Verdict = {
  texto: 'sapo',
  sci: null,
  bate: 'sim',
  motivo: 'O app também ouviu esta espécie na gravação.',
  qual: null,
  outra: null,
};
const record = (conferir: unknown) => ({ id: 'solta1', conferir }) as RecordData & { id: string };
const render = (conferir: unknown) =>
  renderToStaticMarkup(
    createElement(VerdictBlock, { record: record(conferir), species }) as ReactElement,
  ).replaceAll('<!-- -->', '');
const words = (conferir: unknown) => render(conferir).replace(/<[^>]+>/g, '');

describe('verdictOf', () => {
  it('gives what the check said, or nothing', () => {
    expect(verdictOf(record(VERDICT))).toEqual(VERDICT);
    expect(verdictOf(record(null))).toBeNull();
    expect(verdictOf(record(undefined))).toBeNull();
  });
});

describe('VerdictBlock', () => {
  it('draws nothing without a verdict', () => {
    expect(render(null)).toBe('');
  });

  it.each(['sim', 'talvez', 'nao'])('marks the frame with "%s"', (bate) => {
    expect(render({ ...VERDICT, bate })).toContain(`data-bate="${bate}"`);
  });

  it('says the name and the reason', () => {
    expect(words(VERDICT)).toBe(`O nome dito: sapo${VERDICT.motivo}`);
  });

  it('names the most alike and the strongest, by common or scientific name', () => {
    const html = render({ ...VERDICT, qual: 'Boana faber', outra: 'Boana boans' });
    expect(html).toContain(' O mais parecido foi sapo-martelo.');
    expect(html).toContain(' O que ele ouviu com mais força foi <i>Boana boans</i>.');
  });
});
