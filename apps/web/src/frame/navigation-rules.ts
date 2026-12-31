// The decisions of abrir(), voltar(), mostrar() and the popstate listener of app.js, with no DOM.

import type { ScreenName, ScreenState } from './screen-names';

/** ABAS in app.js. "foto" is one of the ways to discover: it has no button of its own below. */
export const TABS: ScreenName[] = ['ouvir', 'foto', 'perto', 'album', 'gravacoes'];

export const FIRST: ScreenState = { tela: 'ouvir', n: 0 };

/**
 * The keys of the history state that belong to Next.js ("__NA" and the route tree). The first
 * replaceState must keep them, or every "back" reloads the whole page.
 */
export function keepRouterKeys(state: unknown): Record<string, unknown> {
  const entries = Object.entries((state ?? {}) as Record<string, unknown>);
  return Object.fromEntries(entries.filter(([key]) => key.startsWith('__')));
}

export type OpenRequest = {
  current: ScreenState;
  screen: ScreenName;
  params: Record<string, unknown>;
  replace: boolean;
  /** What the leave guard says now, if something is running. */
  blocked: string | null;
};

export type OpenDecision =
  | { kind: 'blocked'; message: string }
  | { kind: 'scrollToTop' }
  | { kind: 'home'; steps: number }
  | { kind: 'show'; state: ScreenState; replace: boolean };

/** What abrir() does with a request to open a screen. */
export function decideOpen(request: OpenRequest): OpenDecision {
  const { current, screen, params, blocked } = request;
  let { replace } = request;
  const tab = TABS.includes(screen);
  if (blocked && tab && !params.ouvindo) {
    return { kind: 'blocked', message: blocked };
  }
  // Tapping the current tab again goes back to its top.
  if (screen === current.tela && tab && !params.ouvindo && !replace && !params.para) {
    return { kind: 'scrollToTop' };
  }
  if (screen === 'ouvir' && !params.ouvindo && !replace && current.n) {
    return { kind: 'home', steps: current.n };
  }
  // From one tab to another the entry is replaced, so "back" goes to the first screen.
  if (tab && current.tela !== 'ouvir' && TABS.includes(current.tela)) {
    replace = true;
  }
  const n = replace ? current.n : current.n + 1;
  return { kind: 'show', state: { tela: screen, ...params, n }, replace };
}

/** The app's copy of the history (`pilha`), after a new screen. */
export function addToStack(
  stack: ScreenState[],
  state: ScreenState,
  replace: boolean,
): ScreenState[] {
  return [...(replace ? stack.slice(0, -1) : stack), state];
}

/**
 * The "popstate" listener: the state to show, with the scroll it had, and the new stack. `entry`
 * is what the browser kept for that history entry.
 */
export function returnToEntry(
  stack: ScreenState[],
  entry: unknown,
): { state: ScreenState; stack: ScreenState[] } {
  const kept = entry as ScreenState | null;
  const state: ScreenState = { ...(kept?.tela ? kept : FIRST) };
  state.rolagem = stack.find((old) => old.n === state.n && old.tela === state.tela)?.rolagem;
  return { state, stack: [...stack.slice(0, state.n), state] };
}

/** The tab of nav that stays lit; an inner screen keeps the one it was opened from. */
export function litTab(next: ScreenState, previous: ScreenState): ScreenName {
  if (next.tela === 'foto') {
    return 'ouvir';
  }
  if (TABS.includes(next.tela)) {
    return next.tela;
  }
  return next.aba || (previous.tela === 'foto' ? 'ouvir' : previous.aba || previous.tela);
}

/** How far a screen scrolls before the header gets dark behind its texts. */
export function headerScrollLimit(screen: string, width: number, height: number): number {
  // On a phone the species page starts with a photo, which may pass behind the header.
  return screen === 'especie' && width < 900 ? height * 0.4 : 6;
}
