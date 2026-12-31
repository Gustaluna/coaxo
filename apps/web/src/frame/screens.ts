'use client';

import { type ComponentType, createElement, lazy } from 'react';
import { HomeScreen } from '@/home/HomeScreen';
import { NotMigrated } from './NotMigrated';
import type { ScreenName } from './screen-names';

const missing = (name: ScreenName) => () => createElement(NotMigrated, { name });

/** The component of each screen. Each one renders its own <Screen>. */
export const SCREENS: Record<ScreenName, ComponentType> = {
  ouvir: HomeScreen,
  foto: missing('foto'),
  perto: missing('perto'),
  album: missing('album'),
  figurinha: missing('figurinha'),
  gravacoes: missing('gravacoes'),
  gravacao: missing('gravacao'),
  especie: missing('especie'),
  grupos: lazy(() =>
    import('@/groups/GroupsScreen').then((module) => ({ default: module.GroupsScreen })),
  ),
};
