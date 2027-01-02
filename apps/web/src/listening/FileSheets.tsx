'use client';

// The sheets of the microphone and of a sound file, as app.js writes them.

import { useLayoutEffect, useSyncExternalStore } from 'react';
import controls from '@/styles/controls.module.css';

const SOLID = `${controls.solid} cheio`;
const SOFT = `${controls.soft} suave`;

const ok = (
  <button type="button" className={SOLID} data-fechar="">
    Entendi
  </button>
);

const MICROPHONE_ERRORS: Record<string, string> = {
  NotAllowedError:
    'O navegador não deu permissão. Toque no cadeado ao lado do endereço, libere o microfone e tente de novo.',
  NotFoundError: 'Não encontrei um microfone neste aparelho.',
  NotReadableError: 'Outro app está usando o microfone. Feche esse app e tente de novo.',
};

/** semMicrofone() of app.js. */
export function MicrophoneSheet({ error }: { error: unknown }) {
  const { name, message } = (error ?? {}) as Partial<Error>;
  return (
    <>
      <h2>O microfone não abriu</h2>
      <p>
        {MICROPHONE_ERRORS[name as string] || `Algo falhou ao abrir o som (${message || name}).`}
      </p>
      <p className={SOFT}>
        Se você abriu este endereço por dentro de outro app, abra no Chrome: lá o microfone
        funciona. Você também pode usar “Abrir uma gravação”.
      </p>
      {ok}
    </>
  );
}

/** minutes: null when the browser cannot tell how long the file is. */
export function TooLongSheet({ minutes }: { minutes: number | null }) {
  const size = minutes === null ? 'O arquivo é muito grande' : `Ele tem ${minutes} minutos`;
  return (
    <>
      <h2>Esse som é longo demais</h2>
      <p>
        {`${size}, e o celular não aguenta abrir tudo de uma vez. Corte o trecho com o canto, com até 15 minutos, e abra de novo.`}
      </p>
      {ok}
    </>
  );
}

let done = 0;
const listeners = new Set<() => void>();

/** From 0 to 1: how much of the file was heard. */
export function setFileProgress(value: number): void {
  done = value;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The sheet closing is the person giving up. As in the current app (10.4), an event that arrives
 * with the sheet open is the late "close" of the sheet shown before, not ours.
 */
export function watchCancel(dialog: HTMLDialogElement, onCancel: () => void): () => void {
  const closed = () => {
    if (!dialog.open) {
      onCancel();
    }
  };
  dialog.addEventListener('close', closed);
  return () => dialog.removeEventListener('close', closed);
}

type FileSheetProps = {
  name: string;
  onCancel(): void;
  /**
   * Gives the bar once it is drawn. Out of the page, this content gave way to another sheet, which
   * is giving up too: a "close" may arrive only with the other one already open.
   */
  onShown(bar: Element): void;
};

export function FileSheet({ name, onCancel, onShown }: FileSheetProps) {
  const value = useSyncExternalStore(
    subscribe,
    () => done,
    () => 0,
  );
  // Within the drawing itself: a passive effect runs a task later, and the sheet, already on the
  // screen, may be closed before anyone is listening.
  useLayoutEffect(() => {
    const dialog = document.getElementById('folha') as HTMLDialogElement | null;
    return dialog ? watchCancel(dialog, onCancel) : undefined;
  }, [onCancel]);
  return (
    <>
      <h2>Ouvindo o arquivo</h2>
      <p>{name}</p>
      <progress
        ref={(bar) => {
          if (bar) {
            onShown(bar);
          }
        }}
        id="andamento"
        className={controls.progress}
        max={1}
        value={value}
        style={{ width: '100%' }}
      />
      <button type="button" className={`${controls.quiet} quieto`} data-fechar="">
        Cancelar
      </button>
    </>
  );
}
