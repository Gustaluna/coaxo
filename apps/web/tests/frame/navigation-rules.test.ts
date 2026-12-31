import { describe, expect, it } from 'vitest';
import {
  addToStack,
  decideOpen,
  FIRST,
  headerScrollLimit,
  keepRouterKeys,
  litTab,
  type OpenRequest,
  returnToEntry,
} from '@/frame/navigation-rules';
import type { ScreenName, ScreenState } from '@/frame/screen-names';

const at = (tela: ScreenName, n: number, more: Partial<ScreenState> = {}): ScreenState => ({
  tela,
  n,
  ...more,
});

const request = (
  current: ScreenState,
  screen: ScreenName,
  more: Partial<OpenRequest> = {},
): OpenRequest => ({ current, screen, params: {}, replace: false, blocked: null, ...more });

describe('decideOpen (abrir)', () => {
  it('goes back to the top when the current tab is tapped again', () => {
    for (const tab of ['ouvir', 'foto', 'perto', 'album', 'gravacoes'] as const) {
      expect(decideOpen(request(at(tab, 1), tab))).toEqual({ kind: 'scrollToTop' });
    }
  });

  it('shows the photo screen again when it is asked for a species', () => {
    const decision = decideOpen(request(at('foto', 1), 'foto', { params: { para: 'x' } }));
    expect(decision).toMatchObject({ kind: 'show', replace: true });
  });

  it('goes to the first screen from any depth by walking the history back', () => {
    for (const n of [1, 3, 7]) {
      expect(decideOpen(request(at('especie', n), 'ouvir'))).toEqual({ kind: 'home', steps: n });
    }
  });

  it('replaces the entry from one tab to another, instead of adding', () => {
    expect(decideOpen(request(at('perto', 1), 'album'))).toEqual({
      kind: 'show',
      state: { tela: 'album', n: 1 },
      replace: true,
    });
  });

  it('adds an entry from the first screen to a tab, and into inner screens', () => {
    expect(decideOpen(request(FIRST, 'perto'))).toMatchObject({ replace: false, state: { n: 1 } });
    const inner = decideOpen(
      request(at('perto', 1), 'especie', { params: { sci: 'Boana boans' } }),
    );
    expect(inner).toEqual({
      kind: 'show',
      state: { tela: 'especie', sci: 'Boana boans', n: 2 },
      replace: false,
    });
  });

  it('keeps the person in place, with the warning, while something is running', () => {
    const blocked = 'Pare a escuta antes de sair desta tela.';
    expect(decideOpen(request(FIRST, 'album', { blocked }))).toEqual({
      kind: 'blocked',
      message: blocked,
    });
    // Inner screens and the listening itself are not blocked.
    expect(decideOpen(request(FIRST, 'especie', { blocked }))).toMatchObject({ kind: 'show' });
    expect(
      decideOpen(request(FIRST, 'gravacoes', { blocked, params: { ouvindo: true } })),
    ).toMatchObject({ kind: 'show' });
  });
});

describe('litTab (mostrar)', () => {
  it('lights the tab itself, and "Descobrir" for the photo', () => {
    expect(litTab(at('album', 1), FIRST)).toBe('album');
    expect(litTab(at('foto', 1), at('perto', 1))).toBe('ouvir');
    expect(litTab(at('gravacao', 2), at('foto', 1))).toBe('ouvir');
  });

  it('keeps the tab an inner screen was opened from', () => {
    expect(litTab(at('especie', 2), at('perto', 1))).toBe('perto');
    expect(litTab(at('especie', 3), at('figurinha', 2, { aba: 'album' }))).toBe('album');
    expect(litTab(at('grupos', 1), FIRST)).toBe('ouvir');
    expect(litTab(at('especie', 2, { aba: 'gravacoes' }), at('perto', 1))).toBe('gravacoes');
  });
});

describe('the stack of the app', () => {
  it('adds or replaces the last entry', () => {
    const stack = addToStack([FIRST], at('perto', 1), false);
    expect(addToStack(stack, at('album', 1), true)).toEqual([FIRST, at('album', 1)]);
  });

  it('gives back the scroll a screen had, and drops what was ahead', () => {
    const stack = [FIRST, at('perto', 1, { rolagem: 340 }), at('especie', 2)];
    const back = returnToEntry(stack, { tela: 'perto', n: 1 });
    expect(back.state).toEqual({ tela: 'perto', n: 1, rolagem: 340 });
    expect(back.stack).toEqual([FIRST, back.state]);
  });

  it('opens the first screen for an entry that is not of the app', () => {
    for (const entry of [null, {}, { __NA: true }]) {
      expect(returnToEntry([FIRST], entry).state).toMatchObject({ tela: 'ouvir', n: 0 });
    }
    expect(FIRST).toEqual({ tela: 'ouvir', n: 0 });
  });
});

it('keeps only the keys of Next.js in the first history state', () => {
  expect(keepRouterKeys({ __NA: true, __tree: [1], tela: 'grupos' })).toEqual({
    __NA: true,
    __tree: [1],
  });
  expect(keepRouterKeys(null)).toEqual({});
});

it('darkens the header after 6 px, or past the photo of a species on a phone', () => {
  expect(headerScrollLimit('grupos', 390, 800)).toBe(6);
  expect(headerScrollLimit('especie', 390, 800)).toBe(320);
  expect(headerScrollLimit('especie', 900, 800)).toBe(6);
});
