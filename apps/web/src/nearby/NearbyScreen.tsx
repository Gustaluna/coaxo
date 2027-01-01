'use client';

// "Por perto": the search and the three lists (listarEspecies() in app.js). What is on screen is
// a picture of the moment the list was made: coming back from a species shows that same picture.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAlbum } from '@/album/album-store';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { loadAppSpecies } from '@/lib/app-species';
import { GrowingList } from '@/lib/GrowingList';
import { loadPhotoSpecies } from '@/lib/photo-species';
import type { Place } from '@/lib/place';
import { toSearchKey } from '@/lib/text';
import { loadWorld } from '@/lib/world';
import { usePlaceSheet } from '@/place/use-place-sheet';
import { readPreferences, savePreference } from '@/preferences/preferences';
import { onRegionChange, type Region, readRegion } from '@/region/region';
import { OtherSpeciesRow, SpeciesRow } from '@/species/SpeciesRow';
import controls from '@/styles/controls.module.css';
import { CountryPicker } from './country/CountryPicker';
import { countryOptions, firstCountry, listCountry } from './country/countries';
import { HereCount } from './here/HereCount';
import { HereList } from './here/HereList';
import { KeepRegion } from './here/KeepRegion';
import type { GroupFilter } from './here/types';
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
type Build = {
  id: number;
  key: string;
  filter: Filter;
  /** The place and its count at that moment. */
  place: Place | null;
  region: Region | null;
};

let lastBuild = 0;

function makeBuild(typed: string, filter: Filter): Build {
  lastBuild += 1;
  return {
    id: lastBuild,
    key: toSearchKey(typed),
    filter,
    place: readPreferences().lugar,
    region: readRegion(),
  };
}

export function NearbyScreen() {
  const { current, visit, returned } = useNavigation();
  const openPlace = usePlaceSheet();
  const [typed, setTyped] = useState('');
  const [filter, setFilter] = useState<Filter>('aqui');
  const [build, setBuild] = useState<Build | null>(null);
  const [seenVisit, setSeenVisit] = useState<number | null>(null);
  const [lists, setLists] = useState<NearbyLists | null>(null);
  // The list whose answer has already arrived.
  const [answered, setAnswered] = useState<Build | null>(null);
  const [group, setGroup] = useState<GroupFilter>('todos');
  const album = useAlbum();
  // Who was found, as it was when the list was made: part of the same picture.
  const [picture, setPicture] = useState<{ build: Build; found: ReadonlySet<string> } | null>(null);
  // Decided once, at the first "Por país": changing the place later does not change it.
  const [country, setCountry] = useState<string | null>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  // What is in the search field and the screen shown, for who is called from outside React.
  const field = useRef('');
  const shownScreen = useRef(current.tela);
  shownScreen.current = current.tela;

  // A count that is done makes the list again if "Por perto" is on screen, whatever it shows.
  useLayoutEffect(
    () =>
      onRegionChange(() => {
        if (shownScreen.current === 'perto') {
          setBuild((old) => makeBuild(field.current, old?.filter ?? 'aqui'));
        }
      }),
    [],
  );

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
  const world = known?.world;
  const options = useMemo(() => (world ? countryOptions(world) : []), [world]);

  useEffect(() => {
    if (!byCountry || country || options.length === 0) {
      return;
    }
    firstCountry(options).then(
      // A choice made in the meantime wins.
      (first) => setCountry((old) => old ?? first),
      (error: unknown) => console.error(error),
    );
  }, [byCountry, country, options]);

  const { items, count } = useMemo((): { items: NearbyItem[] | null; count: string } => {
    if (known && build?.key) {
      const found = searchSpecies(build.key, known);
      return { items: found, count: countText(found.length) };
    }
    if (known && build?.filter === 'todas') {
      const all = listAll(known);
      return { items: all.items, count: all.text };
    }
    if (known && build?.filter === 'pais' && country) {
      const listed = listCountry(country, known);
      return { items: listed.items, count: listed.text };
    }
    return { items: null, count: '' };
  }, [known, build, country]);

  // A list made before the album was read takes it when it arrives.
  if (build && album && picture?.build !== build) {
    setPicture({ build, found: new Set(album.bySpecies.keys()) });
  }
  const found = picture && picture.build === build ? picture.found : null;

  // With a place and no count yet, only the notice; with no place, the invitation.
  const preparing = here && build?.place && !build.region;
  // "Aqui" waits for the album to be read, as abrir() of perto.js.
  const local =
    here && found && build?.place && build.region
      ? { place: build.place, region: build.region, found }
      : null;
  const invitation = here && !build?.place;

  // Coming back from a species, the list stays as it was, unless there was none: the current app
  // looks for anything in the two lists. Coming in by the tab, it is made again.
  if (current.tela === 'perto' && seenVisit !== visit) {
    setSeenVisit(visit);
    if (!returned || !build || preparing || (!here && !items)) {
      setBuild(makeBuild(typed, filter));
    }
  }

  const type = (text: string) => {
    setTyped(text);
    field.current = text;
    clearTimeout(typing.current);
    typing.current = setTimeout(
      () => setBuild((old) => makeBuild(text, old?.filter ?? 'aqui')),
      TYPING_MS,
    );
  };

  const choose = (next: Filter) => {
    // A search still waiting would list the text that the filter has just cleared.
    clearTimeout(typing.current);
    setTyped('');
    field.current = '';
    setFilter(next);
    setBuild(makeBuild('', next));
  };

  const chooseGroup = (next: GroupFilter) => {
    setGroup(next);
    setBuild(makeBuild(field.current, filter));
  };

  const chooseCountry = (code: string) => {
    savePreference('pais', code);
    setCountry(code);
    setBuild(makeBuild(field.current, filter));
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
      {/* biome-ignore lint/a11y/noLabelWithoutControl: CountryPicker is the <select> inside it */}
      <label id="por-pais" className={styles.byCountry} hidden={!byCountry}>
        <span className={`${controls.soft} suave`}>País</span>
        <CountryPicker
          options={options}
          value={country ?? options[0]?.code ?? ''}
          onChange={chooseCountry}
        />
      </label>
      <p id="conta" className={`${controls.soft} suave`}>
        {preparing && 'Preparando a lista da sua região…'}
        {local && <HereCount place={local.place} here={local.region.here} album={local.found} />}
        {count}
      </p>
      {local ? (
        <KeepRegion key={build?.id} place={local.place} here={local.region.here} />
      ) : (
        <button
          type="button"
          id="guardar-fotos"
          className={`${controls.quiet} ${styles.keepPhotos} quieto`}
          hidden
        />
      )}
      <div id="perto" className={styles.nearby}>
        {invitation && (
          <div className={`${controls.empty} ${styles.noPlace} vazio`}>
            Diga onde você está para ver os sapos, as rãs e as pererecas da sua região.
            <button
              type="button"
              className={`${controls.solid} cheio`}
              data-abrir-lugar=""
              onClick={openPlace}
            >
              Escolher lugar
            </button>
          </div>
        )}
        {local && (
          // A list made again is a new one, as the current app writes it all again.
          <HereList
            key={build?.id}
            place={local.place}
            here={local.region.here}
            album={local.found}
            group={group}
            onGroup={chooseGroup}
          />
        )}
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
