import type { Group } from '../group-of';
import styles from './figures.module.css';

/** One decimal place, like n1() in figuras.js: the drawings must have the very same numbers. */
export const round1 = (value: number): number => +value.toFixed(1);

/** The class that gives a drawing, or a piece of it, the color of its group. */
export const GROUP_CLASS: Record<Group, string | undefined> = {
  sapo: styles.toad,
  ra: styles.frog,
  perereca: styles.treeFrog,
};
