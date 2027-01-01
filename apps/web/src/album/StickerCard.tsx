'use client';

// figurinha() and retrato() of album.js. The eyes and the photo only come when the sticker is
// about to show: in a whole country there are more than a thousand. The size does not change.

import { useRef, useState } from 'react';
import { useNearViewport } from '@/frame/use-near-viewport';
import { Eyes } from '@/home/Eyes';
import controls from '@/styles/controls.module.css';
import styles from './album.module.css';
import { loadAlbum } from './album-store';
import { genusOf, type Sticker } from './collection';
import { loadStickerPhoto, type StickerPhoto } from './sticker-photo';
import { syllables } from './syllables';

const NEAR_PX = 1200;

// RARIDADE of juntar.js.
const RARITY = {
  rara: { dot: `${controls.orange} bolinha laranja`, text: 'incomum aqui' },
  longe: { dot: `${controls.red} bolinha vermelha`, text: 'rara aqui' },
  fora: { dot: `${controls.red} bolinha vermelha`, text: 'fora da área conhecida' },
};

function Portrait({ sticker }: { sticker: Sticker }) {
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [photo, setPhoto] = useState<StickerPhoto | null>(null);
  useNearViewport(
    box,
    () => {
      setNear(true);
      if (!sticker.has) {
        return;
      }
      loadAlbum()
        .then((album) =>
          loadStickerPhoto(sticker.sci, sticker.card, album.bySpecies.get(sticker.sci) ?? []),
        )
        .then((found) => {
          if (!found || !box.current?.isConnected) {
            return;
          }
          // Shown only once downloaded.
          const image = new Image();
          image.onload = () => {
            setPhoto(found);
            if (found.mine) {
              setTimeout(() => URL.revokeObjectURL(found.url), 1000);
            }
          };
          image.src = found.url;
        })
        .catch((error: unknown) => console.error(error));
    },
    NEAR_PX,
  );
  return (
    <span
      ref={box}
      className={`${styles.portrait} retrato`}
      data-retrato={sticker.sci}
      data-grupo-de={sticker.group}
    >
      {near && <Eyes sci={sticker.sci} group={sticker.group} />}
      {photo && (
        // biome-ignore lint/performance/noImgElement: a blob or a shared file, as is
        <img
          alt=""
          decoding="async"
          src={photo.url}
          style={
            photo.focus && {
              objectPosition: `${photo.focus[0] * 100}% ${photo.focus[1] * 100}%`,
            }
          }
        />
      )}
    </span>
  );
}

type Props = {
  sticker: Sticker;
  /** Under the name of the genus its initial is enough (D. minutus). */
  inGenus?: boolean;
  /** On its own page the sticker changes the photo instead of opening itself. */
  changesPhoto?: boolean;
  onClick(): void;
};

export function StickerCard({ sticker, inGenus, changesPhoto, onClick }: Props) {
  const { sci, name, number, times, has } = sticker;
  const rarity =
    sticker.situation && sticker.situation !== 'esperada' ? RARITY[sticker.situation] : null;
  const target = changesPhoto ? { 'data-trocar-foto': sci } : { 'data-fig': sci };
  const short = inGenus ? `${genusOf(sci)[0]}.${sci.slice(genusOf(sci).length)}` : sci;
  return (
    <button
      type="button"
      className={`${styles.sticker} figurinha${has ? ` ${styles.glued} colada` : ''}`}
      {...target}
      aria-label={`${name || sci}, ${has ? 'no álbum' : 'falta no álbum'}`}
      onClick={onClick}
    >
      <Portrait sticker={sticker} />
      {!!number && <span className={`${styles.number} numero`}>{number}</span>}
      {rarity && <span className={`${controls.dot} ${rarity.dot}`} title={rarity.text} />}
      {times > 1 && <span className={`${styles.times} vezes`}>{`${times}×`}</span>}
      <span className={`${styles.caption} legenda-fig`}>
        {name ? syllables(name) : <i>{syllables(short)}</i>}
      </span>
    </button>
  );
}
