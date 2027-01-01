'use client';

// folha() of app.js and the <dialog> of index.html.

import {
  createContext,
  Fragment,
  type ReactNode,
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import styles from './frame.module.css';

type Sheet = { open(content: ReactNode): void; close(): void };
/** The content stays after closing, as the innerHTML of the current app; serial renews it. */
type View = { content: ReactNode; serial: number; open: boolean };
type SheetState = Sheet & {
  view: View;
  dialog: RefObject<HTMLDialogElement | null>;
  closed(): void;
};

const SheetContext = createContext<SheetState | null>(null);

export function SheetProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>({ content: null, serial: 0, open: false });
  const dialog = useRef<HTMLDialogElement>(null);
  const actions = useMemo(() => {
    const closed = () => setView((old) => (old.open ? { ...old, open: false } : old));
    return {
      open(content: ReactNode) {
        setView((old) => ({ content, serial: old.serial + 1, open: true }));
      },
      close() {
        // At once, so the focus returns to its button before a screen change hides it.
        dialog.current?.close();
        closed();
      },
      closed,
    };
  }, []);
  const value = useMemo(() => ({ ...actions, view, dialog }), [actions, view]);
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
  const { view, dialog, close, closed } = useSheetState();
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) {
      return;
    }
    if (!view.open) {
      element.close();
      return;
    }
    if (!element.open) {
      element.showModal();
    }
    // New content starts at the top.
    element.scrollTop = 0;
  }, [view, dialog]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a modal dialog
    <dialog
      ref={dialog}
      id="folha"
      className={styles.sheet}
      onClose={() => {
        // The event arrives late: the sheet may already be open again with something else.
        if (!dialog.current?.open) {
          closed();
        }
      }}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target === dialog.current || target.closest('[data-fechar]')) {
          close();
        }
      }}
    >
      <div id="conteudo-folha" className={styles.sheetContent}>
        <Fragment key={view.serial}>{view.content}</Fragment>
      </div>
    </dialog>
  );
}
