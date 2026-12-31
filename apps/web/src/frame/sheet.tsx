'use client';

// First version, made by P1: the frame (P2) finishes it.

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import styles from './frame.module.css';

type Sheet = { open(content: ReactNode): void; close(): void };
type SheetState = Sheet & { content: ReactNode };

const SheetContext = createContext<SheetState | null>(null);

export function SheetProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ReactNode>(null);
  const actions = useMemo(
    () => ({ open: (next: ReactNode) => setContent(next), close: () => setContent(null) }),
    [],
  );
  const value = useMemo(() => ({ ...actions, content }), [actions, content]);
  return <SheetContext value={value}>{children}</SheetContext>;
}

function useSheetState(): SheetState {
  const state = useContext(SheetContext);
  if (!state) {
    throw new Error('useSheet needs the SheetProvider of AppFrame');
  }
  return state;
}

/** The sheet that rises from the bottom: open shows content in it, close hides it. */
export function useSheet(): Sheet {
  const { open, close } = useSheetState();
  return useMemo(() => ({ open, close }), [open, close]);
}

/** The <dialog> itself. It has no label, as in the current app. */
export function SheetDialog() {
  const { content, close } = useSheetState();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) {
      return;
    }
    if (content === null) {
      element.close();
    } else {
      if (!element.open) {
        element.showModal();
      }
      element.scrollTop = 0;
    }
  }, [content]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a modal dialog
    <dialog
      ref={dialog}
      id="folha"
      className={styles.sheet}
      onClose={close}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target === dialog.current || target.closest('[data-fechar]')) {
          close();
        }
      }}
    >
      <div id="conteudo-folha" className={styles.sheetContent}>
        {content}
      </div>
    </dialog>
  );
}
