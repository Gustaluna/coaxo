// The sound of a record, in registro.js: the player, the drawing and the needle.

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { drawStillSpectrogram } from '@/songs/spectrogram';
import { clock } from './record-text';

// The header of the WAV the app writes; the sound comes after it, in 16 bits.
export const WAV_HEADER = 44;
// A seek never goes to the very end.
const END_GAP_S = 0.05;

export type Song = {
  canvas: RefObject<HTMLCanvasElement | null>;
  needle: RefObject<HTMLSpanElement | null>;
  now: RefObject<HTMLSpanElement | null>;
  playing: boolean;
  /** Plays or pauses; rejects when the sound cannot be played. */
  toggle(): Promise<void>;
  pause(): void;
  /** Plays from this second. */
  seek(second: number): void;
};

export function useSong(sound: Blob | null, rate: number, duration: number): Song {
  const canvas = useRef<HTMLCanvasElement>(null);
  const needle = useRef<HTMLSpanElement>(null);
  const now = useRef<HTMLSpanElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!sound) {
      return;
    }
    let alive = true;
    let frame = 0;
    const address = URL.createObjectURL(sound);
    const player = new Audio(address);
    audio.current = player;
    const walk = () => {
      if (needle.current && now.current) {
        needle.current.style.left = `${(player.currentTime / duration) * 100}%`;
        now.current.textContent = clock(player.currentTime);
      }
      if (!player.paused) {
        frame = requestAnimationFrame(walk);
      }
    };
    player.onplay = () => {
      setPlaying(true);
      walk();
    };
    player.onpause = () => setPlaying(false);
    player.onended = player.onpause;
    sound
      .slice(WAV_HEADER)
      .arrayBuffer()
      .then((bytes) => {
        if (alive && canvas.current) {
          drawStillSpectrogram(canvas.current, new Int16Array(bytes), rate);
        }
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      player.onplay = null;
      player.onpause = null;
      player.onended = null;
      player.pause();
      audio.current = null;
      URL.revokeObjectURL(address);
    };
  }, [sound, rate, duration]);

  const toggle = useCallback(async () => {
    const player = audio.current;
    if (!player) {
      return;
    }
    if (player.paused) {
      await player.play();
    } else {
      player.pause();
    }
  }, []);

  const pause = useCallback(() => audio.current?.pause(), []);

  const seek = useCallback(
    (second: number) => {
      const player = audio.current;
      if (player) {
        player.currentTime = Math.min(second, duration - END_GAP_S);
        player.play().catch(() => undefined);
      }
    },
    [duration],
  );

  return { canvas, needle, now, playing, toggle, pause, seek };
}
