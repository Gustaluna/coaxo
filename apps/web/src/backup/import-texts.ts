// What the import says: the texts of the spec of E7b, with the counting of album-export-ui.js
// (summaryLines and missingNotice).

import { formatCount } from '@/lib/text';
import type { StoreName } from '@/storage/types.ts';
import type { BackupReason } from './backup-error';
import type { Count, PlanCounts } from './merge-plan';
import type { ValidBackup } from './validate';

export const LISTENING = 'Pare a escuta antes de importar.';
export const TITLE = 'Importar um álbum';
export const INTRO =
  'Traz o que está num arquivo feito em “Exportar meu álbum”. Nada do que já está aqui é apagado.';
export const SAME_BROWSER =
  'Se você continua neste mesmo navegador, não precisa importar: seu álbum já está aqui.';
export const TRUST = 'Importe só um arquivo seu ou de alguém em quem você confia.';
export const CHOOSE = 'Escolher o arquivo';
export const ALL_PARTS = 'Se o álbum veio em partes, escolha todas juntas.';
export const IMPORTED = 'Álbum importado.';
export const NOT_LOADED =
  'Não consegui abrir a importação. Confira a internet, feche o app e abra de novo.';
export const NOTHING_NEW = 'Tudo o que está neste arquivo já está aqui.';
export const NOTHING_NEW_NOW = 'Não há nada novo para importar agora.';
export const ONLY_COVERS = 'As fotos escolhidas das suas figurinhas';
export const ALSO_CHOICES = 'Entram também as fotos de figurinha e os ajustes que faltam aqui.';
export const FAILED =
  'Não consegui importar. Nada mudou no seu álbum. Feche as outras abas do Coaxo e tente de novo.';

const REASONS: Record<BackupReason, string> = {
  'not-a-backup': 'Este não é um arquivo do Coaxo. Escolha o .zip feito em “Exportar meu álbum”.',
  'newer-version': 'Este arquivo é de uma versão mais nova do Coaxo.',
  damaged:
    'O arquivo está incompleto ou foi mudado. Exporte de novo no aparelho de origem. Nada foi importado.',
  'different-exports': 'Estes arquivos são de cópias diferentes. Importe uma cópia de cada vez.',
};

export const reasonText = (reason: BackupReason): string => REASONS[reason];

export const noSpaceText = (parts: number): string =>
  `Não há espaço neste aparelho para tudo isto. Nada foi importado.${
    parts > 1 ? ' Tente uma parte de cada vez.' : ''
  }`;

export const copyDate = (createdAt: number): string =>
  `Cópia feita em ${new Date(createdAt).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })}.`;

type Noun = { one: string; many: string; feminine: boolean };

const NOUNS: Record<Exclude<StoreName, 'ensinadas'>, Noun> = {
  encontros: { one: 'encontro no álbum', many: 'encontros no álbum', feminine: false },
  fichas: { one: 'registro', many: 'registros', feminine: false },
  sons: { one: 'gravação', many: 'gravações', feminine: true },
  fotos: { one: 'foto', many: 'fotos', feminine: true },
  licoes: { one: 'canto ensinado', many: 'cantos ensinados', feminine: false },
};
// The order of summaryLines().
const LISTED = ['encontros', 'fichas', 'sons', 'fotos', 'licoes'] as const;
// The order of missingNotice(), with the two the export does not lose first.
const ALL: StoreName[] = ['encontros', 'fichas', 'sons', 'fotos', 'licoes', 'ensinadas'];

const plural = (n: number, one: string, many: string) =>
  `${formatCount(n)} ${n === 1 ? one : many}`;

/** "1 registro" or "2 fotos"; of what was learned, "o que o app aprendeu de 1 espécie". */
function counted(store: StoreName, n: number): string {
  if (store === 'ensinadas') {
    return `o que o app aprendeu de ${plural(n, 'espécie', 'espécies')}`;
  }
  // "encontro no álbum" is only said in the list of what there is.
  const noun = NOUNS[store];
  const short = store === 'encontros' ? { one: 'encontro', many: 'encontros' } : noun;
  return plural(n, short.one, short.many);
}

const listed = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items.at(-1)}` : (items[0] ?? '');

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One line for each kind there is, with the number of `pick`; zero does not appear. */
function lines(
  counts: PlanCounts,
  species: number,
  pick: (count: Count) => number,
  more: (count: Count, noun: Noun) => string,
): string[] {
  return LISTED.filter((store) => pick(counts[store]) > 0).map((store) => {
    const noun = NOUNS[store];
    const n = pick(counts[store]);
    const of = store === 'licoes' ? `, de ${plural(species, 'espécie', 'espécies')}` : '';
    return `${plural(n, noun.one, noun.many)}${of}${more(counts[store], noun)}`;
  });
}

const speciesOfLessons = (backup: ValidBackup) =>
  new Set(backup.lessons.map((one) => one.sci)).size;

/** "34 encontros no álbum, 30 novos". */
export function contentLines(backup: ValidBackup, counts: PlanCounts): string[] {
  return lines(
    counts,
    speciesOfLessons(backup),
    (count) => count.total,
    ({ added }, { feminine }) => {
      if (!added) {
        return feminine ? ', nenhuma nova' : ', nenhum novo';
      }
      const end = feminine ? 'a' : 'o';
      return `, ${plural(added, `nov${end}`, `nov${end}s`)}`;
    },
  );
}

export function enteredLines(backup: ValidBackup, counts: PlanCounts): string[] {
  return lines(
    counts,
    speciesOfLessons(backup),
    (count) => count.added,
    () => '',
  );
}

export function hereLines(backup: ValidBackup, counts: PlanCounts): string[] {
  return lines(
    counts,
    speciesOfLessons(backup),
    (count) => count.here,
    () => '',
  );
}

function missingParts({ parts }: ValidBackup): string | null {
  const absent = Array.from({ length: parts.total }, (_, i) => i + 1).filter(
    (number) => !parts.present.includes(number),
  );
  if (!absent.length) {
    return null;
  }
  const one = absent.length === 1;
  const which = listed(absent.map(String));
  return `${one ? 'Falta a parte' : 'Faltam as partes'} ${which} de ${parts.total}. Os sons e as fotos ${
    one ? 'dela' : 'delas'
  } não entram agora. Quando achar ${one ? 'o arquivo' : 'os arquivos'}, importe de novo: só entra o que falta.`;
}

function unreadAtExport({ missing }: ValidBackup): string | null {
  const items = ALL.flatMap((store) => {
    // A photo counts once, even if both of its images failed.
    const n = new Set(missing.filter((one) => one.store === store).map((one) => one.key)).size;
    return n ? [counted(store, n)] : [];
  });
  return items.length ? `Quando o arquivo foi feito, não deu para ler ${listed(items)}.` : null;
}

const isFeminine = (store: StoreName) => store !== 'ensinadas' && NOUNS[store].feminine;

function damagedItems({ leftOut, trimmed }: ValidBackup): string[] {
  const out = ALL.flatMap((store) => {
    const n = leftOut[store];
    if (!n) {
      return [];
    }
    const end = isFeminine(store) ? 'a' : 'o';
    // What was learned is one thing, however many species.
    const many = n > 1 && store !== 'ensinadas';
    const were = many
      ? `estavam estragad${end}s no arquivo e ficaram de fora`
      : `estava estragad${end} no arquivo e ficou de fora`;
    return [`${capital(counted(store, n))} ${were}.`];
  });
  const cut = ALL.flatMap((store) => {
    const n = trimmed[store];
    if (!n) {
      return [];
    }
    const verb = n > 1 && store !== 'ensinadas' ? 'entraram' : 'entrou';
    return [`${capital(counted(store, n))} ${verb} sem um dado que estava estragado.`];
  });
  return [...out, ...cut];
}

export const splitPhotosText = (n: number): string =>
  n === 1
    ? 'Uma foto está dividida entre duas partes e ainda não entrou. Escolha todas as partes juntas.'
    : `${formatCount(n)} fotos estão divididas entre partes e ainda não entraram. Escolha todas as partes juntas.`;

/** The warnings that are plain text; those with names of species are apart. */
export function notices(backup: ValidBackup): string[] {
  return [missingParts(backup), unreadAtExport(backup), ...damagedItems(backup)].filter(
    (one) => one !== null,
  );
}

export const LEFT_OUT_LESSONS = {
  before: 'Os cantos ensinados de ',
  one: ' ainda não entram, porque você já ensinou esta espécie aqui.',
  many: ' ainda não entram, porque você já ensinou estas espécies aqui.',
  after: ' Guarde o arquivo para importar de novo mais tarde.',
};

export const HELD_LESSONS = {
  before: 'Os cantos ensinados de ',
  after: ' estão divididos entre partes e ainda não entraram. Escolha todas as partes juntas.',
};
