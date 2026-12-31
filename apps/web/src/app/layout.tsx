import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/tokens.css';
import '@/styles/base.css';
import { APP_BASE, sharedUrl } from '@/lib/site-paths';

// The head tags of apps/legacy/index.html, with the same content.
export const metadata: Metadata = {
  title: 'Coaxo',
  description: 'Descubra que sapo, rã ou perereca está cantando, ou aparece na sua foto.',
  manifest: `${APP_BASE}manifest.webmanifest`,
  icons: {
    icon: [{ url: sharedUrl('icones/icone.svg'), type: 'image/svg+xml' }],
    apple: sharedUrl('icones/icone-192.png'),
  },
  other: {
    'claude:search':
      'App que diz que sapo, rã ou perereca está cantando (pelo microfone) ou aparece numa foto, com a porcentagem de confiança: 2.027 anuros do mundo pelo canto e 2.521 pela foto. Botões com o canto limpo de cada espécie, por tipo de canto; página Por perto, com as espécies da região; álbum de figurinhas por família e gênero, com fotos da pessoa e números de horas, meses e lugares; comparação do canto gravado com o canto conferido. Cada espécie tem fotos, mapa, tamanho em 3D, comida, veneno e filhotes, com os artigos de onde veio cada informação. Uma página explica as diferenças entre sapo, rã e perereca, com modelos em 3D, desenhos do disco do dedo e da glândula de veneno, e a história dos anuros. A primeira tela é uma mata à noite, com uma perereca de olhos dourados escondida numa bromélia: um toque nela liga a escuta, e o papo dela se acende com o som. Parecido com um identificador de aves, só que para anuros.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Needed for env(safe-area-inset-*) on phones with a notch.
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  // Same value as apps/legacy/index.html; a <meta> tag cannot read a CSS variable.
  themeColor: '#07130c',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body data-tela="ouvir">{children}</body>
    </html>
  );
}
