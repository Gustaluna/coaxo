'use client';

// "Onde você está?": folhaLugar() of app.js and what its clicks do.

import { type ChangeEvent, useState } from 'react';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import type { Place } from '@/lib/place';
import { savePreference, usePreferences } from '@/preferences/preferences';
import { isRegionReady, updateRegion } from '@/region/region';
import controls from '@/styles/controls.module.css';
import { placeName, searchCities } from './cities';
import styles from './place.module.css';

// The options of the current app: wait 15 s and accept a position up to 1 hour old.
const GPS_OPTIONS = { timeout: 15000, maximumAge: 3600000 };

export function PlaceSheet() {
  const { lugar } = usePreferences();
  const { open, close } = useSheet();
  const toast = useToast();
  // null shows nothing, which is not the same as a search that found nothing.
  const [found, setFound] = useState<Place[] | null>(null);
  const [locating, setLocating] = useState(false);

  const search = async (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target;
    const text = field.value;
    // A failed download counts as nothing found.
    const cities = await searchCities(text).catch(() => []);
    // The answer to an older search does not cover the newer one.
    if (field.value === text) {
      setFound(text.trim() ? cities : null);
    }
  };

  // mudarLugar(). With the model still opening, the first count reads the place when its turn comes.
  const choose = async (place: Place | null) => {
    savePreference('lugar', place);
    close();
    if (!isRegionReady()) {
      toast(place ? `Lugar escolhido: ${place.nome}.` : 'Sem lugar escolhido.');
      return;
    }
    // null: no place, a newer choice won or the count failed. None of them is announced.
    const region = await updateRegion();
    if (place && region) {
      const expected = region.here.filter((one) => one.situation === 'esperada').length;
      toast(`Pronto: ${expected} anuros esperados em ${place.nome}.`);
    }
  };

  // The answer still counts if the person closes the sheet while the device searches, so none of
  // this depends on the sheet being on the screen.
  const locate = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const lat = Number(coords.latitude.toFixed(2));
        const lon = Number(coords.longitude.toFixed(2));
        close();
        choose({ nome: await placeName(lat, lon), lat, lon });
      },
      () => {
        open(<PlaceSheet />);
        toast('Não consegui sua localização. Busque a cidade mais perto.');
      },
      GPS_OPTIONS,
    );
  };

  return (
    <>
      <div>
        <h2>Onde você está?</h2>
        <p className={`${controls.soft} ${styles.intro}`}>
          O app usa o lugar para não dar palpite de sapo que não vive aí. Serve qualquer parte do
          mundo.
        </p>
      </div>
      <button
        type="button"
        className={controls.solid}
        data-gps=""
        disabled={locating}
        onClick={locate}
      >
        {locating ? 'Procurando…' : 'Usar minha localização'}
      </button>
      <input
        type="search"
        id="busca-cidade"
        className={controls.field}
        placeholder="Ou busque uma cidade"
        aria-label="Buscar uma cidade"
        autoComplete="off"
        onChange={search}
      />
      <div id="cidades" className={styles.cities}>
        {found?.map((city) => (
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
        {found?.length === 0 && (
          <p className={controls.soft}>Não achei. Tente uma cidade maior por perto.</p>
        )}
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
