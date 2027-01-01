'use client';

// The photos of abrirPagina() in pagina.js, and the sheet with one of them enlarged.

import { type CSSProperties, useEffect, useState } from 'react';
import { useSheet } from '@/frame/sheet';
import { Eyes } from '@/home/Eyes';
import { photoCredit, photoPage } from '@/lib/photo-credits';
import controls from '@/styles/controls.module.css';
import styles from './photos.module.css';
import { loadPhotos, type SpeciesPhoto } from './species-photos';

type Props = { species: { sci: string; inat?: number; pop?: string }; group: string };

export function PhotoStrip(props: Props) {
  // Another species is another strip: the photos of the one before never stay.
  return <Strip key={props.species.sci} {...props} />;
}

type Found = { photos: SpeciesPhoto[]; failed: boolean };

function Credit({ photo }: { photo: SpeciesPhoto }) {
  return (
    <a target="_blank" rel="noopener" href={photoPage(photo.id)}>
      {photoCredit(photo)}
    </a>
  );
}

function Enlarged({ photo }: { photo: SpeciesPhoto }) {
  return (
    <>
      {/* biome-ignore lint/performance/noImgElement: a shared or iNaturalist file, as is */}
      <img className={`${styles.whole} inteira`} src={photo.grande} alt="" />
      <p>
        Foto: <Credit photo={photo} />, pelo iNaturalist.
      </p>
      <button type="button" className={`${controls.quiet} quieto`} data-fechar="">
        Fechar
      </button>
    </>
  );
}

function Strip({ species: { sci, inat, pop }, group }: Props) {
  const sheet = useSheet();
  const [found, setFound] = useState<Found | null>(null);
  // A photo that fails first loses the larger size, and only then leaves the strip.
  const [plain, setPlain] = useState<ReadonlySet<number>>(new Set());
  const [gone, setGone] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => {
    let alive = true;
    loadPhotos({ sci, inat }).then((answer) => {
      if (alive) {
        setFound(answer);
      }
    });
    return () => {
      alive = false;
    };
  }, [sci, inat]);

  const photos = found?.photos ?? [];
  const onError = (photo: SpeciesPhoto) => {
    if (!photo.local && !plain.has(photo.id)) {
      setPlain((old) => new Set(old).add(photo.id));
    } else {
      setGone((old) => new Set(old).add(photo.id));
    }
  };
  return (
    <div
      className={`${styles.strip} fotos`}
      data-fotos=""
      data-n={photos.length ? photos.length - gone.size : undefined}
    >
      {photos.length === 0 && (
        <figure className={`${styles.empty} semfoto`}>
          <Eyes sci={sci} group={group} />
          <figcaption>
            {!found
              ? 'Procurando foto…'
              : found.failed
                ? 'Sem internet para buscar a foto agora.'
                : 'Não achei uma foto de uso livre desta espécie.'}
          </figcaption>
        </figure>
      )}
      {photos.map((photo, i) =>
        gone.has(photo.id) ? null : (
          <figure key={photo.id}>
            <button
              type="button"
              data-foto={i}
              aria-label="Ampliar a foto"
              onClick={() => sheet.open(<Enlarged photo={photo} />)}
            >
              {/* biome-ignore lint/performance/noImgElement: a shared or iNaturalist file, as is */}
              <img
                alt={`${pop || sci}, foto ${i + 1}`}
                loading={i ? 'lazy' : undefined}
                src={photo.media}
                srcSet={
                  photo.local
                    ? undefined
                    : plain.has(photo.id)
                      ? ''
                      : `${photo.media} 500w, ${photo.grande} 1024w`
                }
                sizes={photo.local ? undefined : '(max-width:560px) 92vw, 520px'}
                style={
                  {
                    '--focus-x': `${photo.foco[0] * 100}%`,
                    '--focus-y': `${photo.foco[1] * 100}%`,
                  } as CSSProperties
                }
                onError={() => onError(photo)}
              />
            </button>
            <figcaption>
              Foto: <Credit photo={photo} />
            </figcaption>
          </figure>
        ),
      )}
    </div>
  );
}
