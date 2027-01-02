// verLugar(), daqui() and situacoes[i] of app.js: which species are expected at the chosen place
// at this time of the year. No request leaves the device with the place.

import { loadRuler } from '@/certainty/chance';
import { type AppSpecies, loadAppSpecies, loadNeighbours } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { findRegion } from '@/lib/regions';
import { openModel, placeChances } from '@/model/model-client';
import { readPreferences } from '@/preferences/preferences';
import { type Situation, situationsAt } from './situations';
import { weekOfYear } from './week';

export type Here = { species: AppSpecies; situation: 'esperada' | 'rara' };

export type Region = {
  place: Place;
  /** Of the place (paisDaqui); null in no country. */
  country: string | null;
  /** The most likely first. */
  here: Here[];
  /** By scientific name, of every species of the app. */
  situations: ReadonlyMap<string, Situation>;
};

/** The count of one place: daqui() over the situations. */
export function toRegion(
  place: Place,
  species: AppSpecies[],
  situations: Situation[],
  chances: (number | null)[] | null,
  country: string | null = null,
): Region {
  // What was taught on this device goes first; then the expected ones, by chance.
  const score = (i: number) =>
    (species[i]?.ensinada?.aqui ? 2 : (chances?.[i] ?? 0)) + (situations[i] === 'esperada' ? 1 : 0);
  const here = species
    .map((_, i) => i)
    .filter((i) => situations[i] === 'esperada' || situations[i] === 'rara')
    .sort((a, b) => score(b) - score(a))
    .map(
      (i): Here => ({
        species: species[i] as AppSpecies,
        situation: situations[i] as Here['situation'],
      }),
    );
  return {
    place,
    country,
    here,
    situations: new Map(species.map((one, i) => [one.sci, situations[i] as Situation])),
  };
}

async function countAt(place: Place): Promise<Region> {
  const [species, chances] = await Promise.all([
    loadAppSpecies(),
    placeChances({ lat: place.lat, lon: place.lon, week: weekOfYear() }),
  ]);
  const [situations, { country }] = await Promise.all([
    situationsAt(species, place, chances),
    findRegion(place.lat, place.lon),
  ]);
  return toRegion(place, species, situations, chances, country);
}

let current: Region | null = null;
let ready = false;
let started = false;
// Grows at each update: only the answer to the last one counts.
let latest = 0;
const listeners = new Set<() => void>();

function publish(region: Region | null): void {
  current = region;
  for (const listener of [...listeners]) {
    listener();
  }
}

/** iniciar() of app.js: still opening, open, or why it did not open. */
export type ModelState =
  { step: 'loading' } | { step: 'ready' } | { step: 'failed'; reason: string };

let model: ModelState = { step: 'loading' };
const modelListeners = new Set<() => void>();

function setModel(next: ModelState): void {
  model = next;
  for (const listener of [...modelListeners]) {
    listener();
  }
}

export function readModelState(): ModelState {
  return model;
}

export function onModelState(listener: () => void): () => void {
  modelListeners.add(listener);
  return () => {
    modelListeners.delete(listener);
  };
}

async function firstCount(): Promise<void> {
  // The species, the ruler and extra.json are read before "Ouvir" lights up: nothing is left to
  // download when a recording has to be named and stored.
  await Promise.all([openModel(), loadRuler(), loadNeighbours()]);
  let place: Place | null;
  let region: Region | null;
  // The place may be chosen while the count runs: it is made again, for the place of now.
  do {
    place = readPreferences().lugar;
    region = place ? await countAt(place) : null;
  } while (readPreferences().lugar !== place);
  ready = true;
  // The mark of the current app: the model is open and the place is counted.
  document.body.dataset.pronto = '1';
  publish(region);
  setModel({ step: 'ready' });
}

/** Opens the model, then makes the first count. Once: a failure lasts until reload. */
export function startRegion(): void {
  if (started) {
    return;
  }
  started = true;
  firstCount().catch((error: unknown) => {
    console.error(error);
    setModel({ step: 'failed', reason: String((error as Error)?.message || error) });
  });
}

/** True once the model is open and the first count is done: the "pronto" of the current app. */
export function isRegionReady(): boolean {
  return ready;
}

/** The last count, which holds until the next one is done. null: no place, or not counted yet. */
export function readRegion(): Region | null {
  return current;
}

/**
 * Counts again for the place of now, to be called when it changes. Gives null with no place, when
 * a newer choice won and when the count failed (the one before then stays).
 */
export async function updateRegion(): Promise<Region | null> {
  latest += 1;
  const ticket = latest;
  const place = readPreferences().lugar;
  try {
    // Without a place there is nothing to count, but the model is still waited for.
    const region = place ? await countAt(place) : await openModel().then(() => null);
    if (ticket !== latest || readPreferences().lugar !== place) {
      return null;
    }
    publish(region);
    return region;
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Called at each count that is done, also when it is the one of "no place". */
export function onRegionChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
