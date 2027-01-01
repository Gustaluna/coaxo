'use client';

// paginaDe() of app.js.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import type { Place } from '@/lib/place';
import { readPreferences } from '@/preferences/preferences';
import { readRegion } from '@/region/region';
import type { Situation } from '@/region/situations';
import controls from '@/styles/controls.module.css';
import { type Dossier, loadDossier } from './dossier';
import { SpeciesPage } from './page/SpeciesPage';
import styles from './page/species-page.module.css';
import { loadPageExtras, type PageExtras, PageExtrasContext } from './page-extras';

const FAILED = 'Não consegui abrir os dados desta espécie. Confira a internet e tente de novo.';

type Visit = {
  visit: number;
  sci: string;
  scroll: number;
  place: Place | null;
  situation: Situation | null;
};
type Result = { visit: number; data: { dossier: Dossier; extras: PageExtras } | null };

export function SpeciesScreen() {
  const { current, visit, back } = useNavigation();
  // The visit the page is for: showing another screen must not rebuild it, hidden.
  const [built, setBuilt] = useState<Visit | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const top = useRef<HTMLSpanElement>(null);

  if (current.tela === 'especie' && built?.visit !== visit) {
    const sci = current.sci as string;
    // The place and the situation of when the page opened, as paginaDe() reads them: a change with
    // the page open, or a count that ends later, only shows on the next visit.
    setBuilt({
      visit,
      sci,
      scroll: current.rolagem ?? 0,
      place: readPreferences().lugar,
      situation: readRegion()?.situations.get(sci) ?? null,
    });
  }
  // An answer to an older visit never shows on the new one.
  const ready = result && result.visit === built?.visit ? result : null;

  useEffect(() => {
    if (!built) {
      return;
    }
    let alive = true;
    const finish = (data: Result['data']) => {
      if (alive) {
        setResult({ visit: built.visit, data });
      }
    };
    Promise.all([loadDossier(built.sci), loadPageExtras(built.sci)]).then(
      ([dossier, extras]) => finish({ dossier, extras }),
      (error: unknown) => {
        console.error(error);
        finish(null);
      },
    );
    return () => {
      alive = false;
    };
  }, [built]);

  // Each visit starts at the top; coming back, it returns to where it was once the page is there.
  useLayoutEffect(() => {
    const section = top.current?.closest('section');
    if (built && section) {
      section.scrollTop = 0;
    }
  }, [built]);
  useLayoutEffect(() => {
    const section = top.current?.closest('section');
    if (ready?.data && built?.scroll && section) {
      section.scrollTop = built.scroll;
    }
  }, [ready, built]);

  return (
    <Screen name="especie" className={styles.screen}>
      {/* Only to find the <section> that scrolls; hidden, so it takes no room. */}
      <span ref={top} hidden />
      {built && ready?.data ? (
        <PageExtrasContext key={ready.visit} value={ready.data.extras}>
          <SpeciesPage
            dossier={ready.data.dossier}
            situation={built.situation}
            place={built.place}
          />
        </PageExtrasContext>
      ) : (
        <>
          <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
            ‹ Voltar
          </button>
          {ready && <p>{FAILED}</p>}
        </>
      )}
    </Screen>
  );
}
