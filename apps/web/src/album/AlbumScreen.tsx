'use client';

// abrir() of album.js: when the album is made again, and what lives with the screen (the families
// that come one at a time, their sticky names and the blinking eyes).

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import { loadData } from '@/lib/app-data';
import { prefersReducedMotion } from '@/lib/reduced-motion';
import { usePlaceSheet } from '@/place/use-place-sheet';
import { readPreferences, savePreference } from '@/preferences/preferences';
import { onRegionChange } from '@/region/region';
import controls from '@/styles/controls.module.css';
import { type AlbumActions, AlbumPage } from './AlbumPage';
import styles from './album.module.css';
import { type AlbumModel, albumModel, type Show } from './collection';
import { readCovers } from './covers';
import { loadSources } from './load-sources';

const BLINK_EVERY_MS = 750;
const BLINK_MS = 320;

type Page = { serial: number; model: AlbumModel };

async function makeModel(show: Show): Promise<AlbumModel> {
  const [sources, sheets] = await Promise.all([
    loadSources(),
    loadData<{ familias: Record<string, string[]> }>('fichas'),
  ]);
  const { escopo, lugar } = readPreferences();
  return albumModel(sources, {
    scope: escopo,
    show,
    place: lugar,
    covers: readCovers(),
    familyTexts: sheets.familias,
  });
}

/** Of a new page: how many families are on it, one more at each turn of the browser. */
function Families({ page, actions }: { page: Page; actions: AlbumActions }) {
  const { current } = useNavigation();
  const total = page.model.families.length;
  const [shown, setShown] = useState(Math.min(1, total));
  const onScreen = current.tela === 'album';
  useEffect(() => {
    if (onScreen && shown < total) {
      const timer = setTimeout(() => setShown(shown + 1), 0);
      return () => clearTimeout(timer);
    }
  }, [onScreen, shown, total]);
  return <AlbumPage model={page.model} shown={shown} actions={actions} />;
}

function SheetOfFamilies({ names, onPick }: { names: string[][]; onPick(family: string): void }) {
  return (
    <>
      <h2>Ir para uma família</h2>
      <ul className={`${controls.list} lista`}>
        {names.map(([name = '', amount]) => (
          <li key={name}>
            <button
              type="button"
              className={`${controls.card} ${styles.familyLine} cartao familia-linha`}
              data-ir-familia={name}
              onClick={() => onPick(name)}
            >
              <span className={`${controls.name} nome`}>{name}</span>
              <span className={`${styles.amount} tanto`}>{amount}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AlbumScreen() {
  const { current, visit, returned, open } = useNavigation();
  const sheet = useSheet();
  const toast = useToast();
  const openPlace = usePlaceSheet();
  const [page, setPage] = useState<Page | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const show = useRef<Show>('todas');
  // Grows at each making: only the last one counts.
  const latest = useRef(0);
  const built = useRef('');
  const observer = useRef<IntersectionObserver | null>(null);
  const shownScreen = useRef(current.tela);
  shownScreen.current = current.tela;

  const section = useCallback(() => anchor.current?.closest('section') ?? null, []);

  const build = useCallback(async () => {
    latest.current += 1;
    const ticket = latest.current;
    const model = await makeModel(show.current);
    if (ticket !== latest.current) {
      return;
    }
    // Nothing changed since the last time: the page stays, at the same point of the scroll.
    if (model.key === built.current && section()?.querySelector('.folha-album')) {
      return;
    }
    built.current = model.key;
    observer.current?.disconnect();
    observer.current = null;
    setPage({ serial: ticket, model });
  }, [section]);

  const rebuild = useCallback(() => {
    build().catch((error: unknown) => console.error(error));
  }, [build]);

  // A count that is done makes the album again if it is on screen.
  useLayoutEffect(
    () =>
      onRegionChange(() => {
        if (shownScreen.current === 'album') {
          rebuild();
        }
      }),
    [rebuild],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each visit
  useEffect(() => {
    if (current.tela !== 'album') {
      return;
    }
    const scroll = returned ? current.rolagem : 0;
    build().then(
      () => {
        // Back from a sticker or a species: to where the person was.
        if (scroll) {
          requestAnimationFrame(() => {
            const element = section();
            if (shownScreen.current === 'album' && element && element.scrollTop < 9) {
              element.scrollTop = scroll;
            }
          });
        }
      },
      (error: unknown) => console.error(error),
    );
  }, [visit]);

  // The name of a family only gets a background when it sticks at the top.
  const watchHeader = useCallback(
    (header: HTMLElement | null) => {
      const root = section();
      if (!header || !root) {
        return;
      }
      if (!observer.current) {
        const padding = parseFloat(getComputedStyle(root).paddingTop);
        const top = parseFloat(getComputedStyle(header).top);
        observer.current = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              entry.target.classList.toggle(
                'presa',
                !!entry.rootBounds && entry.boundingClientRect.top < entry.rootBounds.top,
              );
            }
          },
          { root, rootMargin: `${-1 - padding - top}px 0px 0px`, threshold: [0, 0.5, 1] },
        );
      }
      observer.current.observe(header);
    },
    [section],
  );
  useEffect(() => () => observer.current?.disconnect(), []);

  // Now and then a pair of eyes blinks, only among those in sight.
  useEffect(() => {
    const element = section();
    if (!element) {
      return;
    }
    let scrolled = 0;
    const onScroll = () => {
      scrolled = Date.now();
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    const timer = setInterval(() => {
      if (
        element.hidden ||
        document.hidden ||
        prefersReducedMotion() ||
        document.querySelector('dialog')?.open ||
        Date.now() - scrolled < 600
      ) {
        return;
      }
      const box = element.getBoundingClientRect();
      const eyes = document
        .elementFromPoint(
          box.left + Math.random() * box.width,
          box.top + box.height * (0.12 + Math.random() * 0.76),
        )
        ?.closest('.figurinha:not(.colada)')
        ?.querySelector('.acesos');
      if (eyes) {
        eyes.classList.add('piscando');
        setTimeout(() => eyes.classList.remove('piscando'), BLINK_MS);
      }
    }, BLINK_EVERY_MS);
    return () => {
      element.removeEventListener('scroll', onScroll);
      clearInterval(timer);
    };
  }, [section]);

  const goTo = (family: string) => {
    sheet.close();
    const target = section()?.querySelector(`[data-familia="${CSS.escape(family)}"]`);
    target?.scrollIntoView({ block: 'start' });
    target?.querySelector<HTMLButtonElement>('header button')?.focus({ preventScroll: true });
  };

  const actions: AlbumActions = {
    openSticker: (sci) => open('figurinha', { sci }),
    choosePlace: openPlace,
    chooseScope: (scope) => {
      savePreference('escopo', scope);
      rebuild();
    },
    chooseShow: (next) => {
      show.current = next;
      rebuild();
    },
    openFamilies: () => {
      const names = [...(section()?.querySelectorAll('[data-familia]') ?? [])].map((one) => [
        one.getAttribute('data-familia') ?? '',
        one.querySelector('.tanto')?.textContent ?? '',
      ]);
      sheet.open(<SheetOfFamilies names={names} onPick={goTo} />);
    },
    exportAlbum: () => toast(NOT_MIGRATED_MESSAGE),
    watchHeader,
  };

  return (
    <Screen name="album" className={styles.screen}>
      {/* Only to find the <section> that scrolls; hidden, so it takes no room. */}
      <span ref={anchor} hidden />
      {page && <Families key={page.serial} page={page} actions={actions} />}
    </Screen>
  );
}
