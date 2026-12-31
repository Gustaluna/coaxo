'use client';

// A screen whose code is downloaded on the first visit. A failed download is tried again on
// the next visit, which React.lazy would not do.

import { type ComponentType, useEffect, useState } from 'react';
import { useNavigation } from './navigation';
import { Screen } from './Screen';
import type { ScreenName } from './screen-names';
import { useToast } from './toast';

const OPEN_FAILED = 'Não consegui abrir esta página agora.';

type Load = () => Promise<ComponentType>;

export function LazyScreen({ name, load }: { name: ScreenName; load: Load }) {
  const { current, visit } = useNavigation();
  const toast = useToast();
  const [loaded, setLoaded] = useState<{ Content: ComponentType } | null>(null);
  const [failed, setFailed] = useState(false);
  const wanted = current.tela === name && !loaded;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each visit is a new attempt
  useEffect(() => {
    if (wanted) {
      load().then(
        (Content) => setLoaded({ Content }),
        (error) => {
          console.error(error);
          setFailed(true);
          toast(OPEN_FAILED);
        },
      );
    }
  }, [wanted, visit, load]);
  if (loaded) {
    return <loaded.Content />;
  }
  // Empty, as the section of the current app when its data does not arrive.
  return failed ? <Screen name={name}>{null}</Screen> : null;
}
