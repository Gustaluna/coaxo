// perereca() of mata.js: the tree frog seen from the front, in the dark. The body hardly shows,
// the eyes do. The vocal sac fills and lights up with the sound (--ar, from 0 to 1).
import { seededRandom } from '@/lib/seeded-random';
import { irisRays } from './forest-shapes';
import styles from './home.module.css';

// The same numbers for every render: first the left eye, then the right one.
const random = seededRandom(5);
const LEFT_RAYS = irisRays(random, 54);
const RIGHT_RAYS = irisRays(random, 54);

function Stop({ offset, color, opacity }: { offset?: string; color: string; opacity?: string }) {
  return <stop offset={offset} stopColor={color} stopOpacity={opacity} />;
}

function Eye({ x, rays }: { x: number; rays: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <circle r="60" fill="url(#m-halo)" />
      <circle r="35" fill="var(--socket)" />
      <g className={`${styles.eye} olho`}>
        <circle r="31" fill="url(#m-iris)" />
        <path d={rays} stroke="var(--iris-ray)" strokeWidth=".9" opacity=".62" fill="none" />
        <circle r="31" fill="none" stroke="var(--iris-ring)" strokeWidth="3" />
        <g className={`${styles.pupil} pupila`}>
          <path
            d="M-19 0C-12.5-9 12.5-9 19 0 12.5 9-12.5 9-19 0Z"
            fill="var(--pupil)"
            stroke="var(--pupil-rim)"
            strokeOpacity=".7"
            strokeWidth="1.3"
          />
        </g>
        <ellipse
          cx="-10.5"
          cy="-12.5"
          rx="5.5"
          ry="3.4"
          fill="var(--eye-shine)"
          opacity=".9"
          transform="rotate(-30 -10.5 -12.5)"
        />
      </g>
      <g clipPath="url(#m-orbita)">
        <circle className={`${styles.lid} tampa`} cy="-76" r="38" fill="var(--eyelid)" />
      </g>
      <path
        d="M-39 4C-39-24-22-41 0-41S39-24 39 4C31-14 17-25 0-25S-31-14-39 4Z"
        fill="url(#m-pele-olho)"
      />
    </g>
  );
}

export function TreeFrog() {
  return (
    <svg className="bicho" viewBox="-150 -100 300 330" aria-hidden="true">
      <defs>
        <radialGradient id="m-iris" cx=".5" cy=".5" r=".5">
          <Stop offset="0" color="var(--iris-glint)" />
          <Stop offset=".45" color="var(--iris-warm)" />
          <Stop offset=".8" color="var(--iris-deep)" />
          <Stop offset="1" color="var(--iris-edge)" />
        </radialGradient>
        <clipPath id="m-orbita">
          <circle r="35.5" />
        </clipPath>
        <radialGradient id="m-halo">
          <Stop offset=".45" color="var(--eye-halo)" opacity=".26" />
          <Stop offset="1" color="var(--eye-halo)" opacity="0" />
        </radialGradient>
        <radialGradient id="m-papo" cx=".5" cy=".34" r=".68">
          <Stop offset="0" color="var(--sac-light)" />
          <Stop offset=".34" color="var(--iris-warm)" />
          <Stop offset=".72" color="var(--sac-deep)" />
          <Stop offset="1" color="var(--sac-edge)" />
        </radialGradient>
        <radialGradient id="m-luz">
          <Stop offset="0" color="var(--iris-warm)" opacity=".5" />
          <Stop offset="1" color="var(--iris-warm)" opacity="0" />
        </radialGradient>
        <linearGradient id="m-pele" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" color="var(--skin-top)" />
          <Stop offset=".5" color="var(--skin-middle)" />
          <Stop offset="1" color="var(--skin-bottom)" />
        </linearGradient>
        <linearGradient id="m-pele-olho" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" color="var(--eye-skin-top)" />
          <Stop offset="1" color="var(--eye-skin-bottom)" />
        </linearGradient>
        <linearGradient id="m-luar" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" color="var(--moon-rim)" />
          <Stop offset=".45" color="var(--moon-rim)" opacity="0" />
        </linearGradient>
      </defs>
      <g className={`${styles.sac} papo`}>
        <circle cx="0" cy="92" r="120" fill="url(#m-luz)" />
        <path
          d="M-58 58C-70 100-42 140 0 140S70 100 58 58C34 48-34 48-58 58Z"
          fill="url(#m-papo)"
        />
        <path
          d="M-30 74C-42 98-32 120-14 132M24 74C37 96 30 118 16 132M-2 74C1 96 3 116 0 136"
          fill="none"
          stroke="var(--sac-fold)"
          strokeWidth="1.2"
          opacity=".5"
        />
        <path
          d="M-45 80C-49 97-44 111-34 121"
          fill="none"
          stroke="var(--sac-shine)"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".5"
        />
      </g>
      <path
        d="M-112 20C-112-8-101-30-85-48-75-68-51-68-40-50-26-44-12-42 0-42S26-44 40-50C51-68 75-68 85-48 101-30 112-8 112 20 108 56 62 78 0 78S-108 56-112 20Z"
        fill="url(#m-pele)"
        stroke="url(#m-luar)"
        strokeWidth="1.5"
      />
      <path
        d="M-98 27C-68 41-34 46 0 46S68 41 98 27"
        fill="none"
        stroke="var(--socket)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity=".7"
      />
      <path
        d="M-9 5l-2.5 2M9 5l2.5 2"
        stroke="var(--socket)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g transform="translate(0 -26)">
        <Eye x={-62} rays={LEFT_RAYS} />
        <Eye x={62} rays={RIGHT_RAYS} />
      </g>
    </svg>
  );
}
