'use client';

// First version, made by P1: texts and buttons of index.html, without the forest.

import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { useToast } from '@/frame/toast';
import { Forest } from './Forest';
import styles from './home.module.css';
import { TreeFrog } from './TreeFrog';

export function HomeScreen() {
  const { open } = useNavigation();
  const toast = useToast();
  return (
    <Screen name="ouvir" className={styles.home} data-estado="carregando">
      <Forest albumCount={0}>
        <button
          type="button"
          className={`${styles.frog} sapo`}
          id="botao"
          disabled
          aria-label="Ouvir"
        >
          <span className="toca">
            <TreeFrog />
          </span>
          <span id="rotulo">Ouvir</span>
        </button>
      </Forest>
      <div className={`${styles.invite} convite`}>
        <h1>Quem está cantando?</h1>
        <p id="dica">Preparando o ouvido do app…</p>
        <button type="button" className="saber" data-grupos="" onClick={() => open('grupos')}>
          <span className="tres" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          Sapo, rã ou perereca?
        </button>
      </div>
      <ol className="achados" id="achados" aria-live="polite" />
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
      <div className="fotos-da-sessao" id="fotos-da-sessao" />
      <input
        type="file"
        id="arquivo"
        accept="audio/*,video/mp4,.m4a,.wav,.mp3,.ogg,.opus,.flac"
        hidden
      />
    </Screen>
  );
}
