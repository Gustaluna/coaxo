'use client';

// folhaAjustes() of app.js.

import { type ReactNode, useState } from 'react';
import { LISTENING, NOT_LOADED } from '@/backup/import-texts';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import { APP_VERSION } from '@/lib/app-version';
import { isListening } from '@/lib/listening';
import { RichText } from '@/lib/RichText';
import { formatCount } from '@/lib/text';
import { useInstallOffer } from '@/preferences/install-offer';
import { type Preferences, savePreference, usePreferences } from '@/preferences/preferences';
import controls from '@/styles/controls.module.css';
import { openTaughtList } from '@/teaching/open-teaching';
import { CreditsSheet } from './CreditsSheet';
import { type Credit, loadPhotoCredits, loadSongCredits } from './credits';
import { RarityLegend } from './RarityLegend';
import { SpeciesCount } from './SpeciesCount';
import styles from './settings.module.css';
import {
  FREE_APP_TEXT,
  IN_TESTING_OPTION,
  PERCENTAGE_PARAGRAPHS,
  PERCENTAGE_WARNING,
  RED_LIGHT_OPTION,
  SENSITIVITIES,
  SENSITIVITY_HELP,
  SOURCES_TEXT,
} from './settings-texts';

const LIST_FAILED = 'Não consegui abrir a lista. Tente com internet.';

const quiet = `${controls.quiet} quieto`;
const soft = `${controls.soft} suave`;

export function SettingsSheet(): ReactNode {
  const { sensibilidade, teste, vermelha } = usePreferences();
  const { open, close } = useSheet();
  const toast = useToast();
  const offer = useInstallOffer();
  // As drawn: the current app does not add the button to a sheet that is already open.
  const [install] = useState(() => offer);

  const chooseSensitivity = (value: Preferences['sensibilidade']) => {
    savePreference('sensibilidade', value);
    // The whole sheet is drawn again, with the folds closed and at the top.
    open(<SettingsSheet />);
  };
  const showCredits = (
    load: () => Promise<Credit[]>,
    title: string,
    intro: (count: string) => string,
  ) => {
    load().then(
      (credits) =>
        open(
          <CreditsSheet
            title={title}
            intro={intro(formatCount(credits.length))}
            credits={credits}
          />,
        ),
      () => toast(LIST_FAILED),
    );
  };
  const notMigrated = () => {
    close();
    toast(NOT_MIGRATED_MESSAGE);
  };
  // Loaded only at the tap, as the export of the current app.
  const openImport = () => {
    // As the export of the current app: the listening goes on, and the sheet leaves its way.
    if (isListening()) {
      close();
      toast(LISTENING);
      return;
    }
    import('@/backup/ImportSheet').then(
      ({ ImportSheet }) => open(<ImportSheet />),
      () => {
        // The toast would stay hidden behind an open sheet.
        close();
        toast(NOT_LOADED);
      },
    );
  };

  return (
    <>
      <h2>Ajustes</h2>
      <div>
        <p className={styles.label}>Sensibilidade</p>
        {/* biome-ignore lint/a11y/useSemanticElements: the same element as the current app */}
        <div className={`${controls.tabs} troca`} role="group" aria-label="Sensibilidade">
          {SENSITIVITIES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              data-sens={value}
              aria-pressed={value === sensibilidade}
              onClick={() => chooseSensitivity(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className={`${soft} ${styles.help}`}>{SENSITIVITY_HELP}</p>
      </div>
      <label className={`${controls.option} opcao`}>
        <input
          type="checkbox"
          id="opcao-teste"
          checked={teste}
          onChange={(event) => savePreference('teste', event.target.checked)}
        />
        <span>{IN_TESTING_OPTION}</span>
      </label>
      <label className={`${controls.option} opcao`}>
        <input
          type="checkbox"
          id="opcao-vermelha"
          checked={vermelha}
          onChange={(event) => savePreference('vermelha', event.target.checked)}
        />
        <span>{RED_LIGHT_OPTION}</span>
      </label>
      <button type="button" className={quiet} data-ensinadas="" onClick={openTaughtList}>
        O que eu ensinei
      </button>
      <button type="button" className={quiet} data-exportar="" onClick={notMigrated}>
        Exportar meu álbum
      </button>
      <button type="button" className={quiet} data-importar="" onClick={openImport}>
        Importar um álbum
      </button>
      <details>
        <summary className={controls.summary}>A porcentagem e as bolinhas</summary>
        <div className={`${styles.explanation} explica`}>
          {PERCENTAGE_PARAGRAPHS.map((text) => (
            <p key={text}>
              <RichText text={text} />
            </p>
          ))}
          <RarityLegend />
          <p className={soft}>{PERCENTAGE_WARNING}</p>
        </div>
      </details>
      <SpeciesCount />
      {install && (
        <button
          type="button"
          className={`${controls.solid} cheio`}
          data-instalar=""
          onClick={() => {
            install();
            close();
          }}
        >
          Instalar no celular
        </button>
      )}
      <details>
        <summary className={controls.summary}>De onde vem tudo isto</summary>
        <p className={`${soft} ${styles.help}`}>{SOURCES_TEXT}</p>
        <div className={`${controls.actions} acoes`}>
          <button
            type="button"
            className={quiet}
            data-quem-gravou=""
            onClick={() =>
              showCredits(
                loadSongCredits,
                'Quem gravou',
                (count) =>
                  `Estas ${count} gravações ajudaram a treinar o app. Obrigado a cada pessoa.`,
              )
            }
          >
            Quem gravou os cantos
          </button>
          <button
            type="button"
            className={quiet}
            data-quem-fotografou=""
            onClick={() =>
              showCredits(
                loadPhotoCredits,
                'Quem tirou as fotos',
                (count) =>
                  `Estas ${count} fotos ilustram o app. O treino usou outras, das mesmas pessoas e de muitas mais, todas do iNaturalist e de licença aberta: a lista completa vem com a base de cantos.`,
              )
            }
          >
            Quem tirou as fotos
          </button>
        </div>
      </details>
      <p className={soft}>{FREE_APP_TEXT}</p>
      <p className={`${controls.source} fonte`}>{`Versão ${APP_VERSION}`}</p>
      <button type="button" className={quiet} data-fechar="">
        Fechar
      </button>
    </>
  );
}
