'use client';

// Temporary, until E13: what stands where a part of the current app is still missing.

import controls from '@/styles/controls.module.css';
import { useNavigation } from './navigation';
import { Screen } from './Screen';
import type { ScreenName } from './screen-names';

export const NOT_MIGRATED_MESSAGE = 'Esta parte ainda está sendo feita.';

const TABS: ScreenName[] = ['ouvir', 'perto', 'album', 'gravacoes'];

export function NotMigrated({ name }: { name: ScreenName }) {
  const { back } = useNavigation();
  return (
    <Screen name={name}>
      {!TABS.includes(name) && (
        <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
          ‹ Voltar
        </button>
      )}
      <p>{NOT_MIGRATED_MESSAGE}</p>
    </Screen>
  );
}
