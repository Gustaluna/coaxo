// The functions of the current app, run from its own source, each call with fresh state.
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

const data = async (name: string) => JSON.parse(readLegacy(`dados/${name}.json`));

const plain = (source: string) => source.replace(/^import .*$/gm, '').replace(/export /g, '');

// The names are those of the current app; only the tests use them.
// biome-ignore lint/suspicious/noExplicitAny: untyped code of the current app
type Legacy = any;

export function legacyChances(): Legacy {
  return new Function(
    'dados',
    `${plain(readLegacy('juntar.js'))}
     return { abrirRegua, dizer, chanceDoCanto, chanceDaCandidata, pesoDoLugar, chancesDaFoto,
       corteDoAnuro, reguaDaFoto, cruzar, confirmarCanto };`,
  )(data);
}

export function legacyDecider(): Legacy {
  return new Function(
    `${plain(readLegacy('decisao.js'))}
     return { REGRAS, regraDoLugar, certeza, Decisor, conferirNome };`,
  )();
}

/** interpretar() and juntarTudo(), over the ruler already read. */
export async function legacyReading(): Promise<Legacy> {
  const chances = legacyChances();
  await chances.abrirRegua();
  const situacoesEm = new Function(
    'dados',
    `${plain(sliceLegacy('catalogo.js', 'export const semAcento', '/* ------------------------------------------------------------------ mapa'))}
     ${plain(sliceLegacy('catalogo.js', '// Cada anel vem', '/* ----------------------------------------------- tudo sobre'))}
     return situacoesEm;`,
  )(data);
  const semanaDoAno = new Function(
    `${plain(sliceLegacy('lugar.js', 'export const semanaDoAno', 'let lista;'))}
     return semanaDoAno;`,
  )();
  const names = Object.keys(chances);
  return new Function(
    ...names,
    'dados',
    'situacoesEm',
    'semanaDoAno',
    `${plain(sliceLegacy('foto.js', '// O que já se sabe do lugar', '/* --------------------------------------------------------- enquadrar'))}
     ${plain(sliceLegacy('registro.js', '// Tudo o que um registro diz', 'export function criarRegistro'))}
     return { interpretar, juntarTudo };`,
  )(...names.map((name) => chances[name]), data, situacoesEm, semanaDoAno);
}
