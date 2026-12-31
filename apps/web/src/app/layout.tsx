import type { ReactNode } from 'react';
import '@/styles/tokens.css';
import '@/styles/base.css';

// P2 (page): metadata (noindex, icon), fonts and the final look go here.
export const metadata = { title: 'Coaxo' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
