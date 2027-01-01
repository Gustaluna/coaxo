'use client';

// abrirFigurinha() of album.js: made again at each visit, from the top.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useToast } from '@/frame/toast';
import { loadAppSpecies } from '@/lib/app-species';
import { loadWorld } from '@/lib/world';
import { cancelMap, drawMap } from '@/map/draw-map';
import controls from '@/styles/controls.module.css';
import { refreshAlbum } from './album-store';
import { historyOf, toSticker } from './collection';
import { type StickerModel, StickerPage } from './StickerPage';
import { loadStickerPhoto, type PhotoSource } from './sticker-photo';

type Visit = { visit: number; sci: string };
type Loaded = { visit: number; model: StickerModel; credit: PhotoSource | null };

async function loadModel(sci: string): Promise<[StickerModel, Promise<PhotoSource | null>]> {
  const [album, species] = await Promise.all([refreshAlbum(), loadAppSpecies()]);
  const card = species.find((one) => one.sci === sci);
  const sources = { album, species: new Map(card ? [[sci, card]] : []) };
  const list = album.bySpecies.get(sci);
  const model: StickerModel = {
    sticker: toSticker({ sci }, sources),
    recognized: !!card,
    history: list ? historyOf(list) : null,
  };
  const credit = list
    ? loadStickerPhoto(sci, card, list).then((photo) => {
        // Only its credit is wanted here: the sticker loads the photo by itself.
        if (photo?.mine) {
          URL.revokeObjectURL(photo.url);
        }
        return photo?.source ?? null;
      })
    : Promise.resolve(null);
  return [model, credit];
}

export function StickerScreen() {
  const { current, visit, back, open } = useNavigation();
  const toast = useToast();
  const [built, setBuilt] = useState<Visit | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  if (current.tela === 'figurinha' && built?.visit !== visit) {
    setBuilt({ visit, sci: current.sci as string });
  }
  const ready = loaded && loaded.visit === built?.visit ? loaded : null;

  useLayoutEffect(() => {
    const section = anchor.current?.closest('section');
    if (built && section) {
      section.scrollTop = 0;
    }
  }, [built]);

  useEffect(() => {
    if (!built) {
      return;
    }
    let alive = true;
    loadModel(built.sci)
      .then(async ([model, credit]) => {
        if (!alive) {
          return;
        }
        setLoaded({ visit: built.visit, model, credit: null });
        const source = await credit;
        if (alive && source) {
          setLoaded({ visit: built.visit, model, credit: source });
        }
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      alive = false;
    };
  }, [built]);

  const model = ready?.model;
  useEffect(() => {
    const element = canvas.current;
    const points = model?.history?.points;
    if (!element || !model || !points) {
      return;
    }
    let alive = true;
    const { sci } = model.sticker;
    loadWorld()
      .then((world) => {
        const row = world.especies.find((one) => one[0] === sci);
        if (alive) {
          return drawMap(element, {
            sci,
            countries: row ? row[3].split(',').filter(Boolean) : [],
            found: points,
            online: false,
          });
        }
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      alive = false;
      cancelMap(element);
    };
  }, [model]);

  const later = () => toast(NOT_MIGRATED_MESSAGE);

  return (
    <Screen name="figurinha">
      <span ref={anchor} hidden />
      <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
        ‹ Voltar
      </button>
      {ready && (
        <StickerPage
          key={ready.visit}
          model={ready.model}
          credit={ready.credit}
          map={canvas}
          actions={{
            openSticker: () => open('figurinha', { sci: ready.model.sticker.sci }),
            openSpecies: () => open('especie', { sci: ready.model.sticker.sci }),
            openRecord: (id) => open('gravacao', { id }),
            changePhoto: later,
            remove: later,
            note: later,
          }}
        />
      )}
    </Screen>
  );
}
