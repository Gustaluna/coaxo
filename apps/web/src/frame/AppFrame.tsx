'use client';

// The body of index.html: header, screens, tabs, sheet and messages.

import { useEffect, useRef, useState } from 'react';
import { ListeningBridge } from '@/listening/ListeningBridge';
import styles from './frame.module.css';
import { HeaderActions } from './HeaderActions';
import { NAV_ITEMS } from './nav-items';
import { NavigationProvider, useLitTab, useNavigation } from './navigation';
import { headerScrollLimit } from './navigation-rules';
import './red-light.css';
import type { ScreenName } from './screen-names';
import { SCREENS } from './screens';
import { SheetDialog, SheetProvider } from './sheet';
import { ToastProvider } from './toast';

const SCREEN_ORDER = Object.keys(SCREENS) as ScreenName[];

/** Where the last button was tapped: the species photo lights up from there. */
function useTapPosition() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // clientX is 0 when a button is pressed with the keyboard.
      if ((event.target as Element).closest('button') && event.clientX) {
        const { style } = document.documentElement;
        style.setProperty('--tx', `${event.clientX}px`);
        style.setProperty('--ty', `${Math.min(event.clientY, innerHeight * 0.5)}px`);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}

/** data-rolou on the body: there is text passing behind the header, so it gets dark. */
function useScrolledMark() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = main.current;
    if (!element) {
      return;
    }
    // Scroll does not bubble: the capture phase hears every screen.
    const onScroll = (event: Event) => {
      const screen = event.target as HTMLElement;
      if (screen.parentElement === element) {
        const limit = headerScrollLimit(document.body.dataset.tela ?? '', innerWidth, innerHeight);
        document.body.toggleAttribute('data-rolou', screen.scrollTop > limit);
      }
    };
    element.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => element.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
  return main;
}

function Frame() {
  const { current, open } = useNavigation();
  const lit = useLitTab();
  // A screen stays mounted after it was opened, as the sections of index.html do.
  const [opened, setOpened] = useState<ScreenName[]>([current.tela]);
  if (!opened.includes(current.tela)) {
    setOpened([...opened, current.tela]);
  }
  useTapPosition();
  const main = useScrolledMark();
  return (
    <>
      <header className={`${styles.header} topo`}>
        <span className={`${styles.brand} marca`}>Coaxo</span>
        <HeaderActions />
      </header>
      <main ref={main} className={styles.main}>
        {SCREEN_ORDER.filter((name) => opened.includes(name)).map((name) => {
          const Content = SCREENS[name];
          return <Content key={name} />;
        })}
      </main>
      <nav className={styles.nav} aria-label="Partes do app">
        {NAV_ITEMS.map(({ screen, label, icon }) => (
          <button
            key={screen}
            type="button"
            data-tela={screen}
            aria-current={lit === screen ? 'page' : undefined}
            onClick={() => open(screen)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {icon}
            </svg>
            {label}
          </button>
        ))}
      </nav>
      {/* The "Luz vermelha" filter, used by red-light.css. */}
      <svg width="0" height="0" className={styles.filter} aria-hidden="true">
        <filter id="so-vermelho" colorInterpolationFilters="sRGB">
          <feColorMatrix values=".3 .5 .1 0 0  .02 .035 0 0 0  0 0 0 0 0  0 0 0 1 0" />
        </filter>
      </svg>
    </>
  );
}

/** Header, screens, tabs, sheet and messages. It lives in page.tsx, not in the layout. */
export function AppFrame() {
  return (
    <ToastProvider>
      <SheetProvider>
        <NavigationProvider>
          <Frame />
          <ListeningBridge />
          <SheetDialog />
        </NavigationProvider>
      </SheetProvider>
    </ToastProvider>
  );
}
