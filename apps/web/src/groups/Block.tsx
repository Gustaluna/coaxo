import type { ReactNode } from 'react';
import controls from '@/styles/controls.module.css';

/** A titled part of the page, separated by a thread. */
export function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${controls.block} bloco`}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
