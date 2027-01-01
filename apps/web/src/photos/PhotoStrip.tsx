'use client';

// The photos of abrirPagina() in pagina.js. First version: the photos with their credits.

import { useEffect, useState } from 'react';
import { Eyes } from '@/home/Eyes';
import { photoCredit, photoPage } from '@/lib/photo-credits';
import { loadPhotos, type SpeciesPhoto } from './species-photos';

export function PhotoStrip({
  species,
  group,
}: {
  species: { sci: string; inat?: number; pop?: string };
  group: string;
}) {
  const { sci, inat, pop } = species;
  const [photos, setPhotos] = useState<SpeciesPhoto[]>([]);
  useEffect(() => {
    let alive = true;
    loadPhotos({ sci, inat }).then((found) => {
      if (alive) {
        setPhotos(found.photos);
      }
    });
    return () => {
      alive = false;
    };
  }, [sci, inat]);
  return (
    <div className="fotos" data-fotos="">
      {photos.length === 0 && (
        <figure className="semfoto">
          <Eyes sci={sci} group={group} />
          <figcaption>Procurando foto…</figcaption>
        </figure>
      )}
      {photos.map((photo, i) => (
        <figure key={photo.id}>
          {/* biome-ignore lint/performance/noImgElement: a shared file of the current app */}
          <img alt={`${pop || sci}, foto ${i + 1}`} src={photo.media} width="100%" />
          <figcaption>
            Foto:{' '}
            <a target="_blank" rel="noopener" href={photoPage(photo.id)}>
              {photoCredit(photo)}
            </a>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
