'use client';

import { useState } from 'react';
import { formatCount } from '@/lib/text';
import type { World } from '@/lib/world';
import controls from '@/styles/controls.module.css';
import { Viewer3d, type ViewerItem } from '@/viewer3d/Viewer3d';
import { Block } from './Block';
import { Cited } from './citations';
import { FamilyTree } from './figures/FamilyTree';
import { Fingertip } from './figures/Fingertip';
import { Jump } from './figures/Jump';
import { Skin } from './figures/Skin';
import type { Group } from './group-of';
import * as texts from './group-texts';
import styles from './groups.module.css';
import { brazilians } from './page-data';
import { stageClasses, stageSettled } from './stage';

const GROUPS: Group[] = ['sapo', 'ra', 'perereca'];

const TRIO: ViewerItem[] = GROUPS.map((name) => ({ name, mm: 60 }));

const FIGURES = { fingertip: Fingertip, jump: Jump, skin: Skin };

// Share of amphibian species at risk, from the source cited beside it.
const AT_RISK_PERCENT = 40.7;

function Recognize() {
  return (
    <Block title={texts.RECOGNIZE_TITLE}>
      <p>
        <Cited text={texts.RECOGNIZE} />
      </p>
      <div className={`${styles.signs} sinais`}>
        <div className={`${styles.signNames} linha-nomes`} aria-hidden="true">
          {GROUPS.map((group) => (
            <span key={group}>{texts.NAMES[group]}</span>
          ))}
        </div>
        {texts.SIGNS.map(({ title, figure, labels }) => {
          const Figure = FIGURES[figure];
          return [
            <h3 key={title}>{title}</h3>,
            <ul key={figure}>
              {GROUPS.map((group, i) => (
                <li key={group}>
                  <Figure group={group} />
                  <span>
                    <b className={`${styles.srOnly} so-leitor`}>{`${texts.NAMES[group]}: `}</b>
                    {labels[i]}
                  </span>
                </li>
              ))}
            </ul>,
          ];
        })}
      </div>
    </Block>
  );
}

function Origin() {
  return (
    <Block title={texts.ORIGIN_TITLE}>
      <p>
        <Cited text={texts.ORIGIN_INTRO} />
      </p>
      <figure className={`${styles.figure} figura arvore`}>
        <FamilyTree />
      </figure>
      <ul className={`${styles.timeline} tempo`}>
        {texts.TIMELINE.map(([when, what]) => (
          <li key={when}>
            <b>{when}</b>
            <span>
              <Cited text={what} />
            </span>
          </li>
        ))}
      </ul>
      <p className={`${controls.source} fonte`}>
        <Cited text={texts.ORIGIN_NOTE} />
      </p>
    </Block>
  );
}

function Counts({ world }: { world: World }) {
  const note = `${texts.COUNT_NOTE_START}${formatCount(world.especies.length)}${texts.COUNT_NOTE_WORLD}${formatCount(brazilians(world).length)}${texts.COUNT_NOTE_END}`;
  return (
    <Block title={texts.COUNT_TITLE}>
      <ul className={`${styles.counts} numeros dois`}>
        {texts.COUNTS.map(([count, what]) => (
          <li key={count}>
            <b>{count}</b>
            <Cited text={what} />
          </li>
        ))}
      </ul>
      <p className={`${controls.source} fonte`}>{note}</p>
    </Block>
  );
}

function Extremes() {
  const [shown, setShown] = useState<0 | 1>(0);
  const [smallest, largest] = texts.EXTREMES;
  // Touching the lit button again starts the turn over, as the current app does.
  const [round, setRound] = useState(0);
  const extreme = shown ? largest : smallest;

  const choose = (next: 0 | 1, button: Element) => {
    // grupos.js wires these buttons only after the model of the three is there.
    if (!stageSettled(button, 'trio')) {
      return;
    }
    if (next !== shown) {
      setShown(next);
    } else if (!stageClasses(button, 'extremos')?.contains('parado')) {
      // Not without 3D: a new round would swap the picture, which the current app keeps.
      setRound(round + 1);
    }
  };
  return (
    <Block title={texts.EXTREMES_TITLE}>
      <Viewer3d
        round={round}
        mark="extremos"
        label={texts.EXTREMES_LABEL}
        items={extreme.items}
        turn={extreme.turn}
        tilt={extreme.tilt}
        scale
        whenNear={300}
      />
      {/* biome-ignore lint/a11y/useSemanticElements: the current app uses a group, not a fieldset */}
      <div className={`${controls.tabs} troca`} role="group" aria-label="Qual ver">
        {texts.EXTREMES.map(({ button }, i) => (
          <button
            key={button}
            type="button"
            data-extremo={i}
            aria-pressed={i === shown}
            onClick={(event) => choose(i ? 1 : 0, event.currentTarget)}
          >
            {button}
          </button>
        ))}
      </div>
      <p data-texto-extremo="">
        <Cited text={extreme.text} />
      </p>
      <div hidden>
        <Cited text={largest.text} />
      </div>
    </Block>
  );
}

/** "Todos": what the three names mean and where these animals come from. */
export function AllGroups({
  world,
  onGroup,
  onSongTypes,
}: {
  world: World;
  onGroup(group: Group): void;
  onSongTypes(): void;
}) {
  return (
    <>
      <p className={`${styles.lead} abre`}>
        <Cited text={texts.LEAD} />
      </p>
      <Viewer3d
        mark="trio"
        label={texts.TRIO_LABEL}
        items={TRIO}
        turn={0.1}
        tilt={0.26}
        size="wide"
      />
      <div className={`${styles.trioNames} nomes-trio`}>
        {GROUPS.map((group) => (
          <button
            key={group}
            type="button"
            className={`${controls.textLink} ${styles.trioName} ligado`}
            data-ir-grupo={group}
            onClick={() => onGroup(group)}
          >
            {texts.NAMES[group]}
          </button>
        ))}
      </div>
      <Recognize />
      <Block title={texts.NAMES_TITLE}>
        <ul className={`${styles.points} pontos`}>
          {texts.NAMES_POINTS.map((point) => (
            <li key={point}>
              <Cited text={point} />
            </li>
          ))}
        </ul>
      </Block>
      <Origin />
      <Counts world={world} />
      <Extremes />
      <Block title={texts.REPRODUCTION_TITLE}>
        {texts.REPRODUCTION.map((paragraph) => (
          <p key={paragraph}>
            <Cited text={paragraph} />
          </p>
        ))}
      </Block>
      <Block title={texts.CALLS_TITLE}>
        <p>
          <Cited text={texts.CALLS} />
        </p>
        <button
          type="button"
          className={`${controls.textLink} ligado`}
          data-tipos-de-canto=""
          onClick={onSongTypes}
        >
          {texts.SONG_TYPES_BUTTON}
        </button>
      </Block>
      <Block title={texts.THREAT_TITLE}>
        <p className={`${styles.highlight} destaque`}>
          <b>{`${AT_RISK_PERCENT.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</b>
          <Cited text={texts.THREAT_END} />
        </p>
        <p>
          <Cited text={texts.THREAT_CAUSES} />
        </p>
      </Block>
      <Block title={texts.MYTHS_TITLE}>
        <dl className={`${styles.myths} mitos`}>
          {texts.MYTHS.map(([claim, answer]) => [
            <dt key={claim}>{claim}</dt>,
            <dd key={answer}>
              <Cited text={answer} />
            </dd>,
          ])}
        </dl>
        <p>
          <Cited text={texts.MYTHS_NOTE} />
        </p>
      </Block>
    </>
  );
}
