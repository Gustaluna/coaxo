'use client';

// First version, made by P1: the frame (P2) finishes it, with the rest of abrir() and mostrar().

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { announceScreenChange } from '@/lib/screen-change';
import { keepRouterKeys } from './navigation-rules';
import type { ScreenName, ScreenState } from './screen-names';
import { useSheet } from './sheet';

type Navigation = {
  current: ScreenState;
  /** Grows each time a screen is shown, even the same one. */
  visit: number;
  /** True when coming back from a deeper screen. */
  returned: boolean;
  open(screen: ScreenName, params?: Record<string, unknown>, replace?: boolean): void;
  /** guardarEstado(): keeps the params without showing the screen again. */
  updateParams(params: Record<string, unknown>): void;
  back(): void;
  /** For E8: the message that blocks a tab while something is running. */
  setLeaveGuard(guard: (() => string | null) | null): void;
};

const FIRST: ScreenState = { tela: 'ouvir', n: 0 };
const NavigationContext = createContext<Navigation | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState({ current: FIRST, visit: 0, returned: false });
  const current = useRef<ScreenState>(FIRST);
  const guard = useRef<(() => string | null) | null>(null);

  const { close: closeSheet } = useSheet();

  const show = useCallback((next: ScreenState) => {
    const returned = current.current.n > next.n;
    current.current = next;
    announceScreenChange();
    document.body.dataset.tela = next.tela;
    setView((previous) => ({ current: next, visit: previous.visit + 1, returned }));
  }, []);

  useEffect(() => {
    history.replaceState({ ...keepRouterKeys(history.state), ...FIRST }, '');
    const onPopState = (event: PopStateEvent) => {
      // "Back" closes the sheet and leaves the screen at once, as in app.js.
      closeSheet();
      show((event.state as ScreenState | null)?.tela ? (event.state as ScreenState) : FIRST);
    };
    addEventListener('popstate', onPopState);
    return () => removeEventListener('popstate', onPopState);
  }, [show, closeSheet]);

  const actions = useMemo(
    () => ({
      open(screen: ScreenName, params: Record<string, unknown> = {}, replace = false) {
        const { n } = current.current;
        if (screen === 'ouvir' && !replace && n) {
          history.go(-n);
          return;
        }
        const next: ScreenState = { ...params, tela: screen, n: replace ? n : n + 1 };
        history[replace ? 'replaceState' : 'pushState'](next, '');
        show(next);
      },
      updateParams(params: Record<string, unknown>) {
        const next: ScreenState = { ...current.current, ...params };
        current.current = next;
        history.replaceState(next, '');
        setView((previous) => ({ ...previous, current: next }));
      },
      back() {
        if (current.current.n) {
          history.back();
        } else {
          show(FIRST);
        }
      },
      setLeaveGuard(next: (() => string | null) | null) {
        guard.current = next;
      },
    }),
    [show],
  );

  const value = useMemo(() => ({ ...view, ...actions }), [view, actions]);
  return <NavigationContext value={value}>{children}</NavigationContext>;
}

export function useNavigation(): Navigation {
  const navigation = useContext(NavigationContext);
  if (!navigation) {
    throw new Error('useNavigation needs the NavigationProvider of AppFrame');
  }
  return navigation;
}
