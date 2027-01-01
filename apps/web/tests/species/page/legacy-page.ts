// Runs abrirPagina() of pagina.js over a fake screen and returns the HTML it writes.

import { readLegacy, sliceLegacy } from '../../lib/legacy-source';

const json = (path: string) => JSON.parse(readLegacy(path));

export type LegacyInput = {
  sci: string;
  doModelo: Record<string, unknown> | null;
  situacao?: string | null;
  lugar?: { nome: string } | null;
  teste: boolean;
  ensinar: boolean;
  parecidas: string[];
  byPhoto: boolean;
  /** album.vezes(). */
  noAlbum?: number;
};

const source = readLegacy('pagina.js');
const page = source.slice(source.indexOf('const limpo')).replaceAll('export ', '');
const dossie = sliceLegacy('catalogo.js', 'export async function dossie', '\n}\n');
const codes = sliceLegacy('catalogo.js', 'const codigos', '\n');
const groups = sliceLegacy('grupos.js', 'export const grupoDe', '\n').replace('export ', '');

const open = new Function(
  'dados',
  'byPhoto',
  `${codes}
   ${dossie.replace('export ', '')}
   }
   ${groups}
   const palco = (qual, rotulo, classe = '') => \`<div class="palco \${classe}" data-palco="\${qual}" data-label="\${rotulo}"></div>\`;
   const conhecePelaFoto = async () => byPhoto.value, olhos = () => '', SEM_REDE = false;
   const mostrarCantos = async () => 0, cantosDoApp = async () => [], cantosDe = () => new Promise(() => {});
   const fotosDe = () => new Promise(() => {}), quandoChegar = () => {}, requestAnimationFrame = () => {};
   ${page}
   return abrirPagina;`,
);

const files = new Map<string, unknown>();
const dados = async (name: string) => {
  if (!files.has(name)) {
    files.set(name, json(`dados/${name}.json`));
  }
  return files.get(name);
};
const byPhoto = { value: false };
const abrirPagina = open(dados, byPhoto);

export async function legacyPage(input: LegacyInput): Promise<string> {
  byPhoto.value = input.byPhoto;
  const stub = { dataset: {} };
  const screen = {
    innerHTML: '',
    querySelector: (s: string) => (s === '[data-cena]' ? null : stub),
  };
  await abrirPagina(screen, {
    ...input,
    linhaDe: (sci: string) => `<row data-sci="${sci}"></row>`,
    vivo: () => true,
  });
  return screen.innerHTML;
}
