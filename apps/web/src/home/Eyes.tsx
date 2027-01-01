// olhos() of olhos.js: while a species was not found, all that shows of it are its eyes. The color
// of the iris and the shape of the pupil change with the genus.
import styles from './eyes.module.css';

const COLORS = [
  'var(--eyes-gold)',
  'var(--eyes-copper)',
  'var(--eyes-olive)',
  'var(--eyes-straw)',
  'var(--eyes-moss)',
  'var(--eyes-rust)',
];
const RED_EYED = /^(Agalychnis|Duellmanohyla)/;
const UPRIGHT =
  /^(Phyllomedus|Phasmahyla|Phrynomedusa|Pithecopus|Agalychnis|Callimedusa|Cruziohyla|Hylomantis|Phasmahyla|Pelobates|Scaphiopus|Spea|Megophrys|Xenophrys|Leptobrach|Alytes|Ascaphus|Rhinophrynus|Hemisus|Kassina|Afrixalus|Phlyctimantis|Leptopelis|Heleioporus|Neobatrachus|Mixophyes)/;
const ROUND =
  /^(Pipa|Xenopus|Hymenochirus|Pseudhymenochirus|Elachistocleis|Chiasmocleis|Dermatonotus|Gastrophryne|Hypopachus|Ctenophryne|Myersiella|Stereocyclops)/;
const POINTED = /^(Bombina|Barbourula)/;

// Distance from the middle and radius of each eye; tree frogs have big eyes, far apart.
const SHAPES: Record<string, [number, number]> = { Perereca: [23, 14], Sapo: [18, 12] };
const OTHER_SHAPE: [number, number] = [20, 12.5];

function hash(text: string): number {
  let h = 7;
  for (const c of text) {
    h = (h * 31 + c.charCodeAt(0)) >>> 0;
  }
  return h;
}

function Pupil({ sci, x }: { sci: string; x: number }) {
  if (UPRIGHT.test(sci)) {
    return <ellipse cx={x} cy="50" rx="3.2" ry="10" />;
  }
  if (ROUND.test(sci)) {
    return <circle cx={x} cy="50" r="6.5" />;
  }
  if (POINTED.test(sci)) {
    return <path d={`M${x - 8} 45h16l-8 12z`} />;
  }
  return <ellipse cx={x} cy="50" rx="9.5" ry="4" />;
}

/** The eyes in the dark of a species. group: 'Perereca', 'Sapo' or 'Rã'. */
export function Eyes({ sci = '', group = '' }: { sci?: string; group?: string }) {
  const genus = sci.split(' ')[0] ?? '';
  const color = RED_EYED.test(sci) ? 'var(--eyes-red)' : COLORS[hash(genus) % COLORS.length];
  const [d, r] = SHAPES[group] ?? OTHER_SHAPE;
  return (
    <svg className={`${styles.eyes} olhos`} viewBox="0 0 100 100" aria-hidden="true">
      <g className={`${styles.lit} acesos`}>
        <g fill={color}>
          <circle cx={50 - d} cy="50" r={r} />
          <circle cx={50 + d} cy="50" r={r} />
        </g>
        <g fill="var(--eyes-pupil)">
          <Pupil sci={sci} x={50 - d} />
          <Pupil sci={sci} x={50 + d} />
        </g>
        <g fill="var(--eyes-glint)">
          <circle cx={45.5 - d} cy="44.5" r="2" />
          <circle cx={45.5 + d} cy="44.5" r="2" />
        </g>
      </g>
    </svg>
  );
}
