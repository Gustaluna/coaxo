// bloco() of pagina.js.

import type { ReactNode } from 'react';
import controls from '@/styles/controls.module.css';
import type { Source } from '../dossier';
import { Sources } from './Sources';

export function Block({
  title,
  keys = [],
  sources = {},
  children,
}: {
  title: string;
  keys?: (string | undefined)[];
  sources?: Record<string, Source>;
  children: ReactNode;
}) {
  return (
    <section className={`${controls.block} bloco`}>
      <h2>{title}</h2>
      {children}
      <Sources keys={keys} sources={sources} />
    </section>
  );
}
