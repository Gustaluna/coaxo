'use client';

import { type CSSProperties, useRef, useState } from 'react';
import type { AppSpecies } from '@/lib/app-species';
import { formatCount } from '@/lib/text';
import type { World } from '@/lib/world';
import controls from '@/styles/controls.module.css';
import { Viewer3d, type Viewer3dHandle, type ViewerItem } from '@/viewer3d/Viewer3d';
import { Block } from './Block';
import { Cited } from './citations';
import { ExampleSong } from './ExampleSong';
import { FoamNest } from './figures/FoamNest';
import { PoisonGland } from './figures/PoisonGland';
import { ToeDisc } from './figures/ToeDisc';
import type { Group } from './group-of';
import * as texts from './group-texts';
import styles from './groups.module.css';
import { brazilFamilies } from './page-data';
import { RegionStrip } from './RegionStrip';
import { stageSettled } from './stage';

const ITEMS: Record<Group, ViewerItem[]> = {
  sapo: [{ name: 'sapo', mm: 60 }],
  ra: [{ name: 'ra', mm: 60 }],
  perereca: [{ name: 'perereca', mm: 60 }],
};

const FIGURES = { gland: PoisonGland, foam: FoamNest, toeDisc: ToeDisc };

/** The model of the group and the buttons that show its parts up close. */
function Model({ group, onSettled }: { group: Group; onSettled(): void }) {
  const viewer = useRef<Viewer3dHandle>(null);
  // -1 is the whole animal; null, the hint shown before any button is touched.
  const [chosen, setChosen] = useState<number | null>(null);
  const parts = texts.PARTS[group];
  const part = parts[chosen ?? -1];

  const choose = (index: number, button: Element) => {
    if (!stageSettled(button, 'um')) {
      return;
    }
    setChosen(index);
    const next = parts[index];
    if (next) {
      viewer.current?.highlight(next.part, next.view);
    } else {
      viewer.current?.highlight(-1);
    }
  };

  return (
    <>
      <Viewer3d
        ref={viewer}
        mark="um"
        label={`${texts.NAMES[group]}${texts.STAGE_LABEL_END}`}
        items={ITEMS[group]}
        turn={0.62}
        tilt={0.3}
        onSettled={onSettled}
      />
      {/* biome-ignore lint/a11y/useSemanticElements: the current app uses a group, not a fieldset */}
      <div
        className={`${controls.chips} ${styles.parts} fichas partes`}
        role="group"
        aria-label="Ver de perto"
      >
        {[texts.WHOLE_BUTTON, ...parts.map(({ name }) => name)].map((name, i) => (
          <button
            key={name}
            type="button"
            data-parte={i - 1}
            aria-pressed={i - 1 === (chosen ?? -1)}
            onClick={(event) => choose(i - 1, event.currentTarget)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className={`${styles.partText} texto-parte`} data-texto-parte="" role="status">
        {part ? <Cited text={part.text} /> : texts.MODEL_HINT}
      </p>
      <div hidden>
        {parts.map(({ name, text }) => (
          <Cited key={name} text={text} />
        ))}
      </div>
    </>
  );
}

function Families({
  group,
  world,
  species,
}: {
  group: Group;
  world: World;
  species: AppSpecies[];
}) {
  const { total, families } = brazilFamilies(world, species, group);
  const largest = Math.max(...families.map(([, count]) => count));
  const intro = `${texts.FAMILIES_START}${formatCount(total)}${texts.FAMILIES_MIDDLE}${texts.NAMES[group].toLowerCase()}${texts.FAMILIES_END}${texts.FAMILIES_ALSO[group]}:`;
  return (
    <Block title={texts.FAMILIES_TITLE}>
      <p>{intro}</p>
      <ul className={`${styles.families} familias`}>
        {families.map(([family, count]) => (
          <li key={family}>
            <span style={{ '--n': count / largest } as CSSProperties} />
            <i>{family}</i>
            <b>{formatCount(count)}</b>
          </li>
        ))}
      </ul>
      <p className={`${controls.source} fonte`}>{texts.FAMILIES_NOTE}</p>
    </Block>
  );
}

/** The page of one of the three groups. */
export function OneGroup({
  group,
  world,
  species,
}: {
  group: Group;
  world: World;
  species: AppSpecies[];
}) {
  const [modelSettled, setModelSettled] = useState(false);
  return (
    <>
      <p className={`${styles.lead} abre`}>
        <Cited text={texts.GROUP_LEADS[group]} />
      </p>
      <Model group={group} onSettled={() => setModelSettled(true)} />
      <ExampleSong group={group} species={species} modelSettled={modelSettled} />
      {texts.STORIES[group].map(({ title, figure, paragraphs }) => {
        const Figure = figure && FIGURES[figure];
        return (
          <Block key={title} title={title}>
            {Figure && (
              <figure className={`${styles.figure} figura`}>
                <Figure />
              </figure>
            )}
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>
                <Cited text={paragraph} />
              </p>
            ))}
          </Block>
        );
      })}
      <RegionStrip group={group} />
      <Families group={group} world={world} species={species} />
    </>
  );
}
