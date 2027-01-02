// The sheets of "Conferir um nome": their texts, and what each button starts.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSpecies } from '@/lib/app-species';
import { NameList } from '@/name-check/NameSearchSheet';
import { openNameCheck } from '@/name-check/open-name-check';
import { checkFile, checkListening, SaidSheet, saidOf } from '@/name-check/SaidSheet';
import { readLegacy } from '../lib/legacy-source';

const fake = vi.hoisted(() => ({
  openSheet: vi.fn(),
  closeSheet: vi.fn(),
  startListening: vi.fn(),
  pickSoundFile: vi.fn(),
  analyzeFile: vi.fn(),
  finishCheck: vi.fn(),
  loadAppSpecies: vi.fn(),
}));
vi.mock('@/listening/bridge', () => ({
  openSheet: fake.openSheet,
  closeSheet: fake.closeSheet,
}));
vi.mock('@/listening/session', () => ({ startListening: fake.startListening }));
vi.mock('@/listening/pick-sound-file', () => ({ pickSoundFile: fake.pickSoundFile }));
vi.mock('@/listening/sound-file', () => ({ analyzeFile: fake.analyzeFile }));
vi.mock('@/name-check/finish-check', () => ({ finishCheck: fake.finishCheck }));
vi.mock('@/lib/app-species', async (original) => ({
  ...(await original<object>()),
  loadAppSpecies: fake.loadAppSpecies,
}));
vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({ open: () => undefined }) }));

const SPECIES = [
  { sci: 'Boana faber', pop: 'sapo-martelo', grupo: 'Perereca', am: 100 },
  { sci: 'Boana boans', grupo: 'Perereca', am: 3 },
] as AppSpecies[];
const readSource = (name: string) => {
  const folder = resolve(import.meta.dirname, '../../src/name-check');
  const file = name === 'open-name-check' ? `${name}.ts` : `${name}.tsx`;
  return readFileSync(resolve(folder, file), 'utf8');
};
const html = (node: ReactNode) => renderToStaticMarkup(node as ReactElement);
const text = (markup: string) => markup.replace(/<[^>]+>/g, '');

beforeEach(() => {
  vi.resetAllMocks();
  fake.loadAppSpecies.mockResolvedValue(SPECIES);
  fake.finishCheck.mockReturnValue('finish');
  fake.startListening.mockResolvedValue(undefined);
  fake.analyzeFile.mockResolvedValue(undefined);
});

const list = (found: Parameters<typeof NameList>[0]['found'], typed = 'sapo') =>
  html(createElement(NameList, { found, typed, species: SPECIES, choose: () => undefined }));

describe('the list of names', () => {
  it('is empty, with no warning, under 3 letters', () => {
    expect(text(list({ key: 'sa', list: [], sameName: [] }))).toBe('');
  });

  it('says that the app does not know the name', () => {
    expect(list({ key: 'xyz', list: [], sameName: [] })).toContain(
      'O app não conhece esse nome. Tente o nome científico.',
    );
  });

  it('has a line to choose each species, which does not open its page', () => {
    const markup = list({ key: 'boana', list: [1, 0], sameName: [] });
    expect(markup).not.toContain('data-sci');
    expect(markup).toContain('data-dito="1" data-era="Boana boans"');
    expect(markup).toContain('em teste');
    expect(markup).not.toContain('Qualquer');
  });

  it('opens with "Qualquer" when several species have the name', () => {
    const markup = list({ key: 'sapo', list: [0, 1], sameName: [0, 1] }, 'Sapo');
    expect(markup).toContain('data-dito="0,1" data-texto="Sapo"');
    expect(text(markup)).toMatch(/^Qualquer “Sapo”2 espécies têm esse nome/);
  });

  it('shows no more than 20 species, and counts all with the name', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ sci: `A ${i}`, am: 1 }) as AppSpecies);
    const all = many.map((_, i) => i);
    const markup = html(
      createElement(NameList, {
        found: { key: 'aaa', list: all, sameName: all },
        typed: 'aaa',
        species: many,
        choose: () => undefined,
      }),
    );
    expect(markup.match(/<li/g)).toHaveLength(21);
    expect(markup).toContain('30 espécies têm esse nome');
  });
});

describe('"Conferir …"', () => {
  it('keeps the common name of one species, or the scientific one', () => {
    expect(saidOf([0], 'x', SPECIES)).toEqual({ ids: [0], text: 'sapo-martelo' });
    expect(saidOf([1], 'x', SPECIES)).toEqual({ ids: [1], text: 'Boana boans' });
    expect(saidOf([0, 1], 'Sapo', SPECIES)).toEqual({ ids: [0, 1], text: 'Sapo' });
  });

  it.each([
    [[0], 'Conferir sapo-martelo'],
    [[1], 'Conferir <i>Boana boans</i>'],
    [[0, 1], 'Conferir qualquer “Sapo”'],
  ])('is titled after what was said (%j)', (ids, title) => {
    const markup = html(
      createElement(SaidSheet, { said: saidOf(ids, 'Sapo', SPECIES), species: SPECIES }),
    );
    expect(markup.replaceAll('<!-- -->', '')).toContain(`<h2>${title}</h2>`);
    expect(markup).toContain('Ouvir agora');
    expect(markup).toContain('Abrir um arquivo de som');
  });

  it('listens with no place and no photo, after closing the sheet', () => {
    checkListening({ ids: [0], text: 'a' });

    expect(fake.closeSheet).toHaveBeenCalled();
    expect(fake.startListening).toHaveBeenCalledExactlyOnceWith({
      withPlace: false,
      withPhoto: false,
      finish: 'finish',
    });
  });

  it('asks for a file and keeps the sheet; the file is heard with no place', () => {
    const file = new File(['x'], 'brejo.wav');
    checkFile({ ids: [0], text: 'a' });

    expect(fake.closeSheet).not.toHaveBeenCalled();
    expect(fake.analyzeFile).not.toHaveBeenCalled();
    fake.pickSoundFile.mock.calls[0]?.[0](file);
    expect(fake.analyzeFile).toHaveBeenCalledExactlyOnceWith(file, {
      withPlace: false,
      finish: 'finish',
    });
  });
});

describe('openNameCheck', () => {
  const shown = () => html(fake.openSheet.mock.calls[0]?.[0] as ReactNode);

  it('opens the search', () => {
    openNameCheck();
    const markup = shown();
    expect(markup).toContain('id="busca-nome"');
    expect(markup).toContain('Nome que aparece no título');
  });

  it('goes straight to a species the app knows by song', async () => {
    openNameCheck('Boana faber');
    await vi.waitFor(() => expect(fake.openSheet).toHaveBeenCalled());
    expect(shown()).toContain('Ouvir agora');
  });

  it('says it cannot check a species it does not know', async () => {
    openNameCheck('Boana nova');
    await vi.waitFor(() => expect(fake.openSheet).toHaveBeenCalled());
    const markup = shown().replaceAll('<!-- -->', '');
    expect(markup).toContain('<h2>Ainda não dá</h2>');
    expect(markup).toContain('O app ainda não conhece o canto de <i>Boana nova</i>,');
    expect(markup).toContain('data-fechar');
  });
});

it('writes the texts of app.js', () => {
  const app = readLegacy('app.js');
  for (const words of [
    'Um vídeo diz “sapo cururu cantando”. Será? Diga o nome, toque o som perto do microfone ou abra o arquivo, e o app conta se bate com o que ele ouve.',
    'Toque o vídeo em outro aparelho, com volume alto, bem perto deste celular. Uns 20 segundos de canto já bastam.',
    'então não tem como conferir. Compare de ouvido com os cantos de referência, na página da espécie.',
  ]) {
    expect(app).toContain(words);
    const source = ['NameSearchSheet', 'SaidSheet', 'open-name-check']
      .map((name) => readSource(name))
      .join('');
    expect(source.replace(/\s+/g, ' ')).toContain(words);
  }
});
