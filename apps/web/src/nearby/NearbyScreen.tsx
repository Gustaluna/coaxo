'use client';

// "Por perto": the search and the list of every species (listarEspecies() in app.js). "Aqui" with
// the list of the place and "Por país" arrive in E5.

import { useEffect, useMemo, useRef, useState } from 'react';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useToast } from '@/frame/toast';
import { loadAppSpecies } from '@/lib/app-species';
import { GrowingList } from '@/lib/GrowingList';
import { loadPhotoSpecies } from '@/lib/photo-species';
import { toSearchKey } from '@/lib/text';
import { loadWorld } from '@/lib/world';
import { OtherSpeciesRow, SpeciesRow } from '@/species/SpeciesRow';
import controls from '@/styles/controls.module.css';
import styles from './nearby.module.css';
import { countText, listAll, type NearbyItem, type NearbyLists, searchSpecies } from './search';

// $('busca').oninput of app.js: how long after the last key the list is made.
const TYPING_MS = 160;

const FILTERS = [
  ['aqui', 'Aqui'],
  ['pais', 'Por país'],
  ['todas', 'Todas'],
] as const;

type Filter = (typeof FILTERS)[number][0];

/** What the list on screen was made from. A new object makes it again, from the top. */
type Build = { key: string; filter: Filter };

export function NearbyScreen() {
  const { current, visit, returned } = useNavigation();
  const toast = useToast();
  const [typed, setTyped] = useState('');
  const [filter, setFilter] = useState<Filter>('aqui');
  const [build, setBuild] = useState<Build | null>(null);
  const [seenVisit, setSeenVisit] = useState<number | null>(null);
  const [lists, setLists] = useState<NearbyLists | null>(null);
  // The list whose answer has already arrived.
  const [answered, setAnswered] = useState<Build | null>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Coming back from a species, the list stays as it was; coming in by the tab, it is made again.
  if (current.tela === 'perto' && seenVisit !== visit) {
    setSeenVisit(visit);
    if (!returned || !build) {
      setBuild({ key: toSearchKey(typed), filter });
    }
  }

  // Asked at each new list, as listarEspecies() does: what arrived stays cached, and a file that
  // failed is downloaded again.
  useEffect(() => {
    if (!build) {
      return;
    }
    let alive = true;
    Promise.all([loadAppSpecies(), loadWorld(), loadPhotoSpecies()]).then(
      ([species, world, byPhoto]) => {
        if (!alive) {
          return;
        }
        // The same object while nothing changed, so that the list is not made twice.
        setLists((old) => (old && old.byPhoto === byPhoto ? old : { species, world, byPhoto }));
        setAnswered(build);
      },
      (error: unknown) => console.error(error),
    );
    return () => {
      alive = false;
    };
  }, [build]);

  useEffect(() => () => clearTimeout(typing.current), []);

  // Without the species known by photo (their file failed), a new list waits for the new answer.
  const known = lists && (lists.byPhoto.size > 0 || answered === build) ? lists : null;

  const searching = Boolean(build?.key);
  const here = !searching && build?.filter === 'aqui';
  const byCountry = !searching && build?.filter === 'pais';
  const { items, count } = useMemo((): { items: NearbyItem[] | null; count: string } => {
    if (known && build?.key) {
      const found = searchSpecies(build.key, known);
      return { items: found, count: countText(found.length) };
    }
    if (known && build?.filter === 'todas') {
      const all = listAll(known);
      return { items: all.items, count: all.text };
    }
    return { items: null, count: '' };
  }, [known, build]);

  const type = (text: string) => {
    setTyped(text);
    clearTimeout(typing.current);
    typing.current = setTimeout(
      () => setBuild((old) => ({ key: toSearchKey(text), filter: old?.filter ?? 'aqui' })),
      TYPING_MS,
    );
  };

  const choose = (next: Filter) => {
    // A search still waiting would list the text that the filter has just cleared.
    clearTimeout(typing.current);
    setTyped('');
    setFilter(next);
    setBuild({ key: '', filter: next });
  };

  const listProps = { id: 'especies', className: `${controls.list} lista` };

  return (
    <Screen name="perto" className={styles.screen}>
      <h1>Por perto</h1>
      <input
        id="busca"
        type="search"
        className={controls.field}
        placeholder="Buscar qualquer espécie"
        aria-label="Buscar qualquer espécie"
        autoComplete="off"
        value={typed}
        onChange={(event) => type(event.target.value)}
      />
      {/* biome-ignore lint/a11y/useSemanticElements: the same elements as index.html */}
      <div className={`${controls.tabs} troca`} role="group" aria-label="Quais espécies mostrar">
        {FILTERS.map(([name, label]) => (
          <button
            key={name}
            type="button"
            data-filtro={name}
            aria-pressed={!searching && (build?.filter ?? 'aqui') === name}
            onClick={() => choose(name)}
          >
            {label}
          </button>
        ))}
      </div>
      {/* #por-pais and #guardar-fotos stay hidden until E5 fills them. */}
      <label id="por-pais" className={styles.byCountry} hidden>
        <span className={`${controls.soft} suave`}>País</span>
        <select id="pais" className={controls.field} />
      </label>
      <p id="conta" className={`${controls.soft} suave`}>
        {count}
      </p>
      <button
        type="button"
        id="guardar-fotos"
        className={`${controls.quiet} ${styles.keepPhotos} quieto`}
        hidden
      />
      <div id="perto" className={styles.nearby}>
        {here && (
          <div className={`${controls.empty} ${styles.noPlace} vazio`}>
            Diga onde você está para ver os sapos, as rãs e as pererecas da sua região.
            <button
              type="button"
              className={`${controls.solid} cheio`}
              data-abrir-lugar=""
              onClick={() => toast(NOT_MIGRATED_MESSAGE)}
            >
              Escolher lugar
            </button>
          </div>
        )}
        {byCountry && <p>{NOT_MIGRATED_MESSAGE}</p>}
      </div>
      {items?.length === 0 ? (
        <ul {...listProps}>
          <li className={`${controls.empty} vazio`}>Nenhum anuro com esse nome.</li>
        </ul>
      ) : (
        <GrowingList
          {...listProps}
          items={items ?? NO_ITEMS}
          itemKey={(item) => item.sci}
          renderItem={(item) =>
            'family' in item ? (
              <OtherSpeciesRow
                sci={item.sci}
                family={item.family}
                byPhoto={known?.byPhoto.has(item.sci) ?? false}
              />
            ) : (
              <SpeciesRow species={item} />
            )
          }
        />
      )}
    </Screen>
  );
}

// The same array while there is no list, so that GrowingList does not start over at each render.
const NO_ITEMS: NearbyItem[] = [];
