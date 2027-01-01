'use client';

// sonograma() of cantos.js: the drawing of a song, to compare with the eyes too.

import { useRef, useState } from 'react';
import { useNearViewport } from '@/frame/use-near-viewport';
import { decodeSound, SAMPLE_RATE } from './decode-sound';
import styles from './songs.module.css';
import { drawStillSpectrogram } from './spectrogram';

export function SongDrawing({ url, index }: { url: string; index: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  // Only downloaded and drawn when it gets near the screen.
  useNearViewport(
    canvas,
    async () => {
      try {
        const sound = await decodeSound(await (await fetch(url)).arrayBuffer());
        if (canvas.current?.isConnected) {
          drawStillSpectrogram(canvas.current, sound, SAMPLE_RATE);
        }
      } catch {
        // The song may not download or open: the place of the drawing stays faded.
        setFailed(true);
      }
    },
    400,
  );
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas takes no focus
    <canvas
      ref={canvas}
      className={`${styles.drawing} ${failed ? `${styles.empty} vazia` : ''}`}
      data-tela={index}
      aria-hidden="true"
    />
  );
}
