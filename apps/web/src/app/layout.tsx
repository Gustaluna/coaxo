import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/tokens.css';
import '@/styles/base.css';
import { sharedUrl } from '@/lib/site-paths';

export const metadata: Metadata = {
  title: 'Coaxo',
  description: 'O novo Coaxo, em construção.',
  // Public for whoever has the address, but not listed by search engines.
  robots: { index: false, follow: false },
  icons: { icon: sharedUrl('icones/icone.svg') },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Needed for env(safe-area-inset-*) on phones with a notch.
  viewportFit: 'cover',
  // Same value as apps/legacy/index.html; a <meta> tag cannot read a CSS variable.
  themeColor: '#07130c',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
