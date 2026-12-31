import type { ReactNode } from 'react';
import type { ScreenName } from './screen-names';

/** The four tabs of index.html, with their drawings. */
export const NAV_ITEMS: { screen: ScreenName; label: string; icon: ReactNode }[] = [
  {
    screen: 'ouvir',
    label: 'Descobrir',
    icon: <path d="M3.5 12h1.5M8 8.5v7M12 5v14M16 8v8M19 12h1.5" />,
  },
  {
    screen: 'perto',
    label: 'Por perto',
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m15.5 8.5-2 5-5 2 2-5z" />
      </>
    ),
  },
  {
    screen: 'album',
    label: 'Álbum',
    icon: (
      <>
        <circle cx="7.5" cy="12" r="4" />
        <circle cx="16.5" cy="12" r="4" />
        <path d="M6 12h3M15 12h3" />
      </>
    ),
  },
  {
    screen: 'gravacoes',
    label: 'Registros',
    icon: <path d="M6 4.5h12v15H6zM9.5 9h5M9.5 12.5h5" />,
  },
];
