'use client';

// "Importar um álbum". The sheet, the buttons and the tone of album-export-ui.js. It is loaded
// only when asked for, as the export of the current app.

import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { reloadAlbum } from '@/album/album-store';
import { useNavigation } from '@/frame/navigation';
import { useToast } from '@/frame/toast';
import controls from '@/styles/controls.module.css';
import { applyBackup, readCurrent } from './apply';
import './import.tokens.css';
import styles from './import.module.css';
import * as texts from './import-texts';
import { bringsNothing, type MergePlan, planMerge } from './merge-plan';
import { BackupError, type ValidBackup, validateBackup } from './validate';

type Found = { backup: ValidBackup; plan: MergePlan };
type Step =
  | { name: 'choose' }
  | { name: 'checking' }
  | ({ name: 'review' } & Found)
  | { name: 'saving' }
  | { name: 'done'; backup: ValidBackup; summary: Awaited<ReturnType<typeof applyBackup>> }
  | { name: 'failed'; message: string };

const quiet = `${controls.quiet} quieto`;
const solid = `${controls.solid} cheio`;
const soft = `${controls.soft} suave`;

// The screens that read the database only when they are shown.
const READ_AT_EACH_VISIT = new Set(['gravacoes', 'gravacao', 'album', 'figurinha']);

function Close({ label = 'Fechar' }: { label?: string }) {
  return (
    <button type="button" className={quiet} data-fechar="">
      {label}
    </button>
  );
}

function Lines({ items }: { items: string[] }) {
  return (
    <div>
      {items.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

const Names = ({ species }: { species: string[] }) =>
  species.map((sci, i) => (
    <Fragment key={sci}>
      {i > 0 && (i === species.length - 1 ? ' e ' : ', ')}
      <i>{sci}</i>
    </Fragment>
  ));

const alert = `${styles.alert} alerta`;

function Warnings({
  backup,
  summary,
}: {
  backup: ValidBackup;
  summary: Pick<MergePlan, 'lessonsLeftOut' | 'waiting'>;
}): ReactNode {
  const { before, one, many, after } = texts.LEFT_OUT_LESSONS;
  const { lessonsLeftOut: leftOut, waiting } = summary;
  return (
    <>
      {texts.notices(backup).map((notice) => (
        <p key={notice} className={alert}>
          {notice}
        </p>
      ))}
      {waiting.photos > 0 && <p className={alert}>{texts.splitPhotosText(waiting.photos)}</p>}
      {waiting.species.length > 0 && (
        <p className={alert}>
          {texts.HELD_LESSONS.before}
          <Names species={waiting.species} />
          {texts.HELD_LESSONS.after}
        </p>
      )}
      {leftOut.length > 0 && (
        <p className={alert}>
          {before}
          <Names species={leftOut} />
          {leftOut.length === 1 ? one : many}
          {after}
        </p>
      )}
    </>
  );
}

function Review({ backup, plan, onImport }: Found & { onImport(): void }): ReactNode {
  const nothing = bringsNothing(plan);
  const waits =
    plan.waiting.photos > 0 ||
    plan.waiting.species.length > 0 ||
    plan.lessonsLeftOut.length > 0 ||
    Object.keys(backup.leftOut).length > 0;
  const items = texts.contentLines(backup, plan.counts);
  const choices = plan.counts.covers.added > 0 || Object.keys(plan.preferences).length > 0;
  return (
    <>
      <h2>O que há no arquivo</h2>
      <p className={soft}>{texts.copyDate(backup.createdAt)}</p>
      {nothing ? (
        <p>{waits ? texts.NOTHING_NEW_NOW : texts.NOTHING_NEW}</p>
      ) : (
        <>
          <Lines items={items.length || !plan.counts.covers.total ? items : [texts.ONLY_COVERS]} />
          {choices && <p className={soft}>{texts.ALSO_CHOICES}</p>}
        </>
      )}
      <Warnings backup={backup} summary={plan} />
      {!nothing && (
        <button type="button" className={solid} data-confirmar="" onClick={onImport}>
          Importar
        </button>
      )}
      <Close />
    </>
  );
}

export function ImportSheet(): ReactNode {
  const toast = useToast();
  const { current, open } = useNavigation();
  const [step, setStep] = useState<Step>({ name: 'choose' });
  const [done, setDone] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const reading = useRef<AbortController | null>(null);
  const saving = useRef(false);
  const gone = useRef(false);
  const screen = useRef(current);
  screen.current = current;

  // Closing the sheet stops everything but the writing, which is one transaction.
  useEffect(() => {
    gone.current = false;
    const dialog = root.current?.closest('dialog');
    const onClose = () => {
      // The event arrives late: the sheet may have been opened again.
      if (!dialog?.open) {
        gone.current = true;
        reading.current?.abort();
      }
    };
    dialog?.addEventListener('close', onClose);
    return () => {
      dialog?.removeEventListener('close', onClose);
      gone.current = true;
      reading.current?.abort();
    };
  }, []);

  // `gone` follows the close event, which comes after the dialog has closed: ask the dialog too.
  const hidden = () => gone.current || !root.current?.closest('dialog')?.open;

  const show = (next: Step) => {
    setStep(next);
    root.current?.closest('dialog')?.scrollTo({ top: 0 });
  };

  const failure = (error: unknown, parts: number): string => {
    if (error instanceof BackupError) {
      return texts.reasonText(error.reason);
    }
    console.error(error);
    return (error as DOMException | null)?.name === 'QuotaExceededError'
      ? texts.noSpaceText(parts)
      : texts.FAILED;
  };

  const check = async (files: File[]) => {
    if (!files.length) {
      return;
    }
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    const { signal } = controller;
    setDone(0);
    show({ name: 'checking' });
    try {
      const backup = await validateBackup(files, { signal, onProgress: setDone });
      const plan = planMerge(backup, await readCurrent(backup));
      // A late answer never draws over a sheet the person already left.
      if (!signal.aborted) {
        show({ name: 'review', backup, plan });
      }
    } catch (error) {
      if (!signal.aborted) {
        show({ name: 'failed', message: failure(error, files.length) });
      }
    }
  };

  /** What is on the screen and on the memory follows what is now in the database. */
  const refresh = async (before: string) => {
    await reloadAlbum();
    const now = screen.current;
    if (now.tela === before && READ_AT_EACH_VISIT.has(now.tela)) {
      open(now.tela, { ...now }, true);
    }
  };

  const save = async (backup: ValidBackup) => {
    if (saving.current) {
      return;
    }
    saving.current = true;
    show({ name: 'saving' });
    try {
      const summary = await applyBackup(backup);
      // The album is saved: failing to draw it again is not a failure of the import.
      await refresh(screen.current.tela).catch(console.error);
      if (hidden()) {
        toast(texts.IMPORTED);
      } else {
        show({ name: 'done', backup, summary });
      }
    } catch (error) {
      const message = failure(error, backup.parts.present.length);
      if (hidden()) {
        toast(message);
      } else {
        show({ name: 'failed', message });
      }
    } finally {
      saving.current = false;
    }
  };

  const draw = (): ReactNode => {
    switch (step.name) {
      case 'choose':
        return (
          <>
            <h2>{texts.TITLE}</h2>
            <p>{texts.INTRO}</p>
            <p className={soft}>{texts.SAME_BROWSER}</p>
            <p className={soft}>{texts.TRUST}</p>
            <input
              ref={input}
              type="file"
              accept=".zip,application/zip"
              multiple
              hidden
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                // The same file can be chosen again.
                event.target.value = '';
                check(files);
              }}
            />
            <button
              type="button"
              className={solid}
              data-escolher=""
              onClick={() => input.current?.click()}
            >
              {texts.CHOOSE}
            </button>
            <p className={soft}>{texts.ALL_PARTS}</p>
            <Close />
          </>
        );
      case 'checking':
        return (
          <>
            <h2>Conferindo o arquivo</h2>
            <progress
              className={`${controls.progress} ${styles.bar}`}
              max={1}
              value={done}
              aria-label="Conferindo o arquivo"
            />
            <Close label="Cancelar" />
          </>
        );
      case 'review':
        return <Review {...step} onImport={() => save(step.backup)} />;
      case 'saving':
        return (
          <>
            <h2>Importando</h2>
            <p>Deixe esta tela aberta.</p>
            <progress className={`${controls.progress} ${styles.bar}`} aria-label="Importando" />
          </>
        );
      case 'done': {
        const { backup, summary } = step;
        const entered = texts.enteredLines(backup, summary.counts);
        const here = texts.hereLines(backup, summary.counts);
        return (
          <>
            <h2>Pronto</h2>
            {entered.length > 0 && <Lines items={['Entrou:', ...entered]} />}
            {here.length > 0 && <Lines items={['Já estava aqui:', ...here]} />}
            <Warnings backup={backup} summary={summary} />
            <Close />
          </>
        );
      }
      case 'failed':
        return (
          <>
            <h2>{texts.TITLE}</h2>
            <p role="alert">{step.message}</p>
            <Close />
          </>
        );
    }
  };

  // The children of the sheet, as if this <div> were not here: it only finds the dialog.
  return (
    <div ref={root} className={styles.sheet}>
      {draw()}
    </div>
  );
}
