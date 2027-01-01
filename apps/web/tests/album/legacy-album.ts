// Runs the whole album.js of the current app over made-up encounters and a fake screen, and gives
// the HTML it writes.

import type { Encounter } from '@/storage/types';
import { readLegacy } from '../lib/legacy-source';

type Card = Record<string, unknown>;

export type LegacyWorld = {
  species: Card[];
  data: Record<string, unknown>;
  here: { sci: string; situacao: string }[];
  country: string | null;
  place: { nome: string; lat: number; lon: number } | null;
  encounters: Encounter[];
  scope: string;
};

class FakeScreen {
  html = '';
  hidden = false;
  scrollTop = 0;
  set innerHTML(value: string) {
    this.html = value;
  }
  get innerHTML(): string {
    return this.html;
  }
  insertAdjacentHTML(_where: string, value: string): void {
    this.html += value;
  }
  querySelector(): null {
    // No page built before: each call writes the whole screen again.
    return null;
  }
  querySelectorAll(): never[] {
    return [];
  }
  addEventListener(): void {
    // Nothing scrolls here.
  }
  get lastElementChild() {
    return { firstElementChild: {} };
  }
}

const source = readLegacy('album.js')
  .replace(/^import .*$/gm, '')
  .replace(/^export /gm, '');

/** The sticky names and the photos are watched by the browser: nothing to do here. */
const fakeObserver = class {
  observe(): void {
    // Nothing is ever seen.
  }
  disconnect(): void {
    // Nothing is watched.
  }
};

export function legacyAlbum(world: LegacyWorld) {
  const screens: Record<string, FakeScreen> = {};
  const $ = (id: string) => {
    screens[id] ??= new FakeScreen();
    return screens[id];
  };
  const queue: (() => void)[] = [];
  const names = {
    dados: async (name: string) => world.data[name],
    cofre: { encontros: async () => world.encounters.map((one) => ({ ...one })) },
    RARIDADE: {
      rara: { cor: 'laranja', texto: 'incomum aqui' },
      longe: { cor: 'vermelha', texto: 'rara aqui' },
      fora: { cor: 'vermelha', texto: 'fora da área conhecida' },
    },
    silabas: new Function(
      `${readLegacy('vigia.js')
        .match(/export const silabas[\s\S]*?;\n/)?.[0]
        ?.replace('export ', '')}; return silabas;`,
    )(),
    olhos: () => '',
    quandoChegar: () => undefined,
    desenharMapa: () => undefined,
    credito: () => '',
    fotosDe: async () => ({ fotos: [] }),
    paginaDaFoto: () => '',
    matchMedia: () => ({ matches: false }),
    setInterval: () => 0,
    setTimeout: (run: () => void) => queue.push(run),
    IntersectionObserver: fakeObserver,
    getComputedStyle: () => ({ paddingTop: '0', top: '0' }),
    document: {},
    localStorage: {},
  };
  const create = new Function(...Object.keys(names), `${source}; return criarAlbum;`)(
    ...Object.values(names),
  );
  const saved: Record<string, unknown> = { escopo: world.scope };
  const index = new Map(world.species.map((one, i) => [one.sci as string, i]));
  const album = create({
    $,
    especies: () => world.species,
    indice: () => index,
    prefs: { lugar: world.place },
    lembrar: (name: string, otherwise: unknown) => saved[name] ?? otherwise,
    anotar: () => undefined,
    daqui: () => world.here,
    pais: () => world.country,
    reconhece: (sci: string) => index.has(sci),
    miniatura: async () => null,
    folha: () => undefined,
    recado: () => undefined,
  });

  const drain = () => {
    while (queue.length) {
      queue.shift()?.();
    }
  };

  return {
    async screen(show: string): Promise<string> {
      // toque() makes the screen again without being waited for; the next abrir() wins.
      await album.toque({ mostrar: show });
      await album.abrir();
      drain();
      return $('tela-album').html;
    },
    async sticker(sci: string): Promise<string> {
      await album.abrirFigurinha({ sci }, () => true);
      return $('tela-figurinha').html;
    },
  };
}
