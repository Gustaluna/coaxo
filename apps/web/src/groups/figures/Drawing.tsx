import type { ReactNode } from 'react';
import type { Group } from '../group-of';
import { GROUP_CLASS } from './drawing-math';
import styles from './figures.module.css';
import './figures.tokens.css';

type DrawingProps = {
  width: number;
  height: number;
  /** What a screen reader says; without it the drawing is only decoration. */
  label?: string;
  group?: Group;
  /** Plain class name, with no style, kept from the current app. */
  mark?: string;
  children: ReactNode;
};

/** The `<svg>` around every drawing, as svg() in figuras.js. */
export function Drawing({ width, height, label, group, mark, children }: DrawingProps) {
  const groupClasses = group ? `${GROUP_CLASS[group]} g-${group}` : '';
  const className = [styles.drawing, 'desenho', groupClasses, mark].filter(Boolean).join(' ');
  const viewBox = `0 0 ${width} ${height}`;
  if (label) {
    return (
      <svg viewBox={viewBox} className={className} role="img" aria-label={label}>
        {children}
      </svg>
    );
  }
  return (
    <svg viewBox={viewBox} className={className} aria-hidden="true">
      {children}
    </svg>
  );
}
