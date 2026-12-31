'use client';

// First version, made by P1: the place of the model, without WebGL. P4 brings the scene.

import { type Ref, useImperativeHandle } from 'react';
import styles from './viewer3d.module.css';

export type ViewerItem = { name: 'sapo' | 'ra' | 'perereca'; mm: number; sings?: boolean };
export type CameraView = {
  az: number;
  el: number;
  middle: [number, number, number];
  radius: number;
};
export type Viewer3dHandle = { highlight(part: number, view?: CameraView): void };

export function Viewer3d({
  mark,
  label,
  ref,
}: {
  /** Goes into data-palco. */
  mark: string;
  label: string;
  items: ViewerItem[];
  scale?: boolean;
  turn?: number;
  tilt?: number;
  size?: 'regular' | 'wide' | 'scale' | 'pair';
  /** Builds the scene only when this close, in px. */
  whenNear?: number;
  ref?: Ref<Viewer3dHandle>;
}) {
  useImperativeHandle(
    ref,
    () => ({
      highlight() {
        // Nothing to light up without a scene.
      },
    }),
    [],
  );
  return (
    <div className={`${styles.stage} palco`} data-palco={mark}>
      <canvas tabIndex={0} role="img" aria-label={`${label}. Arraste para girar`} />
    </div>
  );
}
