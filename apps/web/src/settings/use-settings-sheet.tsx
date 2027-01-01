'use client';

// "Ajustes". First version, from E3-P1, with the marks of the current app: only what is saved as a
// preference. P3 replaces it.

import { useCallback } from 'react';
import { useSheet } from '@/frame/sheet';
import { type Preferences, savePreference, usePreferences } from '@/preferences/preferences';
import controls from '@/styles/controls.module.css';

const SENSITIVITIES: [Preferences['sensibilidade'], string][] = [
  ['baixa', 'Baixa'],
  ['normal', 'Normal'],
  ['alta', 'Alta'],
];

function SettingsSheet() {
  const { sensibilidade, teste, vermelha } = usePreferences();
  return (
    <>
      <h2>Ajustes</h2>
      {/* biome-ignore lint/a11y/useSemanticElements: the same element as the current app */}
      <div className={controls.tabs} role="group" aria-label="Sensibilidade">
        {SENSITIVITIES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-sens={value}
            aria-pressed={value === sensibilidade}
            onClick={() => savePreference('sensibilidade', value)}
          >
            {label}
          </button>
        ))}
      </div>
      <label className={controls.option}>
        <input
          type="checkbox"
          id="opcao-teste"
          checked={teste}
          onChange={(event) => savePreference('teste', event.target.checked)}
        />
        <span>Mostrar espécies em teste, que o app conhece por poucas amostras</span>
      </label>
      <label className={controls.option}>
        <input
          type="checkbox"
          id="opcao-vermelha"
          checked={vermelha}
          onChange={(event) => savePreference('vermelha', event.target.checked)}
        />
        <span>Luz vermelha, para os seus olhos não perderem o costume do escuro</span>
      </label>
      <button type="button" className={controls.quiet} data-fechar="">
        Fechar
      </button>
    </>
  );
}

/** Returns the function that opens the sheet of the settings. */
export function useSettingsSheet(): () => void {
  const { open } = useSheet();
  return useCallback(() => open(<SettingsSheet />), [open]);
}
