'use client';

// The two buttons at the top. Place and settings arrive in E3.

import styles from './frame.module.css';
import { NOT_MIGRATED_MESSAGE } from './NotMigrated';
import { useToast } from './toast';

export function HeaderActions() {
  const toast = useToast();
  return (
    <>
      <button
        type="button"
        className={`${styles.place} lugar`}
        id="abrir-lugar"
        // No place chosen: the current app lights the button up, and E2 has no way to choose.
        data-falta=""
        onClick={() => toast(NOT_MIGRATED_MESSAGE)}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" />
          <circle cx="10" cy="8" r="1.8" />
        </svg>
        <span id="nome-lugar">Escolher lugar</span>
      </button>
      <button
        type="button"
        className={`${styles.iconButton} icone`}
        id="abrir-ajustes"
        aria-label="Ajustes"
        onClick={() => toast(NOT_MIGRATED_MESSAGE)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
          <circle cx="15" cy="8" r="2" />
          <circle cx="9" cy="16" r="2" />
        </svg>
      </button>
    </>
  );
}
