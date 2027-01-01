'use client';

// palco() and montar3d() of bicho3d.js: the place of a model in a page.

import {
  type CSSProperties,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { onScreenChange } from '@/lib/screen-change';
import { sharedUrl } from '@/lib/site-paths';
import { createScene, type Scene, type SceneItem, type SceneView } from './scene';
import { stillWidths } from './still-layout';
import styles from './viewer3d.module.css';

export type ViewerItem = SceneItem;
export type CameraView = SceneView;
export type Viewer3dHandle = { highlight(part: number, view?: CameraView): void };

const NAMES = { sapo: 'sapo', ra: 'rã', perereca: 'perereca' };

const SIZES = {
  regular: '',
  wide: `${styles.wide} largo`,
  scale: `${styles.scale} escala`,
  pair: `${styles.scale} ${styles.pair} escala dois`,
};

type Still = {
  items: ViewerItem[];
  widths: ReturnType<typeof stillWidths>;
};

export function Viewer3d({
  mark,
  label,
  items,
  scale = false,
  turn,
  tilt,
  size = 'regular',
  whenNear,
  round = 0,
  onSettled,
  ref,
}: {
  /** Goes into data-palco. */
  mark: string;
  label: string;
  items: ViewerItem[];
  scale?: boolean;
  turn?: number;
  tilt?: number;
  size?: keyof typeof SIZES;
  /** Builds the scene only when this close, in px. */
  whenNear?: number;
  /** A new value starts the scene over on a new canvas, keeping what the stage already showed. */
  round?: number;
  /** The scene was drawn, or the still pictures took its place. */
  onSettled?(): void;
  ref?: Ref<Viewer3dHandle>;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  // Grows each time the screen changes: the current app ends every scene and remakes the page.
  const [visit, setVisit] = useState(0);
  const [ready, setReady] = useState(false);
  const [turned, setTurned] = useState(false);
  const [still, setStill] = useState<Still | null>(null);
  // What the scene shows, compared by content: a parent may write the items inline. A change puts a
  // new canvas, because a canvas whose scene ended cannot draw again.
  const content = JSON.stringify([items, scale, turn, tilt, round]);
  const canvasKey = `${visit} ${content}`;
  const options = useRef({ items, scale, turn, tilt, whenNear });
  options.current = { items, scale, turn, tilt, whenNear };
  const settled = useRef(onSettled);
  settled.current = onSettled;

  useImperativeHandle(
    ref,
    () => ({
      highlight(part, view) {
        scene.current?.highlight(part, view);
      },
    }),
    [],
  );

  useEffect(
    () =>
      onScreenChange(() => {
        scene.current?.stop();
        scene.current = null;
        setVisit((previous) => previous + 1);
        setReady(false);
        setTurned(false);
        setStill(null);
      }),
    [],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: canvasKey stands for the options
  useEffect(() => {
    const box = stage.current;
    const element = canvas.current;
    // No canvas: the still pictures are up, and stay as they are even if the items change. The
    // current app has the same defect ("O maior" keeps the picture of the small toad).
    if (!box || !element) {
      return;
    }
    let wanted = true;
    let built: Scene | null = null;

    const standStill = () => {
      const shown = options.current.items;
      setStill({
        items: shown,
        widths: stillWidths(
          shown.map((item) => item.mm),
          options.current.scale,
          box.clientWidth,
        ),
      });
    };
    const build = async () => {
      try {
        built = await createScene(element, {
          ...options.current,
          isWanted: () => wanted,
          onTurn: () => setTurned(true),
          onLost: () => {
            built?.stop();
            scene.current = null;
            standStill();
          },
        });
        if (!wanted) {
          built?.stop();
          return;
        }
        scene.current = built;
        setReady(true);
        settled.current?.();
      } catch (error) {
        console.warn(error);
        if (wanted) {
          standStill();
          settled.current?.();
        }
      }
    };

    // Without whenNear the first scene is built at once; after a screen change, only when the stage
    // shows again, so a hidden screen holds no scene.
    const { whenNear: margin } = options.current;
    let observer: IntersectionObserver | null = null;
    if (margin === undefined && visit === 0) {
      build();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            build();
          }
        },
        // Each screen scrolls by itself: without its root the margin is worth nothing.
        { root: box.closest('main > section, dialog'), rootMargin: `${margin ?? 0}px 0px` },
      );
      observer.observe(box);
    }
    return () => {
      wanted = false;
      observer?.disconnect();
      built?.stop();
      if (scene.current === built) {
        scene.current = null;
      }
    };
  }, [canvasKey]);

  const className = [
    styles.stage,
    'palco',
    SIZES[size],
    ready ? `${styles.ready} pronto` : '',
    turned ? `${styles.turned} girou` : '',
    still ? `${styles.still} parado` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={stage} className={className} data-palco={mark}>
      {still ? (
        <div className={`${styles.row} fila`}>
          {still.items.map((item, i) => (
            // biome-ignore lint/performance/noImgElement: a shared file of the current app, as is
            <img
              // biome-ignore lint/suspicious/noArrayIndexKey: the row never changes
              key={i}
              alt={NAMES[item.name]}
              src={sharedUrl(`bichos3d/${item.name}.webp`)}
              style={{ '--width': still.widths.pictures[i] } as CSSProperties}
            />
          ))}
          {still.widths.coin && (
            <span
              className={`${styles.stillCoin} moeda-parada`}
              style={{ '--width': still.widths.coin } as CSSProperties}
            />
          )}
        </div>
      ) : (
        <canvas
          key={canvasKey}
          ref={canvas}
          tabIndex={0}
          role="img"
          aria-label={`${label}. Arraste para girar`}
        />
      )}
      <p className={`${styles.hint} gire`} aria-hidden="true">
        Arraste para girar
      </p>
    </div>
  );
}
