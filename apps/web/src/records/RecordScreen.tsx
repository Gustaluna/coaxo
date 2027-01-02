'use client';

// abrir() of registro.js. Nothing is written: looking at a photo waits for E9.

import { useEffect, useMemo, useRef, useState } from 'react';
import { refreshAlbum, useAlbum } from '@/album/album-store';
import { loadRuler, type Ruler } from '@/certainty/chance';
import { type RecordReading, readWholeRecord } from '@/certainty/read-record';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { saveRecording } from '@/listening/save-recording';
import { startListening } from '@/listening/session';
import { readPhoto, readRecord, readSound } from '@/storage/read.ts';
import controls from '@/styles/controls.module.css';
import { openTeaching } from '@/teaching/open-teaching';
import { type OpenRecord, readLoose } from './loose-records';
import { BackButton, RecordBody } from './RecordBody';
import styles from './record.module.css';
import { teachingOf } from './teaching-sound';
import { useSong } from './use-song';

const GONE = 'Este registro não está mais no aparelho.';
const LOOKING = 'Olhando a foto…';
const NOT_LOOKED = 'Não consegui olhar a foto agora. Ela ficou guardada com a gravação.';

type Data = {
  record: OpenRecord['record'];
  sound: Blob | null;
  photos?: OpenRecord['photos'];
  reading: RecordReading;
  species: Map<string, AppSpecies>;
  ruler: Ruler | null;
};
type State = { step: 'opening' | 'gone' | 'looking' } | ({ step: 'ready' } & Data);

/** pegar(): the last ones from memory, the others from the database. */
async function take(id: number | string): Promise<OpenRecord | null> {
  const loose = readLoose(id);
  if (loose) {
    return loose;
  }
  if (typeof id !== 'number') {
    return null;
  }
  const record = await readRecord(id).catch(() => undefined);
  const sound = record?.duracao ? await readSound(id).catch(() => undefined) : undefined;
  return record ? { record, sound: sound ?? null } : null;
}

/** The record, what it says and what is needed to show it; null when it is not there. */
async function open(id: number | string, looking: () => void): Promise<Data | null> {
  const taken = await take(id);
  if (!taken || (taken.record.duracao && !taken.sound)) {
    return null;
  }
  const { record, sound, photos } = taken;
  // Without the model of the photos (E9), one not looked at yet is left out, as when it fails.
  const looked = record.fotos?.filter((photo) => photo.olhar) ?? [];
  if (looked.length < (record.fotos?.length ?? 0)) {
    looking();
  }
  const list = await loadAppSpecies();
  const species = new Map(list.map((one) => [one.sci, one]));
  const achados = (record.achados ?? []).filter((one) => species.has(one.sci));
  const [reading, ruler] = await Promise.all([
    readWholeRecord({ ...record, achados, fotos: looked }),
    loadRuler().catch(() => null),
    refreshAlbum(),
  ]);
  return { record, sound, photos, reading, species, ruler };
}

/** The addresses of the framed photos; all given back on leaving. */
function usePhotos(reading: RecordReading | null) {
  const [photos, setPhotos] = useState<(string | undefined)[]>([]);
  const addresses = useRef<string[]>([]);
  const address = useMemo(
    () => (file: Blob) => {
      const url = URL.createObjectURL(file);
      addresses.current.push(url);
      return url;
    },
    [],
  );

  useEffect(
    () => () => {
      for (const url of addresses.current) {
        URL.revokeObjectURL(url);
      }
      addresses.current = [];
    },
    [],
  );

  useEffect(() => {
    let alive = true;
    reading?.fotos.forEach((photo, i) => {
      readPhoto(Number(photo.id)).then(
        (file) => {
          if (file && alive) {
            const url = address(file.corte);
            setPhotos((old) => Object.assign([...old], { [i]: url }));
          }
        },
        () => undefined,
      );
    });
    return () => {
      alive = false;
    };
  }, [reading, address]);

  return { photos, address };
}

/** One visit to one record: it is taken apart on leaving, which stops the sound. */
function Visit({ id }: { id: number | string }) {
  const { back, open: go } = useNavigation();
  const { open: openSheet } = useSheet();
  const toast = useToast();
  const album = useAlbum();
  const [state, setState] = useState<State>({ step: 'opening' });
  const top = useRef<HTMLSpanElement>(null);
  const ready = state.step === 'ready' ? state : null;
  const song = useSong(
    ready?.sound ?? null,
    ready?.record.taxa ?? 32000,
    ready?.record.duracao ?? 0,
  );
  const { photos, address } = usePhotos(ready?.reading ?? null);
  const alive = useRef(true);
  const later = () => toast(NOT_MIGRATED_MESSAGE);

  useEffect(() => {
    let current = true;
    alive.current = true;
    const section = top.current?.closest('section');
    if (section) {
      section.scrollTop = 0;
    }
    open(id, () => {
      if (current) {
        setState({ step: 'looking' });
        toast(NOT_LOOKED);
      }
    }).then(
      (data) => {
        if (current) {
          setState(data ? { step: 'ready', ...data } : { step: 'gone' });
        }
      },
      (error: unknown) => console.error(error),
    );
    return () => {
      current = false;
      alive.current = false;
    };
  }, [id, toast]);

  return (
    <>
      {/* Only to find the <section> that scrolls; hidden, so it takes no room. */}
      <span ref={top} hidden />
      {state.step === 'gone' && (
        <>
          <BackButton back={back} />
          <p>{GONE}</p>
        </>
      )}
      {state.step === 'looking' && (
        <>
          <BackButton back={back} />
          <p className={`${controls.soft} suave`} data-olhando="">
            {LOOKING}
          </p>
        </>
      )}
      {ready && album && (
        <RecordBody
          record={ready.record}
          reading={ready.reading}
          species={ready.species}
          ruler={ready.ruler}
          encounters={album.encounters}
          photos={photos}
          song={song}
          actions={{
            back,
            openSpecies: (sci) => go('especie', { sci }),
            openSticker: (sci) => go('figurinha', { sci }),
            paste: later,
            compare: later,
            download: later,
            remove: later,
            adjustPhoto: later,
            confirmFrog: later,
            addPhoto: later,
            teach: () => {
              const { record, sound } = ready;
              if (!sound) {
                return;
              }
              song.pause();
              teachingOf(record, sound).then(
                ([sci, heard]) => {
                  if (alive.current) {
                    openTeaching(sci, heard);
                  }
                },
                (error: unknown) => console.error(error),
              );
            },
            // gravarCom(): back to the first screen, already listening.
            recordSong: () => {
              const { record, sound, photos: kept } = ready;
              go('ouvir', {}, true);
              startListening({
                finish: async (ended) => {
                  await saveRecording(ended, { record, sound, photos: kept });
                },
              });
            },
            toggle: () => {
              song.toggle().catch(() => toast('Não consegui tocar o som.'));
            },
            showPhoto: (index) => {
              const photo = ready.reading.fotos[index];
              if (!photo) {
                return;
              }
              readPhoto(Number(photo.id)).then(
                (file) => {
                  if (file && alive.current) {
                    openSheet(
                      <>
                        {/* biome-ignore lint/performance/noImgElement: a file of the device */}
                        <img
                          className={`${styles.whole} inteira`}
                          src={address(file.inteira)}
                          alt="Sua foto"
                        />
                        <button
                          type="button"
                          className={`${controls.quiet} quieto`}
                          data-fechar=""
                          style={{ justifySelf: 'start' }}
                        >
                          Fechar
                        </button>
                      </>,
                    );
                  }
                },
                () => undefined,
              );
            },
          }}
        />
      )}
    </>
  );
}

export function RecordScreen() {
  const { current, visit } = useNavigation();
  return (
    <Screen name="gravacao" className={styles.screen}>
      {current.tela === 'gravacao' && <Visit key={visit} id={current.id as number | string} />}
    </Screen>
  );
}
