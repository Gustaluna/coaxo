'use client';

// "Onde você está?". First version, from E3-P1, with the marks of the current app: only the city
// search and "Não usar lugar". P2 replaces it.

import { type ChangeEvent, useCallback, useRef, useState } from 'react';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import type { Place } from '@/lib/place';
import { savePreference, usePreferences } from '@/preferences/preferences';
import controls from '@/styles/controls.module.css';
import { searchCities } from './cities';

function PlaceSheet() {
  const { lugar } = usePreferences();
  const { close } = useSheet();
  const toast = useToast();
  const [found, setFound] = useState<Place[]>([]);
  const typed = useRef('');

  const search = async (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    typed.current = text;
    // A failed download counts as nothing found.
    const next = await searchCities(text).catch(() => []);
    // The answer to an older search does not cover the newer one.
    if (typed.current === text) {
      setFound(next);
    }
  };
  const choose = (place: Place | null) => {
    close();
    savePreference('lugar', place);
    toast(place ? `Lugar escolhido: ${place.nome}.` : 'Sem lugar escolhido.');
  };

  return (
    <>
      <h2>Onde você está?</h2>
      <input
        type="search"
        id="busca-cidade"
        className={controls.field}
        placeholder="Ou busque uma cidade"
        aria-label="Buscar uma cidade"
        autoComplete="off"
        onChange={search}
      />
      <div id="cidades">
        {found.map((city) => (
          <button
            key={`${city.nome} ${city.lat} ${city.lon}`}
            type="button"
            data-lat={city.lat}
            data-lon={city.lon}
            onClick={() => choose(city)}
          >
            {city.nome}
          </button>
        ))}
      </div>
      {lugar && (
        <button
          type="button"
          className={controls.quiet}
          data-sem-lugar=""
          onClick={() => choose(null)}
        >
          Não usar lugar
        </button>
      )}
    </>
  );
}

/** Returns the function that opens the sheet of the place. */
export function usePlaceSheet(): () => void {
  const { open } = useSheet();
  return useCallback(() => open(<PlaceSheet />), [open]);
}
