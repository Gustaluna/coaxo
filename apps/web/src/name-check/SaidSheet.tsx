'use client';

// folhaDito() of app.js, what its two buttons start, and the "Ainda não dá" of soConferir().

import type { AppSpecies } from '@/lib/app-species';
import { closeSheet } from '@/listening/bridge';
import { pickSoundFile } from '@/listening/pick-sound-file';
import { startListening } from '@/listening/session';
import { analyzeFile } from '@/listening/sound-file';
import controls from '@/styles/controls.module.css';
import { finishCheck } from './finish-check';
import type { Said } from './judge';
import styles from './name-check.module.css';

const SOLID = `${controls.solid} cheio`;
const INTRO = `${controls.soft} ${styles.intro} suave`;

/** One species is called by its name in the app; several, by the words that were typed. */
export function saidOf(ids: number[], typed: string, species: AppSpecies[]): Said {
  const only = species[ids[0] as number] as AppSpecies;
  return { ids, text: ids.length > 1 ? typed : only.pop || only.sci };
}

/** Listens with no place, as a video may come from anywhere, and with no photo. */
export function checkListening(said: Said): void {
  closeSheet();
  startListening({ withPlace: false, withPhoto: false, finish: finishCheck(said) }).catch(
    (error: unknown) => console.error(error),
  );
}

/** The sheet stays until a file is chosen: giving up the chooser changes nothing. */
export function checkFile(said: Said): void {
  pickSoundFile((file) => {
    analyzeFile(file, { withPlace: false, finish: finishCheck(said) }).catch((error: unknown) =>
      console.error(error),
    );
  });
}

export function SaidSheet({ said, species }: { said: Said; species: AppSpecies[] }) {
  const only = species[said.ids[0] as number] as AppSpecies;
  // One text when the name is plain words, as in the current app.
  const plain = said.ids.length > 1 ? `qualquer “${said.text}”` : only.pop;
  return (
    <>
      <div>
        <h2>
          {plain ? (
            `Conferir ${plain}`
          ) : (
            <>
              Conferir <i>{only.sci}</i>
            </>
          )}
        </h2>
        <p className={INTRO}>
          Toque o vídeo em outro aparelho, com volume alto, bem perto deste celular. Uns 20 segundos
          de canto já bastam.
        </p>
      </div>
      <button
        type="button"
        className={SOLID}
        data-conferir-ouvir=""
        onClick={() => checkListening(said)}
      >
        Ouvir agora
      </button>
      <button
        type="button"
        className={`${controls.quiet} quieto`}
        data-conferir-arquivo=""
        onClick={() => checkFile(said)}
      >
        Abrir um arquivo de som
      </button>
    </>
  );
}

/** A species the app does not know by song. */
export function NotYetSheet({ sci }: { sci: string }) {
  return (
    <>
      <h2>Ainda não dá</h2>
      <p>
        O app ainda não conhece o canto de <i>{sci}</i>, então não tem como conferir. Compare de
        ouvido com os cantos de referência, na página da espécie.
      </p>
      <button type="button" className={SOLID} data-fechar="">
        Entendi
      </button>
    </>
  );
}
