'use client';

import type { AppSpecies } from '@/lib/app-species';
import type { World } from '@/lib/world';
import controls from '@/styles/controls.module.css';
import { AllGroups } from './AllGroups';
import { Block } from './Block';
import { CitationsContext, ReferenceText } from './citations';
import { citedTexts, type Tab } from './cited-texts';
import type { Group } from './group-of';
import * as texts from './group-texts';
import styles from './groups.module.css';
import { numberReferences } from './number-references';
import { OneGroup } from './OneGroup';
import { type References, shortLink } from './page-data';

export type PageData = { references: References; world: World; species: AppSpecies[] };

const TABS: [tab: Tab, label: string][] = [
  ['geral', 'Todos'],
  ['sapo', texts.PLURALS.sapo],
  ['ra', texts.PLURALS.ra],
  ['perereca', texts.PLURALS.perereca],
];

/** Everything inside the screen: what abrir() of grupos.js writes. */
export function GroupsPage({
  tab,
  data,
  onBack,
  onTab,
  onSource,
  onSongTypes,
}: {
  tab: Tab;
  data: PageData;
  onBack(): void;
  onTab(tab: Tab): void;
  onSource(key: string): void;
  onSongTypes(): void;
}) {
  const { references, world, species } = data;
  // Numbered before drawing: the order of the sources is not the order on screen.
  const numbers = numberReferences(citedTexts(tab));
  return (
    <CitationsContext value={{ numbers, references, onSource }}>
      <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={onBack}>
        ‹ Voltar
      </button>
      <h1>{texts.PAGE_TITLE}</h1>
      {/* biome-ignore lint/a11y/useSemanticElements: the current app uses a group, not a fieldset */}
      <div
        className={`${controls.tabs} ${styles.groupTabs} troca abas-grupo`}
        role="group"
        aria-label="Sobre quem"
      >
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            data-aba-grupo={key}
            aria-pressed={key === tab}
            onClick={() => {
              if (key !== tab) {
                onTab(key);
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={`${styles.body} grupo-corpo`} data-g={tab}>
        {tab === 'geral' ? (
          <AllGroups
            world={world}
            onGroup={(group: Group) => onTab(group)}
            onSongTypes={onSongTypes}
          />
        ) : (
          <OneGroup group={tab} world={world} species={species} />
        )}
        <Block title={texts.REFERENCES_TITLE}>
          <ol className={`${controls.references} ${styles.numbered} refs numeradas`}>
            {[...numbers.keys()].map((key) => {
              const reference = references[key];
              return (
                reference && (
                  <li key={key}>
                    <ReferenceText reference={reference} after=" " />
                    <a target="_blank" rel="noopener" href={reference.link}>
                      {shortLink(reference.link)}
                    </a>
                  </li>
                )
              );
            })}
          </ol>
        </Block>
      </div>
    </CitationsContext>
  );
}
