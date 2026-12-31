'use client';

// First version, made by P1: the frame (P2) finishes it.

import { Suspense, useState } from 'react';
import styles from './frame.module.css';
import { HeaderActions } from './HeaderActions';
import { NAV_ITEMS } from './nav-items';
import { NavigationProvider, useNavigation } from './navigation';
import type { ScreenName } from './screen-names';
import { SCREENS } from './screens';
import { SheetDialog, SheetProvider } from './sheet';
import { ToastProvider } from './toast';

function Frame() {
  const { current, open } = useNavigation();
  // A screen stays mounted after it was opened, as the sections of index.html do.
  const [opened, setOpened] = useState<ScreenName[]>([current.tela]);
  if (!opened.includes(current.tela)) {
    setOpened([...opened, current.tela]);
  }
  return (
    <>
      <header className={`${styles.header} topo`}>
        <span className={`${styles.brand} marca`}>Coaxo</span>
        <HeaderActions />
      </header>
      <main className={styles.main}>
        {opened.map((name) => {
          const Content = SCREENS[name];
          return (
            <Suspense key={name} fallback={null}>
              <Content />
            </Suspense>
          );
        })}
      </main>
      <nav className={styles.nav} aria-label="Partes do app">
        {NAV_ITEMS.map(({ screen, label, icon }) => (
          <button
            key={screen}
            type="button"
            data-tela={screen}
            aria-current={current.tela === screen ? 'page' : undefined}
            onClick={() => open(screen)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {icon}
            </svg>
            {label}
          </button>
        ))}
      </nav>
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
          <SheetDialog />
        </NavigationProvider>
      </SheetProvider>
    </ToastProvider>
  );
}
