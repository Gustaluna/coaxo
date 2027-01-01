'use client';

// retrato() and porFoto() of app.js: the eyes in the dark, then the photo when near the screen.

import { type CSSProperties, type ReactNode, useRef, useState } from 'react';
import { Eyes } from '@/home/Eyes';
import { loadThumbnail, type SpeciesPhoto } from '@/photos/species-photos';
import styles from './portrait.module.css';
import { useNearInOrder } from './use-near-in-order';

type Props = {
  sci: string;
  group?: string;
  inat?: number;
  /** What goes over the picture: the ring of retrato(). */
  children?: ReactNode;
};

export function Portrait(props: Props) {
  // Another species is another portrait: the photo of the one before never stays.
  return <Frame key={props.sci} {...props} />;
}

function Frame({ sci, group, inat, children }: Props) {
  const box = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<{ src: string; focus: SpeciesPhoto['foco'] } | null>(null);

  useNearInOrder(box, () => {
    loadThumbnail({ sci, inat })
      .catch(() => null)
      .then((photo) => {
        const element = box.current;
        if (!photo || !element) {
          return;
        }
        // The cards of the album are bigger, and take the bigger picture.
        const src = element.closest('.bicho') ? photo.cartao || photo.mini : photo.mini;
        // Shown only once downloaded.
        const image = new Image();
        image.onload = () => setShown({ src, focus: photo.foco });
        image.src = src;
      });
  });

  return (
    <span ref={box} className={`${styles.mini} mini`} data-mini={sci}>
      {shown && (
        // biome-ignore lint/performance/noImgElement: a shared or iNaturalist file, as is
        <img
          alt=""
          decoding="async"
          src={shown.src}
          style={
            {
              '--focus-x': `${shown.focus[0] * 100}%`,
              '--focus-y': `${shown.focus[1] * 100}%`,
            } as CSSProperties
          }
        />
      )}
      <Eyes sci={sci} group={group} />
      {children}
    </span>
  );
}
