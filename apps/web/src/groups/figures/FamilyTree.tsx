import { Fragment } from 'react';
import type { Group } from '../group-of';
import { Drawing } from './Drawing';
import { GROUP_CLASS, round1 } from './drawing-math';
import styles from './figures.module.css';
import {
  branches,
  fossils,
  HEIGHT,
  nodes,
  periods,
  rowY,
  TIPS,
  TODAY_X,
  timeX,
} from './tree-shapes';

const LABEL =
  'Árvore das famílias de anuros do Brasil ao longo do tempo. Os anuros se separam das salamandras há 270 milhões de anos. As famílias com nome de sapo, de rã e de perereca aparecem misturadas, e quase todas saem de três pontos, há 66 milhões de anos';

const GROUP_NAMES: Record<Group, string> = { sapo: 'sapo', ra: 'rã', perereca: 'perereca' };

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** The group color, its plain mark from the current app and the class that the CSS looks for. */
const groupClasses = (group: Group | null | undefined) =>
  group ? classes(GROUP_CLASS[group], `g-${group}`, styles.grouped) : undefined;

/** The families of Brazil on a tree through time. */
export function FamilyTree() {
  return (
    <Drawing width={360} height={HEIGHT} label={LABEL} mark="arvore">
      {periods().map(({ name, band, labelAt }) => (
        <Fragment key={name}>
          {band && (
            <rect
              className={styles.band}
              x={band.x}
              y="14"
              width={band.width}
              height={HEIGHT - 34}
            />
          )}
          <text className={styles.era} transform={labelAt}>
            {name}
          </text>
        </Fragment>
      ))}
      <path className={styles.impact} d={`M${round1(timeX(66))} 14V${HEIGHT - 20}`} />
      <text x={round1(timeX(66) + 6)} y={24} className={classes(styles.era, styles.light)}>
        há 66 milhões
      </text>
      {branches().map(({ d, group, rest }) => (
        <path
          key={d}
          className={classes(styles.branch, groupClasses(group), rest && styles.rest)}
          d={d}
        />
      ))}
      {nodes().map(({ x, y }) => (
        <circle key={`${x} ${y}`} className={styles.node} cx={x} cy={y} r="3.2" />
      ))}
      {fossils().map(({ name, line, dot, label }) => (
        <Fragment key={name}>
          <path className={styles.fossil} d={line} />
          <g className={styles.bone}>
            <circle cx={dot.x} cy={dot.y} r="3.4" />
          </g>
          <text x={label.x} y={label.y} className={styles.era}>
            <tspan className={styles.sci}>{name}</tspan>
          </text>
        </Fragment>
      ))}
      {TIPS.map(([family, group], i) => (
        <Fragment key={family}>
          <circle
            className={classes(styles.tip, groupClasses(group))}
            cx={round1(TODAY_X + 7)}
            cy={round1(rowY(i))}
            r="4.6"
          />
          <text x={round1(TODAY_X + 17)} y={round1(rowY(i) + 4.6)}>
            {group ? (
              <>
                <tspan className={styles.sci}>{family}</tspan>
                <tspan className={styles.people} dx="5">
                  {GROUP_NAMES[group]}
                </tspan>
              </>
            ) : (
              family
            )}
          </text>
        </Fragment>
      ))}
      <text x={round1(TODAY_X)} y={HEIGHT - 4} className={styles.era} textAnchor="end">
        hoje
      </text>
      <text x={round1(timeX(270))} y={HEIGHT - 4} className={styles.era}>
        270 milhões de anos
      </text>
    </Drawing>
  );
}
