// A record of "Conferir um nome". E11 reads the verdict; what the rest of the page does with it is
// already here, so the verdict is given to the page by hand.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RecordBody, type RecordBodyProps } from '@/records/RecordBody';
import { isOwn } from '@/records/record-text';
import { teachingOf } from '@/records/teaching-sound';
import type { RecordData } from '@/storage/types.ts';

const fake = vi.hoisted(() => ({ verdict: vi.fn() }));
vi.mock('@/records/verdict', () => ({ verdictOf: fake.verdict }));
vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({ open: () => undefined }) }));

const PLACE = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
const NOTE = 'O som desta conferência não fica guardado.';
const VERDICT = { texto: 'sapo', sci: 'Boana faber', motivo: '', qual: null, outra: null };

const record = (more: Partial<RecordData> = {}): RecordData => ({
  quando: 1,
  origem: 'microfone',
  duracao: 3,
  lugar: PLACE,
  achados: [],
  ...more,
});

const render = (id: number | string, more: Partial<RecordData> = {}) =>
  renderToStaticMarkup(
    createElement(RecordBody, {
      record: { ...record(more), id },
      reading: { cantos: [], fotos: [] },
      species: new Map(),
      ruler: null,
      encounters: [],
      photos: [],
      song: { canvas: { current: null }, needle: { current: null }, now: { current: null } },
      actions: {},
    } as unknown as RecordBodyProps),
  );

describe('a checked record', () => {
  it('is not of the person', () => {
    expect(isOwn(record({ conferir: null }))).toBe(true);
    expect(isOwn(record({ conferir: { bate: 'sim' } }))).toBe(false);
  });

  it.each([
    ['sim', 'Bate'],
    ['talvez', 'Pode ser'],
    ['nao', 'Não bate'],
  ])('with the verdict "%s" is titled "%s"', (bate, title) => {
    fake.verdict.mockReturnValue({ ...VERDICT, bate });
    const html = render('solta1', { conferir: {} });
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain(NOTE);
    expect(html).not.toContain('Juntar uma foto');
    expect(html).not.toContain('Apagar');
  });

  it('says nothing of the sound without a verdict', () => {
    fake.verdict.mockReturnValue(null);
    expect(render('solta1')).not.toContain(NOTE);
  });
});

describe('teachingOf', () => {
  const wav = () => new Blob([new Uint8Array(44), new Int16Array([1, -2, 3])]);

  it('hands over the samples, the rate and the place of the microphone', async () => {
    fake.verdict.mockReturnValue(null);
    expect(await teachingOf(record({ taxa: 48000 }), wav())).toEqual([
      null,
      { sound: new Int16Array([1, -2, 3]), rate: 48000, place: PLACE },
    ]);
  });

  it('gives no place for a file, and the rate of the app when the record has none', async () => {
    fake.verdict.mockReturnValue(null);
    const [, sound] = await teachingOf(record({ origem: 'arquivo' }), wav());
    expect(sound).toMatchObject({ place: null, rate: 32000 });
  });

  it.each([
    [{ bate: 'sim' }, 'Boana faber'],
    [{ bate: 'talvez', sci: null, qual: 'Boana boans' }, 'Boana boans'],
    [{ bate: 'nao' }, null],
  ])('takes the species of a check that did not fail: %o', async (more, sci) => {
    fake.verdict.mockReturnValue({ ...VERDICT, ...more });
    expect((await teachingOf(record(), wav()))[0]).toBe(sci);
  });
});
