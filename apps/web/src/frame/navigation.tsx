'use client';

// abrir(), voltar(), mostrar() and the popstate listener of app.js.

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
import { prefersReducedMotion } from '@/lib/reduced-motion';
import { announceScreenChange } from '@/lib/screen-change';
import {
  addToStack,
  decideOpen,
  FIRST,
  keepRouterKeys,
  litTab,
  returnToEntry,
  TABS,
} from './navigation-rules';
import type { ScreenName, ScreenState } from './screen-names';
import { useSheet } from './sheet';
import { useToast } from './toast';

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

type View = { current: ScreenState; lit: ScreenName; visit: number; returned: boolean };

const NavigationContext = createContext<(Navigation & { lit: ScreenName }) | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>({
    current: FIRST,
    lit: 'ouvir',
    visit: 0,
    returned: false,
  });
  const current = useRef<ScreenState>(FIRST);
  const stack = useRef<ScreenState[]>([FIRST]);
  const guard = useRef<(() => string | null) | null>(null);
  // Some embedded browsers forbid the history: the app's own stack takes its place.
  const noHistory = useRef(false);

  const { close: closeSheet } = useSheet();
  const toast = useToast();

  // The order of mostrar().
  const show = useCallback((next: ScreenState) => {
    const previous = current.current;
    document.body.dataset.tela = next.tela;
    document.body.removeAttribute('data-rolou');
    const leaving = document.getElementById(`tela-${previous.tela}`);
    if (leaving) {
      // Written into the object the stack holds, to be found when coming back to it.
      previous.rolagem = leaving.scrollTop;
    }
    current.current = next;
    announceScreenChange(next);
    const lit = litTab(next, previous);
    next.aba = TABS.includes(next.tela) ? undefined : lit;
    const returned = previous.n > next.n;
    setView((old) => ({ current: next, lit, visit: old.visit + 1, returned }));
  }, []);

  useEffect(() => {
    try {
      history.replaceState({ ...keepRouterKeys(history.state), ...current.current }, '');
    } catch {
      // Forbidden in this browser: see noHistory.
      noHistory.current = true;
    }
    const onPopState = (event: PopStateEvent) => {
      const entry = returnToEntry(stack.current, event.state);
      stack.current = entry.stack;
      // "Back" closes the sheet and leaves the screen at once.
      closeSheet();
      show(entry.state);
    };
    addEventListener('popstate', onPopState);
    return () => removeEventListener('popstate', onPopState);
  }, [show, closeSheet]);

  const actions = useMemo(
    () => ({
      open(screen: ScreenName, params: Record<string, unknown> = {}, replace = false) {
        const decision = decideOpen({
          current: current.current,
          screen,
          params,
          replace,
          blocked: guard.current?.() ?? null,
        });
        if (decision.kind === 'blocked') {
          toast(decision.message);
        } else if (decision.kind === 'scrollToTop') {
          document
            .getElementById(`tela-${screen}`)
            ?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        } else if (decision.kind === 'home') {
          if (noHistory.current) {
            const first = stack.current[0] ?? FIRST;
            stack.current = [first];
            show(first);
          } else {
            history.go(-decision.steps);
          }
        } else {
          stack.current = addToStack(stack.current, decision.state, decision.replace);
          try {
            history[decision.replace ? 'replaceState' : 'pushState'](decision.state, '');
          } catch {
            // Forbidden in this browser: see noHistory.
            noHistory.current = true;
          }
          show(decision.state);
        }
      },
      updateParams(params: Record<string, unknown>) {
        const next: ScreenState = { ...current.current, ...params };
        current.current = next;
        stack.current = addToStack(stack.current, next, true);
        try {
          history.replaceState({ ...next, rolagem: undefined }, '');
        } catch {
          // Without history the params still live in the stack.
        }
        setView((old) => ({ ...old, current: next }));
      },
      back() {
        if (!current.current.n) {
          show({ ...FIRST });
        } else if (noHistory.current) {
          stack.current = stack.current.slice(0, -1);
          show(stack.current.at(-1) ?? { ...FIRST });
        } else {
          history.back();
        }
      },
      setLeaveGuard(next: (() => string | null) | null) {
        guard.current = next;
      },
    }),
    [show, toast],
  );

  const value = useMemo(() => ({ ...view, ...actions }), [view, actions]);
  return <NavigationContext value={value}>{children}</NavigationContext>;
}

function useNavigationState() {
  const navigation = useContext(NavigationContext);
  if (!navigation) {
    throw new Error('useNavigation needs the NavigationProvider of AppFrame');
  }
  return navigation;
}

export function useNavigation(): Navigation {
  return useNavigationState();
}

/** The tab of nav to mark with aria-current. Only the frame needs it. */
export function useLitTab(): ScreenName {
  return useNavigationState().lit;
}
