'use client';

import { type ComponentType, createElement, useEffect } from 'react';
import { loadAlbum } from '@/album/album-store';
import { HomeScreen } from '@/home/HomeScreen';
import { onNewerDatabase } from '@/storage/db.ts';
import { LazyScreen } from './lazy-screen';
import { NotMigrated } from './NotMigrated';
import type { ScreenName } from './screen-names';
import { useToast } from './toast';

const missing = (name: ScreenName) => () => createElement(NotMigrated, { name });

const loadGroups = () => import('@/groups/GroupsScreen').then((module) => module.GroupsScreen);

const loadNearby = () => import('@/nearby/NearbyScreen').then((module) => module.NearbyScreen);
const loadSpecies = () => import('@/species/SpeciesScreen').then((module) => module.SpeciesScreen);

const loadRecords = () => import('@/records/RecordsScreen').then((module) => module.RecordsScreen);
const loadRecord = () => import('@/records/RecordScreen').then((module) => module.RecordScreen);
const loadAlbumScreen = () => import('@/album/AlbumScreen').then((module) => module.AlbumScreen);
const loadSticker = () => import('@/album/StickerScreen').then((module) => module.StickerScreen);

const NEWER_DATABASE =
  'Este álbum foi guardado por uma versão mais nova do Coaxo. Nada foi apagado.';

// The first screen is always mounted, so it is also what reads the album when the app opens (the
// database is born then, as in the current app) and what warns of a newer database.
function Home() {
  const toast = useToast();
  useEffect(() => {
    loadAlbum();
    return onNewerDatabase(() => toast(NEWER_DATABASE));
  }, [toast]);
  return createElement(HomeScreen);
}

const lazy = (name: ScreenName, load: () => Promise<ComponentType>) => () =>
  createElement(LazyScreen, { name, load });

/** The component of each screen. Each one renders its own <Screen>. */
export const SCREENS: Record<ScreenName, ComponentType> = {
  ouvir: Home,
  foto: missing('foto'),
  perto: lazy('perto', loadNearby),
  album: lazy('album', loadAlbumScreen),
  figurinha: lazy('figurinha', loadSticker),
  gravacoes: lazy('gravacoes', loadRecords),
  gravacao: lazy('gravacao', loadRecord),
  especie: lazy('especie', loadSpecies),
  grupos: lazy('grupos', loadGroups),
};
