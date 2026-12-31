'use client';

// First version, made by P1: the title, the three models and the song types. P7 brings the page.

import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useSongTypesSheet } from '@/songs/use-song-types-sheet';
import controls from '@/styles/controls.module.css';
import { Viewer3d, type ViewerItem } from '@/viewer3d/Viewer3d';
import { PAGE_TITLE, TRIO_LABEL } from './group-texts';

const TRIO: ViewerItem[] = [
  { name: 'sapo', mm: 60 },
  { name: 'ra', mm: 60 },
  { name: 'perereca', mm: 60 },
];

export function GroupsScreen() {
  const { back } = useNavigation();
  const explainSongTypes = useSongTypesSheet();
  return (
    <Screen name="grupos">
      <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
        ‹ Voltar
      </button>
      <h1>{PAGE_TITLE}</h1>
      <Viewer3d mark="trio" label={TRIO_LABEL} items={TRIO} turn={0.1} tilt={0.26} size="wide" />
      <button
        type="button"
        className={`${controls.textLink} ligado`}
        data-tipos-de-canto=""
        onClick={explainSongTypes}
      >
        Que tipos de canto existem?
      </button>
    </Screen>
  );
}
