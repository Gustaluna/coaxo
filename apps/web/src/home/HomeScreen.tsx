'use client';

// The first screen: #tela-ouvir of index.html, with estado(), exemplo() and the "Mais" of app.js.

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useAlbum } from '@/album/album-store';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import { isListening } from '@/lib/listening';
import { sharedUrl } from '@/lib/site-paths';
import { FoundList } from '@/listening/FoundList';
import { doubtOf } from '@/listening/found-rows';
import { LiveSpectrogram } from '@/listening/live-spectrogram';
import { type MoreChoice, MoreSheet } from '@/listening/MoreSheet';
import { pickSoundFile, receiveSoundFile } from '@/listening/pick-sound-file';
import {
  type Found,
  type ListeningState,
  onBlock,
  sessionRate,
  startListening,
  stopListening,
  useListening,
} from '@/listening/session';
import { volume } from '@/listening/wav';
import { onOpening } from '@/model/model-client';
import { openNameCheck } from '@/name-check/open-name-check';
import { photographSession } from '@/photo/photograph-session';
import { usePreferences } from '@/preferences/preferences';
import { clock, NOISE } from '@/records/record-text';
import { SAMPLE_RATE } from '@/songs/decode-sound';
import { openTeaching } from '@/teaching/open-teaching';
import { Forest } from './Forest';
import styles from './home.module.css';
import { TreeFrog } from './TreeFrog';
import { useFrogGaze } from './use-frog-gaze';

// The eyes of the button are closed while the model loads. The value changes only in the DOM:
// React never writes it again.
const CLOSED_EYES = { '--ar': -1 } as CSSProperties;

const STATES: Record<ListeningState['state'], string> = {
  loading: 'carregando',
  failed: 'carregando',
  stopped: 'parado',
  asking: 'pedindo',
  listening: 'ouvindo',
};

const LABELS: Partial<Record<ListeningState['state'], string>> = {
  listening: 'Parar',
  asking: 'Cancelar',
};

/** What is heard, or what is in the way of hearing. */
function foundHint(found: Found): string {
  const doubt = doubtOf(found);
  if (found.list.some((one) => one.cantando)) {
    return 'Cantando agora:';
  }
  if (doubt) {
    return doubt.length
      ? 'Tem anuro cantando, mas não dá para garantir qual. Pode ser:'
      : 'Tem anuro cantando, mas não reconheço qual.';
  }
  if (found.list.length) {
    return 'Ouvido até aqui:';
  }
  return (
    (found.noise && NOISE[found.noise]) || 'Ouvindo… deixe o celular parado, apontado para o som.'
  );
}

/** The drawing of the sound and the throat of the frog, fed by each block without redrawing. */
function useLiveSound(
  listening: boolean,
  canvas: React.RefObject<HTMLCanvasElement | null>,
  frog: React.RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!listening || !canvas.current) {
      return;
    }
    const drawing = new LiveSpectrogram(canvas.current);
    drawing.start(sessionRate());
    const stop = onBlock((block) => {
      drawing.receive(block);
      frog.current?.style.setProperty('--ar', volume(block).toFixed(2));
    });
    return () => {
      stop();
      drawing.stop();
      frog.current?.style.setProperty('--ar', '0');
    };
  }, [listening, canvas, frog]);
}

export function HomeScreen() {
  const { current, open } = useNavigation();
  const { open: openSheet, close: closeSheet } = useSheet();
  const toast = useToast();
  const { lugar } = usePreferences();
  const { state, seconds, found, withPhoto, session, photos, reason } = useListening();
  const frog = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const album = useAlbum();
  const [percent, setPercent] = useState<number | null>(null);
  const ready = state !== 'loading' && state !== 'failed';
  // The frog only looks around once there is a model, which marks the body.
  useFrogGaze(frog, () => current.tela !== 'ouvir' || !document.body.dataset.pronto);
  useLiveSound(state === 'listening', canvas, frog);

  // The eyes open as the model arrives.
  useEffect(
    () =>
      onOpening((part) => {
        if (part > 0 && !document.body.dataset.pronto) {
          setPercent(Math.round(part * 100));
          frog.current?.style.setProperty('--ar', String(part - 1));
        }
      }),
    [],
  );
  useEffect(() => {
    if (ready) {
      frog.current?.style.setProperty('--ar', '0');
    }
  }, [ready]);

  const example = async () => {
    try {
      const response = await fetch(sharedUrl('modelo/exemplo.mp3'));
      const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
      const sound = await context.decodeAudioData(await response.arrayBuffer());
      await startListening({ example: sound });
    } catch {
      toast('Não consegui abrir o exemplo. Confira a internet.');
    }
  };

  const choose = (choice: MoreChoice) => {
    // As the current app, these two leave the sheet open: who answers replaces what is in it.
    if (choice === 'conferir') {
      openNameCheck();
      return;
    }
    if (choice === 'ensinar') {
      openTeaching();
      return;
    }
    closeSheet();
    if (choice === 'abrir-arquivo') {
      pickSoundFile();
    } else if (choice === 'ouvir-exemplo') {
      example();
    } else {
      open('grupos');
    }
  };

  const hint = () => {
    if (state === 'failed') {
      return (
        <>
          {`Não consegui abrir o modelo (${reason}). Confira a internet e `}
          {/* biome-ignore lint/a11y/useValidAnchor: as in the current app, it reloads the page */}
          <a href="">tente de novo</a>.
        </>
      );
    }
    if (state === 'loading') {
      return percent === null
        ? 'Preparando o ouvido do app…'
        : `Preparando o ouvido do app: ${percent}%`;
    }
    if (state === 'listening') {
      return foundHint(found);
    }
    if (state === 'asking') {
      return 'Toque em “Permitir” para o app usar o microfone.';
    }
    return lugar
      ? 'Toque na perereca para ouvir. O som não sai do seu aparelho.'
      : 'Antes de ouvir, escolha o seu lugar lá em cima. Sem ele, o app erra mais.';
  };

  const label = LABELS[state] ?? 'Ouvir';
  return (
    <Screen name="ouvir" className={styles.home} data-estado={STATES[state]}>
      <Forest albumCount={album ? album.bySpecies.size : null}>
        <button
          ref={frog}
          type="button"
          className={`${styles.frog} sapo`}
          style={CLOSED_EYES}
          id="botao"
          disabled={!ready}
          aria-label={label}
          onClick={() => (isListening() ? stopListening() : startListening())}
        >
          <span className={`${styles.den} toca`}>
            <TreeFrog />
          </span>
          <span id="rotulo" className={styles.label}>
            {label}
          </span>
        </button>
      </Forest>
      <div className={`${styles.visor} visor`} hidden={state !== 'listening'}>
        <canvas ref={canvas} id="espectro" role="img" aria-label="Espectrograma do som ao vivo" />
        <span className={`${styles.hertz} hz`} style={{ '--f': 0.25 } as CSSProperties}>
          6 kHz
        </span>
        <span className={`${styles.hertz} hz`} style={{ '--f': 0.5 } as CSSProperties}>
          4
        </span>
        <span className={`${styles.hertz} hz`} style={{ '--f': 0.75 } as CSSProperties}>
          2
        </span>
        <span className={`${styles.clock} relogio`} id="relogio">
          {clock(seconds)}
        </span>
      </div>
      <div className={`${styles.invite} convite`}>
        <h1>Quem está cantando?</h1>
        <p id="dica">{hint()}</p>
        <button
          type="button"
          className={`${styles.learn} saber`}
          data-grupos=""
          onClick={() => open('grupos', { grupo: 'geral' })}
        >
          <span className={`${styles.dots} tres`} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          Sapo, rã ou perereca?
        </button>
      </div>
      <FoundList found={found} session={session} className={`${styles.found} achados`} />
      <button
        type="button"
        className={`${styles.corner} ${styles.left} ponta esquerda`}
        id="fotografar"
        hidden={!withPhoto}
        // Photographing while listening stops nothing.
        onClick={() => (isListening() ? photographSession() : open('foto'))}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h3.2l1.8-2.6h6L16.8 8H20v10.5H4z" />
          <circle cx="12" cy="13" r="3.4" />
        </svg>
        Foto
      </button>
      <button
        type="button"
        className={`${styles.corner} ${styles.right} ponta direita`}
        id="mais"
        onClick={() =>
          ready
            ? openSheet(<MoreSheet choose={choose} />)
            : toast('Espere um instante: o app ainda está abrindo.')
        }
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5.5" cy="12" r="1.3" />
          <circle cx="12" cy="12" r="1.3" />
          <circle cx="18.5" cy="12" r="1.3" />
        </svg>
        Mais
      </button>
      <div className={`${styles.sessionPhotos} fotos-da-sessao`} id="fotos-da-sessao">
        {photos.map((photo) => (
          <SessionPicture key={photo.file.size + photo.frame.x + photo.frame.y} file={photo.file} />
        ))}
      </div>
      <input
        type="file"
        id="arquivo"
        accept="audio/*,video/mp4,.m4a,.wav,.mp3,.ogg,.opus,.flac"
        hidden
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          event.target.value = '';
          if (chosen) {
            receiveSoundFile(chosen);
          }
        }}
      />
    </Screen>
  );
}

/** A photo kept with the recording under way (E9). */
function SessionPicture({ file }: { file: Blob }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const address = URL.createObjectURL(file);
    setUrl(address);
    return () => URL.revokeObjectURL(address);
  }, [file]);
  // biome-ignore lint/performance/noImgElement: a file of the device
  return url ? <img alt="Foto guardada" src={url} /> : null;
}
