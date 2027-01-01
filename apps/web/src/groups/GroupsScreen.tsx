'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import { loadData } from '@/lib/app-data';
import { loadAppSpecies } from '@/lib/app-species';
import { loadWorld } from '@/lib/world';
import { useSongPlayer } from '@/songs/use-song-player';
import { useSongTypesSheet } from '@/songs/use-song-types-sheet';
import controls from '@/styles/controls.module.css';
import { ReferenceText } from './citations';
import type { Tab } from './cited-texts';
import { GroupsPage, type PageData } from './GroupsPage';
import styles from './groups.module.css';
import type { References } from './page-data';

/** The files of the page, one after the other as grupos.js asks for them. */
async function loadPage(): Promise<PageData> {
  const references = await loadData<References>('grupos');
  const world = await loadWorld();
  // Without the list the counts go on with an empty one, as in the current app.
  const species = await loadAppSpecies().catch(() => []);
  return { references, world, species };
}

export function GroupsScreen() {
  const { current, visit, returned, back, updateParams } = useNavigation();
  const { open } = useSheet();
  const toast = useToast();
  const { stop } = useSongPlayer();
  const explainSongTypes = useSongTypesSheet();
  const [data, setData] = useState<PageData | null>(null);
  // The visit the page was built for: showing another screen must not rebuild it, hidden.
  const [built, setBuilt] = useState<{ visit: number; tab: Tab } | null>(null);
  const top = useRef<HTMLSpanElement>(null);
  const scroll = useRef(0);

  if (current.tela === 'grupos' && built?.visit !== visit) {
    setBuilt({ visit, tab: (current.grupo as Tab | undefined) || 'geral' });
    scroll.current = returned ? (current.rolagem ?? 0) : 0;
  }
  const builtVisit = built?.visit;
  const tab = built?.tab;
  const ready = data !== null;

  useEffect(() => {
    if (builtVisit === undefined) {
      return;
    }
    let alive = true;
    loadPage().then(
      (loaded) => {
        if (alive) {
          setData(loaded);
        }
      },
      (error: unknown) => {
        if (alive) {
          console.error(error);
          toast('Não consegui abrir esta página agora.');
        }
      },
    );
    return () => {
      alive = false;
    };
  }, [builtVisit, toast]);

  // Each visit starts at the top, or where it was when coming back; each part, at the top.
  useLayoutEffect(() => {
    const section = top.current?.closest('section');
    if (ready && builtVisit !== undefined && tab && section) {
      // Zero first, as mostrar() does: the browser puts the old position back by itself, and only a
      // change raises the scroll event that darkens the header again.
      section.scrollTop = 0;
      section.scrollTop = scroll.current;
    }
  }, [ready, builtVisit, tab]);

  const showTab = useCallback(
    (next: Tab) => {
      scroll.current = 0;
      updateParams({ grupo: next, rolagem: undefined });
      setBuilt((previous) => previous && { ...previous, tab: next });
    },
    [updateParams],
  );

  const showSource = (key: string) => {
    const reference = data?.references[key];
    if (!reference) {
      return;
    }
    open(
      <>
        <div>
          <h2>De onde vem</h2>
          <p className={styles.sheetText}>
            <ReferenceText reference={reference} />
          </p>
        </div>
        <a
          className={`${controls.linkButton} link`}
          target="_blank"
          rel="noopener"
          href={reference.link}
        >
          Abrir a fonte
        </a>
        <button
          type="button"
          className={`${controls.quiet} ${styles.sheetClose} quieto`}
          data-fechar=""
        >
          Fechar
        </button>
      </>,
    );
  };

  return (
    <Screen name="grupos" className={styles.page}>
      {/* Only to find the <section> that scrolls; hidden, so it takes no room in the grid. */}
      <span ref={top} hidden />
      {data && built && (
        <GroupsPage
          key={`${built.visit}-${built.tab}`}
          tab={built.tab}
          data={data}
          onBack={back}
          onTab={showTab}
          onSource={showSource}
          onSongTypes={() => {
            stop();
            explainSongTypes();
          }}
        />
      )}
    </Screen>
  );
}
