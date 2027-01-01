'use client';

// "Por perto". First version: the search and the list of every species.

import { useEffect, useMemo, useState } from 'react';
import { Screen } from '@/frame/Screen';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { GrowingList } from '@/lib/GrowingList';
import { loadPhotoSpecies } from '@/lib/photo-species';
import { toSearchKey } from '@/lib/text';
import { loadWorld, type World } from '@/lib/world';
import { OtherSpeciesRow, SpeciesRow } from '@/species/SpeciesRow';
import controls from '@/styles/controls.module.css';
import { searchSpecies } from './search';

type Data = { species: AppSpecies[]; world: World; byPhoto: Set<string> };

export function NearbyScreen() {
  const [text, setText] = useState('');
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([loadAppSpecies(), loadWorld(), loadPhotoSpecies()]).then(
      ([species, world, byPhoto]) => {
        if (alive) {
          setData({ species, world, byPhoto });
        }
      },
      (error: unknown) => console.error(error),
    );
    return () => {
      alive = false;
    };
  }, []);
  const items = useMemo(() => (data ? searchSpecies(toSearchKey(text), data) : []), [data, text]);
  return (
    <Screen name="perto">
      <h1>Por perto</h1>
      <input
        id="busca"
        type="search"
        className={controls.field}
        placeholder="Buscar qualquer espécie"
        aria-label="Buscar qualquer espécie"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <GrowingList
        id="especies"
        className={`${controls.list} lista`}
        items={items}
        itemKey={(item) => item.sci}
        renderItem={(item) =>
          'family' in item ? (
            <OtherSpeciesRow
              sci={item.sci}
              family={item.family}
              byPhoto={data?.byPhoto.has(item.sci) ?? false}
            />
          ) : (
            <SpeciesRow species={item} />
          )
        }
      />
    </Screen>
  );
}
