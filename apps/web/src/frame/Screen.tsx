'use client';

import type { HTMLAttributes, ReactNode } from 'react';
import styles from './frame.module.css';
import { useNavigation } from './navigation';
import type { ScreenName } from './screen-names';

/** <section id="tela-...">, hidden unless it is the current screen. */
export function Screen({
  name,
  children,
  className = '',
  ...rest
}: { name: ScreenName; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const { current } = useNavigation();
  return (
    <section
      {...rest}
      id={`tela-${name}`}
      className={`${styles.screen} ${className}`}
      hidden={current.tela !== name}
    >
      {children}
    </section>
  );
}
