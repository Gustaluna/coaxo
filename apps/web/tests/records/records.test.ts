// The list and one record, against listar() and abrir() of registro.js themselves.

import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { candidateChance, toChance } from '@/certainty/chance';
import type { PhotoReading } from '@/certainty/read-photo';
import type { RecordReading } from '@/certainty/read-record';
import type { AppSpecies } from '@/lib/app-species';
import { RecordBody, type RecordBodyProps } from '@/records/RecordBody';
import { RecordList } from '@/records/RecordsScreen';
import type { Encounter, StoredRecord } from '@/storage/types.ts';
import { STORED_DATA } from '../../e2e/stored-data';
import { sliceLegacy } from '../lib/legacy-source';
import { legacyModel } from '../species/legacy-species';

vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({ open: () => undefined }) }));

const EYES = '<eyes></eyes>';
const MARKS = (
  'acoes agulha aro bloco bolinha cartao cheio combina duvida feitos forte foto-registro grau ' +
  'laranja leito legenda-bolinhas ligado linha lista marca-teste mini momentos nome onda perigo ' +
  'quieto raro recuo retrato-registro rivais soltos sub suave toca-som vazio vermelha voltar'
).split(' ');

/** The HTML without what only the style needs, and with the attributes in one order. */
function bare(html: string): string {
  return html
    .replace(/<svg [^>]*olhos[^>]*>.*?<\/svg>/g, EYES)
    .replace(/<circle([^>]*?)\s*\/>/g, '<circle$1></circle>')
    .replace(/<([a-z0-9]+)((?:\s+[^<>]*?)?)\s*\/?>/gi, (_, tag: string, attributes: string) => {
      const kept = [...attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].flatMap(
        ([, name = '', value = '']) => {
          if (name === 'type' || name === 'style') {
            return [];
          }
          if (name === 'class') {
            const marks = value.split(/\s+/).filter((one) => MARKS.includes(one));
            return marks.length ? [`class="${marks.sort().join(' ')}"`] : [];
          }
          return [`${name}="${value}"`];
        },
      );
      return `<${[tag, ...kept.sort()].join(' ')}>`;
    })
    .replace(/>\s+</g, '><')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .trim();
}

const render = (node: ReactNode) => bare(renderToStaticMarkup(node));

let model: AppSpecies[];
let species: Map<string, AppSpecies>;

beforeAll(async () => {
  model = (await legacyModel()).species as unknown as AppSpecies[];
  species = new Map(model.map((one) => [one.sci, one]));
});

/** The functions of app.js that registro.js is lent. */
function legacyApp() {
  const limits = new Function(
    `return {${sliceLegacy('decisao.js', 'poucasAmostras:', 'temAnuro:')}};`,
  )();
  const rarity = {
    rara: { cor: 'laranja', texto: 'incomum aqui' },
    longe: { cor: 'vermelha', texto: 'rara aqui' },
    fora: { cor: 'vermelha', texto: 'fora da área conhecida' },
  };
  const made = new Function(
    'especies',
    'indice',
    'olhos',
    'RARIDADE',
    'REGRAS',
    `const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => \`&#\${c.charCodeAt(0)};\`);
     ${sliceLegacy('app.js', 'const emTeste', 'const medida')}
     ${sliceLegacy('app.js', 'const medida', 'const marcas')}
     ${sliceLegacy('app.js', 'const marcas', 'const nomeCurto')}
     ${sliceLegacy('app.js', 'const nomeCurto', 'async function')}
     ${sliceLegacy('app.js', 'const rivais = l', 'async function parar')}
     ${sliceLegacy('app.js', 'const BARULHO', 'const novoDecisor')}
     return { linhaDe, nomeCurto, rivais, retrato, legendaBolinhas, BARULHO };`,
  )(model, new Map(model.map((one, i) => [one.sci, i])), () => EYES, rarity, limits);
  return { ...made, RARIDADE: rarity };
}

type Legacy = {
  listar(): Promise<void>;
  abrir(state: { id: number }, alive: () => boolean): Promise<void>;
};

/** criarRegistro() of registro.js, with a screen that only keeps what is written into it. */
function legacyRecords(
  records: StoredRecord[],
  reading: RecordReading | null,
  encounters: Encounter[],
) {
  const lent = legacyApp();
  const part = { style: {}, isConnected: false };
  const screen = {
    innerHTML: '',
    scrollTop: 0,
    querySelector: () => part,
    querySelectorAll: () => [],
  };
  const app = {
    ...lent,
    $: () => screen,
    olhos: () => EYES,
    olhar: () => undefined,
    especies: () => model,
    indice: () => new Map(model.map((one, i) => [one.sci, i])),
    album: {
      pronto: Promise.resolve(),
      reler: async () => undefined,
      encontroDe: (id: number) => encounters.filter((one) => one.gravacao === id),
      vezes: (sci: string) => encounters.filter((one) => one.sci === sci).length,
    },
  };
  const vault = {
    listar: async () => records,
    pegarFicha: async (id: number) => structuredClone(records.find((one) => one.id === id)),
    pegarSom: async () => new Blob([new Uint8Array(48)]),
    pegarFoto: async () => null,
  };
  const create = new Function(
    'cofre',
    'juntarTudo',
    'RARIDADE',
    'chanceDaCandidata',
    'desenharParado',
    'Audio',
    'quandoChegar',
    `${sliceLegacy('registro.js', 'const limpo', '// Tudo o que um registro diz')}
     ${sliceLegacy('registro.js', 'export function criarRegistro', '  return { listar, abrir').replace('export ', '')}
     return { listar, abrir }; }
     return criarRegistro;`,
  )(
    vault,
    async () => structuredClone(reading),
    lent.RARIDADE,
    (order: number) => candidateChance(order, null),
    () => undefined,
    class {},
    () => undefined,
  );
  return { screen, ...(create(app) as Legacy) };
}

const photoReading = (
  list: [string, number][],
  more: Partial<PhotoReading> = {},
): PhotoReading => ({
  tipo: 'anuro',
  lista: list.map(([sci, p]) => ({ sci, situacao: 'esperada', ...toChance(p) })),
  bruto: list,
  genero: { nome: 'Boana', irmas: 1, ...toChance(0.2) },
  ...more,
});

/** What the record says, as a stand-in for the rules of confidence (part P2). */
function readingOf(record: StoredRecord, photos: PhotoReading[] = []): RecordReading {
  return {
    cantos: record.achados.map((one) => ({ ...one, c: toChance(one.melhor) })),
    fotos: (record.fotos ?? [])
      .filter((one) => one.olhar)
      .map((one, i) => ({
        ...one,
        r: photos[i] ?? photoReading(one.olhar?.especies ?? []),
      })),
  };
}

const quiet = {
  back: () => undefined,
  openSpecies: () => undefined,
  openSticker: () => undefined,
  paste: () => undefined,
  compare: () => undefined,
  download: () => undefined,
  remove: () => undefined,
  adjustPhoto: () => undefined,
  confirmFrog: () => undefined,
  addPhoto: () => undefined,
  teach: () => undefined,
  showPhoto: () => undefined,
  toggle: () => undefined,
  recordSong: () => undefined,
};

async function compare(
  record: StoredRecord,
  reading: RecordReading = readingOf(record),
  encounters: Encounter[] = [],
) {
  const legacy = legacyRecords([record], reading, encounters);
  await legacy.abrir({ id: record.id as number }, () => true);
  const none = { current: null };
  const props: RecordBodyProps = {
    record,
    reading,
    species,
    ruler: null,
    encounters,
    photos: [],
    song: {
      canvas: none,
      needle: none,
      now: none,
      playing: false,
      toggle: async () => undefined,
      pause: () => undefined,
      seek: () => undefined,
    },
    actions: quiet,
  };
  const mine = render(createElement(RecordBody, props));
  expect(mine).toBe(bare(legacy.screen.innerHTML));
  return mine;
}

const stored = (id: number) =>
  structuredClone(STORED_DATA.records.find((one) => one.id === id)) as unknown as StoredRecord;
const encounters = STORED_DATA.encounters as unknown as Encounter[];

describe('one record, as abrir() writes it', () => {
  it('song with findings, with what is already in the album', async () => {
    const html = await compare(stored(1), undefined, encounters);
    expect(html).toContain('2 espécies');
    expect(html).toContain('No álbum, 2 encontros');
    expect(html).toContain('Colar no álbum');
  });

  it('rivals, confirmation by the photo, moments beyond 12 and a rare species', async () => {
    const record = stored(1);
    record.achados[0] = {
      ...(record.achados[0] as StoredRecord['achados'][number]),
      situacao: 'longe',
      rivais: ['Boana boans', 'Rhinella marina', 'Nada disso', 'Boana cinerascens'],
      momentos: Array.from({ length: 15 }, (_, i) => [i, i + 3] as [number, number]),
    };
    const reading = readingOf(record);
    Object.assign(reading.cantos[0] as object, { comFoto: true });
    const html = await compare(record, reading);
    expect(html).toContain('legenda-bolinhas');
    expect(html).toContain('Confirmada também pela foto.');
  });

  it('found with no place chosen: no mark of rarity and no legend', async () => {
    for (const id of [3, 10]) {
      const html = await compare(stored(id));
      expect(html).not.toContain('bolinha');
    }
  });

  it('no finding, only candidates with 30, 15 and 10%', async () => {
    const html = await compare(stored(2));
    expect(html).toContain('Tem anuro, mas qual?');
    expect(html).toContain('<b>30%</b>');
    expect(html).toContain('<b>10%</b>');
  });

  it('the example: no album, no teaching', async () => {
    const html = await compare(stored(3));
    expect(html).not.toContain('Colar no álbum');
    expect(html).not.toContain('Ensinar');
  });

  it('no finding but an anuran', async () => {
    const record = { ...stored(6), anuro: true };
    expect(await compare(record)).toContain('não soa como nenhuma');
  });

  it('nothing at all: the noise, and the hint only without a place', async () => {
    expect(await compare(stored(6))).toContain('A chuva está cobrindo os cantos.');
    const nowhere = await compare({ ...stored(6), lugar: null, barulho: null });
    expect(nowhere).toContain('Escolher o seu lugar também ajuda.');
  });

  it('only a photo', async () => {
    const html = await compare(stored(4), undefined, encounters);
    expect(html).toContain('Gravar o canto dele');
    expect(html).toContain('Apagar a foto');
  });

  it('only a photo, without a clear species, with a genus and in doubt', async () => {
    const record = stored(4);
    const unclear = photoReading(
      [
        ['Boana faber', 0.3],
        ['Boana boans', 0.25],
        ['Boana cinerascens', 0.03],
      ],
      { genero: { nome: 'Boana', irmas: 3, ...toChance(0.75) }, duvidaBicho: 'um lagarto' },
    );
    expect(await compare(record, readingOf(record, [unclear]))).toContain('Do gênero');
    const alone = photoReading([['Boana faber', 0.3]]);
    const html = await compare(record, readingOf(record, [alone]));
    expect(html).toContain('Anuro, mas qual?');
    expect(html).toContain('As mais parecidas');
  });

  it('a species the app only knows by photo', async () => {
    const record = stored(4);
    const only = photoReading([['Nada disso', 0.8]]);
    expect(await compare(record, readingOf(record, [only]))).toContain(
      'o app só a reconhece por foto',
    );
  });

  it.each([
    ['girino', 'Um girino', 'Parece um girino'],
    ['ovos', 'Uma desova', 'Parece uma desova'],
    ['outro', 'Não parece um anuro', 'Parece mais um lagarto'],
  ] as const)('a photo of %s', async (tipo, title, heading) => {
    const record = stored(9);
    const reading = readingOf(record, [
      { tipo, parece: 'um lagarto', lista: [], bruto: [] } satisfies PhotoReading,
    ]);
    const html = await compare(record, reading);
    expect(html).toContain(title);
    expect(html).toContain(heading);
  });

  it.each([
    ['sim', 'A foto e o canto combinam.'],
    ['nao', 'Este não é o bicho que mais aparece'],
  ] as const)('photo and sound, agreeing: %s', async (combina, text) => {
    const record = stored(5);
    const reading = readingOf(record);
    Object.assign(reading.fotos[0] as object, { combina });
    const html = await compare(record, reading, encounters);
    expect(html).toContain(text);
    expect(html).toContain('No canto');
  });

  it('two photos are numbered', async () => {
    const record = stored(5);
    record.fotos = [...(record.fotos ?? []), ...(stored(4).fotos ?? [])];
    expect(await compare(record)).toContain('Na foto 2');
  });

  it('a photo not looked at yet is left out', async () => {
    const record = stored(7);
    const html = await compare({ ...record, fotos: [] });
    expect(html).not.toContain('foto-registro');
  });

  it('the file of the photo is gone: the circle stays empty', async () => {
    const html = await compare(stored(8));
    expect(html).toContain('aria-label="Ver a foto inteira" class="retrato-registro"');
    expect(html).not.toContain('<img');
  });
});

describe('the list, as listar() writes it', () => {
  async function compareList(records: StoredRecord[]) {
    const legacy = legacyRecords(records, null, []);
    const list = { innerHTML: '', querySelectorAll: () => [] };
    Object.assign(legacy.screen, list);
    await legacy.listar();
    const mine = render(
      createElement(RecordList, { records, species, onOpen: () => undefined }),
    ).replace(/^<ul[^>]*>|<\/ul>$/g, '');
    expect(mine).toBe(bare(legacy.screen.innerHTML));
    return mine;
  }

  it('has a record of each origin, with names, faces and places', async () => {
    const records = STORED_DATA.records.map((one) => stored(one.id));
    expect(new Set(records.map((one) => one.origem))).toEqual(
      new Set(['microfone', 'arquivo', 'exemplo', 'foto']),
    );
    const html = await compareList(records);
    expect(html).toContain('Nenhum anuro reconhecido');
    expect(html).toContain(', com foto');
    expect(html).toContain('exemplo gravado na Guiana Francesa');
  });

  it('names three species and counts the rest; unnamed ones say what they can', async () => {
    const many = stored(1);
    many.achados = ['Boana faber', 'Boana boans', 'Rhinella marina', 'Nada disso', 'Outra'].map(
      (sci) => ({ ...(many.achados[0] as StoredRecord['achados'][number]), sci }),
    );
    const heard = { ...stored(6), id: 60, anuro: true };
    const photo = { ...stored(9), id: 90, parece: undefined };
    const html = await compareList([many, heard, photo]);
    expect(html).toContain('e mais 2');
    expect(html).toContain('Anuro sem nome certo');
    expect(html).toContain('Foto sem nome certo');
  });

  it('says where things will appear when there is none', async () => {
    expect(await compareList([])).toContain('Suas gravações e fotos aparecem aqui');
  });
});
