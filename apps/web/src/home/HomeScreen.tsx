'use client';

// The first screen: #tela-ouvir of index.html, as it stays while the model loads. Listening, the
// spectrogram and "Mais" come with E8 and E9.

import { type CSSProperties, useRef } from 'react';
import { useAlbum } from '@/album/album-store';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useToast } from '@/frame/toast';
import { Forest } from './Forest';
import styles from './home.module.css';
import { TreeFrog } from './TreeFrog';
import { useFrogGaze } from './use-frog-gaze';

// The eyes of the button are closed while the model loads.
const CLOSED_EYES = { '--ar': -1 } as CSSProperties;

export function HomeScreen() {
  const { current, open } = useNavigation();
  const toast = useToast();
  const frog = useRef<HTMLButtonElement>(null);
  const album = useAlbum();
  // The frog only looks around once there is a model, which marks the body (E8).
  useFrogGaze(frog, () => current.tela !== 'ouvir' || !document.body.dataset.pronto);
  return (
    <Screen name="ouvir" className={styles.home} data-estado="carregando">
      <Forest albumCount={album ? album.bySpecies.size : null}>
        <button
          ref={frog}
          type="button"
          className={`${styles.frog} sapo`}
          style={CLOSED_EYES}
          id="botao"
          disabled
          aria-label="Ouvir"
        >
          <span className={`${styles.den} toca`}>
            <TreeFrog />
          </span>
          <span id="rotulo" className={styles.label}>
            Ouvir
          </span>
        </button>
      </Forest>
      <div className={`${styles.visor} visor`} hidden>
        <canvas id="espectro" role="img" aria-label="Espectrograma do som ao vivo" />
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
          0:00
        </span>
      </div>
      <div className={`${styles.invite} convite`}>
        <h1>Quem está cantando?</h1>
        <p id="dica">Preparando o ouvido do app…</p>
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
      <ol className={`${styles.found} achados`} id="achados" aria-live="polite" />
      <button
        type="button"
        className={`${styles.corner} ${styles.left} ponta esquerda`}
        id="fotografar"
        onClick={() => open('foto')}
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
        onClick={() => toast('Espere um instante: o app ainda está abrindo.')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5.5" cy="12" r="1.3" />
          <circle cx="12" cy="12" r="1.3" />
          <circle cx="18.5" cy="12" r="1.3" />
        </svg>
        Mais
      </button>
      <div className={`${styles.sessionPhotos} fotos-da-sessao`} id="fotos-da-sessao" />
      <input
        type="file"
        id="arquivo"
        accept="audio/*,video/mp4,.m4a,.wav,.mp3,.ogg,.opus,.flac"
        hidden
      />
    </Screen>
  );
}
