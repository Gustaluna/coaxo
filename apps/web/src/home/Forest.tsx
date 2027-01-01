'use client';

// The forest of the first screen: crescerMata() of app.js and the drawing of plantar().

import {
  type CSSProperties,
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useNavigation } from '@/frame/navigation';
import { type ForestPath, type ForestScene, type Peeker, plantForest } from './forest-shapes';
import styles from './home.module.css';

// app.js: the forest is drawn again this long after the last change of size.
const RESIZE_DELAY_MS = 140;

function Layer({
  name,
  className,
  paths,
  scene,
}: {
  name: string;
  className?: string;
  paths: ForestPath[];
  scene: ForestScene;
}) {
  return (
    <svg
      className={className ? `${className} ${name}` : name}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      width={scene.width}
      height={scene.height}
      aria-hidden="true"
    >
      {paths.map((path, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a drawing never reorders its paths
        <path key={i} {...path} />
      ))}
    </svg>
  );
}

function PeekerEyes({ peeker }: { peeker: Peeker }) {
  const { x, y, width, blink, delay, color, rx, ry } = peeker;
  const style = {
    '--x': `${x}px`,
    '--y': `${y}px`,
    '--w': `${width}px`,
    '--pisca': `${blink}s`,
    '--espera': `${delay}s`,
  } as CSSProperties;
  return (
    <span className={`${styles.peeker} outro`} style={style}>
      <svg viewBox="-40 -14 80 28" aria-hidden="true">
        {[-24, 24].map((cx) => (
          <Fragment key={cx}>
            <circle cx={cx} r="12.5" fill={color} />
            <ellipse cx={cx} rx={rx} ry={ry} fill="var(--eyes-pupil)" />
            <circle cx={cx - 4.5} cy="-5" r="1.9" fill="var(--eyes-glint)" />
          </Fragment>
        ))}
      </svg>
    </span>
  );
}

/** What stays behind the frog button. */
export function ForestBack({ scene }: { scene: ForestScene }) {
  return (
    <div className={`${styles.behind} fundo-da-mata`}>
      <Layer name="longe" className={styles.far} paths={scene.far} scene={scene} />
      <Layer name="esq" className={styles.leftLeaves} paths={scene.left} scene={scene} />
      <Layer name="dir" className={styles.rightLeaves} paths={scene.right} scene={scene} />
      {scene.peekers.map((peeker, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the hideouts have a fixed order
        <PeekerEyes key={i} peeker={peeker} />
      ))}
      <Layer name="atras" paths={scene.back} scene={scene} />
    </div>
  );
}

/** What stays in front of the frog button. */
export function ForestFront({ scene }: { scene: ForestScene }) {
  return (
    <div className={`${styles.ahead} frente-da-mata`}>
      <Layer name="frente" className={styles.frontLeaves} paths={scene.front} scene={scene} />
      <Layer name="chao" className={styles.ground} paths={scene.ground} scene={scene} />
    </div>
  );
}

/**
 * The night forest around the frog button. albumCount lights one pair of eyes per species; null
 * while the album is not read, and then nothing is drawn yet, as in the current app.
 */
export function Forest({
  albumCount,
  children,
}: {
  albumCount: number | null;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<ForestScene | null>(null);
  const onHome = useNavigation().current.tela === 'ouvir';

  const grow = useCallback(() => {
    const element = root.current;
    // A hidden screen has no size; it is drawn when it comes back.
    if (albumCount === null || !element?.clientWidth || !element.clientHeight) {
      return;
    }
    const { clientWidth, clientHeight } = element;
    const key = [clientWidth, clientHeight, albumCount].join();
    setScene((old) =>
      old?.key === key ? old : plantForest(clientWidth, clientHeight, albumCount),
    );
  }, [albumCount]);

  useLayoutEffect(() => {
    if (onHome) {
      grow();
    }
  }, [onHome, grow]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(grow, RESIZE_DELAY_MS);
    };
    addEventListener('resize', onResize);
    return () => {
      removeEventListener('resize', onResize);
      clearTimeout(timer);
    };
  }, [grow]);

  // The size of the frog goes with the size of the forest.
  useLayoutEffect(() => {
    if (scene) {
      root.current?.querySelector('button')?.style.setProperty('--u', scene.scale.toFixed(3));
    }
  }, [scene]);

  // The keys make a new drawing replace the old one, so that its animations start over.
  return (
    <div ref={root} className={`${styles.forest} mata`} id="mata">
      {scene && <ForestBack key={`back ${scene.key}`} scene={scene} />}
      {children}
      {scene && <ForestFront key={`front ${scene.key}`} scene={scene} />}
    </div>
  );
}
