// guardar() and guardarFotosDa() of app.js. The rule that comes before all: what the microphone
// caught is never thrown away because of a failure of ours.

import { changeAlbum } from '@/album/album-store';
import { countEncounters } from '@/album/count-encounters';
import { loadRuler, songChance } from '@/certainty/chance';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { noiseNames } from '@/model/model-client';
import { keepLoose, type OpenRecord } from '@/records/loose-records';
import { listEncounters } from '@/storage/read.ts';
import type { EncounterData, Finding, RecordData, RecordPhoto } from '@/storage/types.ts';
import { addPhoto, addRecord, changeRecord, replaceRecord } from '@/storage/write.ts';
import { showRecord, toast } from './bridge';
import type { Ended, SessionPhoto } from './session';
import { makeWav } from './wav';

const NO_ROOM = 'Sem espaço para guardar. Esta gravação vai sumir ao fechar.';
const NO_ROOM_FOR_PHOTO = 'Sem espaço para guardar a foto.';
// The certainty from which an encounter counts by itself: "provável" or more.
const COUNTS_FROM = 3;

type Named = Pick<RecordData, 'achados' | 'duvida' | 'anuro' | 'barulho'>;

/** What the decision says of the sound. If the sums fail, the sound is kept with no names. */
async function name({ decider }: Ended, species: AppSpecies[]): Promise<Named> {
  try {
    const noises = await noiseNames();
    const list = decider.list();
    const sci = (i: number) => (species[i] as AppSpecies).sci;
    const achados = list.map(
      (one): Finding => ({
        sci: sci(one.i),
        melhor: one.melhor,
        vezes: one.vezes,
        momentos: one.momentos,
        situacao: one.situacao,
        treinada: one.treinada,
        uma: !!species[one.i]?.ensinada?.uma,
        rivais: one.rivais.map(sci),
      }),
    );
    return {
      duvida: list.length ? [] : decider.guesses().map(sci),
      anuro: decider.hasFrog,
      barulho: decider.generalNoise(noises),
      achados,
    };
  } catch (error) {
    console.error(error);
    return { duvida: [], anuro: false, barulho: null, achados: [] };
  }
}

/** After the sound is safe: a photo that fails never stops it. */
async function storePhotos(photos: SessionPhoto[]): Promise<RecordPhoto[]> {
  const stored: RecordPhoto[] = [];
  for (const one of photos) {
    try {
      const picture = await createImageBitmap(one.file);
      const id = await addPhoto({
        corte: one.file,
        inteira: one.file,
        quadro: {
          x: one.frame.x / picture.width,
          y: one.frame.y / picture.height,
          z: one.frame.z,
        },
      });
      stored.push({ id });
      picture.close();
    } catch {
      toast(NO_ROOM_FOR_PHOTO);
    }
  }
  return stored;
}

/** Puts what is stored now in memory; the pages show it. */
async function refreshAlbum(): Promise<void> {
  try {
    const now = await listEncounters();
    changeAlbum(() => now);
  } catch (error) {
    console.error(error);
  }
}

/** null: no room, and the person was told. Does not count, keep loose nor open. */
export async function storeRecording({
  record,
  wav,
}: {
  record: RecordData;
  wav: Blob;
}): Promise<number | null> {
  try {
    return (await addRecord(record, wav)).id;
  } catch {
    toast(NO_ROOM);
    return null;
  }
}

/** Saves, or gives null: the record then lives only in memory. */
async function store(
  made: { record: RecordData; wav: Blob },
  joinTo: OpenRecord | undefined,
): Promise<number | null> {
  if (joinTo) {
    try {
      const { id } = await replaceRecord(joinTo.record.id, made.record, made.wav);
      await refreshAlbum();
      return id;
    } catch (error) {
      // The old one stays as it was, and the new one is stored on its own.
      console.error(error);
    }
  }
  return storeRecording(made);
}

async function count(id: number | string, ficha: RecordData, species: AppSpecies[]) {
  const ruler = await loadRuler().catch(() => null);
  const candidates = ficha.achados.flatMap((one): EncounterData[] => {
    const chance = songChance(one, ruler);
    return chance.grau >= COUNTS_FROM
      ? [
          {
            sci: one.sci,
            quando: ficha.quando,
            lugar: ficha.lugar,
            como: 'canto',
            situacao: one.situacao,
            certeza: { pct: chance.pct, texto: chance.texto },
            gravacao: id,
          },
        ]
      : [];
  });
  const counted = await countEncounters(candidates);
  if (counted.length) {
    const only = counted[0]?.sci as string;
    toast(
      counted.length === 1
        ? `Mais um encontro com ${species.find((one) => one.sci === only)?.pop || only} no seu álbum.`
        : `Mais ${counted.length} encontros no seu álbum.`,
    );
  }
}

/** The record and the sound of what was heard, with no photos. Stores nothing. */
export async function describeRecording(ended: Ended): Promise<{ record: RecordData; wav: Blob }> {
  const { sound, rate, when, place, origin, title } = ended;
  const species = await loadAppSpecies().catch((): AppSpecies[] => []);
  const { achados, duvida, anuro, barulho } = await name(ended, species);
  const record: RecordData = {
    quando: when,
    origem: origin,
    titulo: title,
    taxa: rate,
    duracao: sound.length / rate,
    lugar: place,
    duvida,
    anuro,
    barulho,
    conferir: null,
    achados,
    fotos: [],
  };
  return { record, wav: makeWav(sound, rate) };
}

/**
 * Stores what was heard, counts the encounters and shows the record. joinTo: a record that only
 * has a photo and gains its song. Gives the id: a number, or a text ("solta...") when it did not fit.
 */
export async function saveRecording(ended: Ended, joinTo?: OpenRecord): Promise<number | string> {
  const { origin, photos } = ended;
  const { record: ficha, wav } = await describeRecording(ended);
  ficha.fotos = [...(joinTo?.record.fotos ?? [])];
  const saved = await store({ record: ficha, wav }, joinTo);
  const id = saved ?? `solta${Date.now()}`;

  if (photos.length) {
    const added = await storePhotos(photos);
    ficha.fotos = [...ficha.fotos, ...added];
    if (saved !== null && added.length) {
      await changeRecord(saved, (now) => ({ ...now, fotos: ficha.fotos })).catch(() =>
        toast(NO_ROOM_FOR_PHOTO),
      );
    }
  }

  keepLoose({ record: { ...ficha, id }, sound: wav, photos: joinTo?.photos });
  if (origin === 'microfone') {
    const species = await loadAppSpecies().catch((): AppSpecies[] => []);
    await count(id, ficha, species).catch((error: unknown) => console.error(error));
  }
  showRecord(id);
  return id;
}
