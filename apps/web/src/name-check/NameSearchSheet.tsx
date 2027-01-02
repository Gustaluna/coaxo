'use client';

// folhaConferir() of app.js: the name that a video says, and the species that have it.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { openSheet } from '@/listening/bridge';
import { situationsNow } from '@/listening/data';
import { SpeciesRow } from '@/species/SpeciesRow';
import controls from '@/styles/controls.module.css';
import { findNames, MINIMUM_LETTERS } from './find-names';
import styles from './name-check.module.css';
import { SaidSheet, saidOf } from './SaidSheet';

// Only so many lines; "Qualquer" still counts every species with the name.
const SHOWN = 20;

type ListProps = {
  found: ReturnType<typeof findNames>;
  /** What is in the field, trimmed: "Qualquer" says it back. */
  typed: string;
  species: AppSpecies[];
  choose(ids: number[]): void;
};

export function NameList({ found, typed, species, choose }: ListProps) {
  const { key, list, sameName } = found;
  const several = sameName.length > 1;
  return (
    <ul className={`${controls.list} lista`} id="nomes">
      {several && (
        <li>
          <button
            type="button"
            className={`${controls.card} cartao`}
            data-dito={sameName.join()}
            data-texto={typed}
            onClick={() => choose(sameName)}
          >
            <span className={`${controls.name} nome`}>{`Qualquer “${typed}”`}</span>
            <span
              className={`${controls.subtitle} sub`}
            >{`${sameName.length} espécies têm esse nome`}</span>
          </button>
        </li>
      )}
      {list.slice(0, SHOWN).map((i) => {
        const one = species[i] as AppSpecies;
        const marks = { 'data-dito': String(i), 'data-era': one.sci };
        return (
          <li key={one.sci}>
            <SpeciesRow species={one} pick={{ marks, onPick: () => choose([i]) }} />
          </li>
        );
      })}
      {!several && !list.length && key.length >= MINIMUM_LETTERS && (
        <li className={`${controls.empty} vazio`}>
          O app não conhece esse nome. Tente o nome científico.
        </li>
      )}
    </ul>
  );
}

export function NameSearchSheet() {
  const [typed, setTyped] = useState('');
  const [species, setSpecies] = useState<AppSpecies[]>([]);
  const field = useRef<HTMLInputElement>(null);

  // Within the tap that opened it, so that the phone raises the keyboard.
  useLayoutEffect(() => {
    field.current?.focus();
  }, []);

  useEffect(() => {
    loadAppSpecies().then(setSpecies, (error: unknown) => console.error(error));
  }, []);

  const found = useMemo(() => findNames(typed, species, situationsNow(species)), [typed, species]);
  const text = typed.trim();
  return (
    <>
      <div>
        <h2>Conferir um nome</h2>
        <p className={`${controls.soft} ${styles.intro} suave`}>
          Um vídeo diz “sapo cururu cantando”. Será? Diga o nome, toque o som perto do microfone ou
          abra o arquivo, e o app conta se bate com o que ele ouve.
        </p>
      </div>
      <input
        ref={field}
        type="search"
        id="busca-nome"
        className={controls.field}
        placeholder="Nome que aparece no título"
        aria-label="Nome que aparece no título"
        autoComplete="off"
        onChange={(event) => setTyped(event.target.value)}
      />
      <NameList
        found={found}
        typed={text}
        species={species}
        choose={(ids) =>
          openSheet(<SaidSheet said={saidOf(ids, text, species)} species={species} />)
        }
      />
    </>
  );
}
