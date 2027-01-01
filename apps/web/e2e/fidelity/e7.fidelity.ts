// E7: "Registros", one record, "Álbum", one sticker and the marks of the album, beside the current
// app, over the same database on both sides (../stored-data.ts). The buttons that come later are
// not tapped, and the moment a pair of eyes blinks is drawn by lot: only its animation is compared.

import { type Page, test } from '@playwright/test';
import { fillStorage, RECIFE, STORED_DATA, type StoredData } from '../stored-data.ts';
import {
  GATHERED_MS,
  gatherLonger,
  LAUNCH_OPTIONS,
  openSpecies,
  showEverything,
} from './gathered.ts';
import { compareScenes, type Scene, type Size } from './harness.ts';

test.use({ launchOptions: LAUNCH_OPTIONS });

const OTHER_SIZES: Size[] = [
  { width: 320, height: 568 },
  { width: 700, height: 900 },
  { width: 844, height: 390 },
];

const LISBON = { nome: 'Lisboa, PT', lat: 38.7, lon: -9.14 };

// --- The data ---

const withAlbum = (
  encounters: StoredData['encounters'],
  preferences = STORED_DATA.preferences,
) => ({
  ...STORED_DATA,
  encounters,
  preferences,
});

const NAMES = [
  'Boana faber',
  'Boana raniceps',
  'Boana albomarginata',
  'Boana semilineata',
  'Boana boans',
  'Rhinella marina',
  'Rhinella diptycha',
  'Rhinella crucifer',
  'Leptodactylus fuscus',
  'Leptodactylus vastus',
  'Leptodactylus latrans',
  'Scinax x-signatus',
  'Scinax fuscovarius',
  'Physalaemus cuvieri',
  'Physalaemus albifrons',
  'Dendropsophus minutus',
  'Dendropsophus nanus',
  'Dendropsophus branneri',
  'Pithecopus nordestinus',
  'Phyllodytes luteolus',
  'Pristimantis ramagii',
  'Adelophryne baturitensis',
  'Elachistocleis cesarii',
  'Proceratophrys renalis',
  'Trachycephalus mesophaeus',
  'Pipa carvalhoi',
  'Lithobates palmipes',
  'Xenopus laevis',
  'Bufo bufo',
  'Pelophylax perezi',
];

const place = (i: number) =>
  [RECIFE, { nome: 'Olinda, PE', lat: -8, lon: -34.86 }, null][i % 3] as typeof RECIFE;
const WAYS = ['canto', 'foto', 'canto e foto', 'visto'];

/** The first species has many encounters, the second only one. */
function albumOf(count: number, preferences = STORED_DATA.preferences) {
  let id = 0;
  const encounters = NAMES.slice(0, count).flatMap((sci, i) =>
    Array.from({ length: i === 0 ? 12 : i === 1 ? 1 : 1 + (i % 2) }, (_, k) => {
      id += 1;
      return {
        id,
        sci,
        quando: new Date(2026, (i + k) % 12, 1 + ((i + k) % 27), (i * 5 + k * 3) % 24).getTime(),
        lugar: place(i + k),
        como: WAYS[(i + k) % 4],
        situacao: 'esperada',
        ...(k === 0 && i % 4 === 0 ? { certeza: { pct: 88, texto: 'provável' } } : {}),
      };
    }),
  );
  return withAlbum(encounters as StoredData['encounters'], preferences);
}

const EMPTY: StoredData = {
  ...STORED_DATA,
  records: [],
  sounds: [],
  photos: [],
  encounters: [],
  lessons: [],
  taught: [],
};
const THREE = STORED_DATA;
const THIRTY = albumOf(30);

// --- The steps ---

/** Writes the data and opens the app again over it. */
async function start(page: Page, data: StoredData, model: 'ready' | 'loading' = 'ready') {
  await fillStorage(page, data);
  await page.reload();
  await page.waitForFunction(() => {
    if (!document.querySelector('script[src*="/_next/"]')) {
      return document.readyState === 'complete';
    }
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
  if (model === 'ready') {
    await page.locator('body[data-pronto], body[data-place-ready]').waitFor({ timeout: 60_000 });
  }
  await gatherLonger(page);
}

/** After start(): its reload takes away what the condition redLight of the harness puts. */
async function turnRedLight(page: Page) {
  await page.evaluate(() => document.documentElement.setAttribute('data-vermelha', ''));
  await page.waitForTimeout(500);
}

const screen = (name: string) => `#tela-${name}:not([hidden])`;
const tab = (page: Page, name: string) => page.click(`nav [data-tela=${name}]`);

/** The mouse out of the way: on a wide screen what comes under it changes. */
const park = (page: Page) => page.mouse.move(0, 0);

/** Makes the next message stay, so that it is in the picture of both apps. */
async function holdMessage(page: Page) {
  await page.evaluate(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      // recado() of app.js and useToast ask for exactly this time to hide the message.
      ms === 4200 ? 0 : wait(handler, ms, ...rest)) as typeof window.setTimeout;
  });
}

async function openRecords(page: Page, data: StoredData = THREE) {
  await start(page, data);
  await tab(page, 'gravacoes');
  await page.locator(`${screen('gravacoes')} li >> nth=0`).waitFor();
  await page.waitForTimeout(GATHERED_MS);
}

/** Without the model of the photos both apps leave a photo not looked at where it is. */
async function openRecord(page: Page, id: number, data: StoredData = THREE) {
  await page.route(/\/modelo\/olho/, (route) => route.abort());
  await openRecords(page, data);
  await holdMessage(page);
  await page.locator(`[data-gravacao="${id}"]`).dispatchEvent('click');
  await page.locator(`${screen('gravacao')} [data-baixar]`).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(GATHERED_MS);
}

async function albumShown(page: Page) {
  await page.locator(`${screen('album')} .guardar-copia`).waitFor({ state: 'attached' });
}

async function openAlbum(
  page: Page,
  data: StoredData = THIRTY,
  model: 'ready' | 'loading' = 'ready',
) {
  await start(page, data, model);
  await tab(page, 'album');
  await albumShown(page);
  if (model === 'ready' && data.preferences.lugar) {
    await page.locator(`${screen('album')} [data-familia] >> nth=0`).waitFor();
  }
  await page.waitForTimeout(GATHERED_MS);
}

async function choose(page: Page, mark: string) {
  await page.locator(`#tela-album [${mark}]`).dispatchEvent('click');
  await page.locator(`#tela-album [${mark}][aria-pressed=true]`).waitFor();
  await albumShown(page);
  await page.waitForTimeout(GATHERED_MS);
}

async function openSticker(page: Page, sci: string, data: StoredData = THIRTY) {
  await openAlbum(page, data);
  await page.locator(`#tela-album [data-fig="${sci}"]`).first().dispatchEvent('click');
  await page.locator(`${screen('figurinha')} .figurinha`).waitFor();
  await page.waitForTimeout(GATHERED_MS);
}

/** Each step waits for its own request of photos to leave, as in the cards of E5. */
async function cardsShown(page: Page) {
  await park(page);
  const height = await page.locator('#tela-perto').evaluate((element) => element.scrollHeight);
  for (let top = 0; top <= height; top += 600) {
    await page.locator('#tela-perto').evaluate((element, y) => element.scrollTo(0, y), top);
    await page.waitForTimeout(1500);
  }
  await page.locator('#tela-perto').evaluate((element) => element.scrollTo(0, 0));
  await page.waitForTimeout(GATHERED_MS);
}

/** A recording stopped at a fixed second that says it is playing. */
async function playStill(page: Page) {
  await page.evaluate(() => {
    HTMLMediaElement.prototype.play = function play() {
      Object.defineProperty(this, 'paused', { configurable: true, get: () => false });
      this.currentTime = 2;
      // One event and no more drawing of the needle than the one of "play".
      this.dispatchEvent(new Event('play'));
      return Promise.resolve();
    };
  });
  await page.click('#tela-gravacao [data-tocar]');
  await park(page);
  await page.waitForTimeout(1000);
}

// --- The scenes ---

const scene = (name: string, steps: Scene['steps'], more: Partial<Scene> = {}): Scene => ({
  name,
  steps,
  model: 'ready',
  ...more,
});

const whole = { wholeScreen: true };

const records: Scene[] = [
  scene('records-empty', (page) => openRecords(page, EMPTY)),
  scene('records-full', (page) => openRecords(page), whole),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((id) =>
    scene(`record-${id}`, (page) => openRecord(page, id), whole),
  ),
  scene('record-gone-deleted', async (page) => {
    await openSticker(page, 'Rhinella marina', THREE);
    await page.locator('#tela-figurinha [data-gravacao="50"]').dispatchEvent('click');
    await page.getByText('Este registro não está mais no aparelho.').waitFor();
  }),
  scene('record-gone-never-kept', async (page) => {
    await openSticker(page, 'Boana boans', THREE);
    await page.locator('#tela-figurinha [data-gravacao="solta123"]').dispatchEvent('click');
    await page.getByText('Este registro não está mais no aparelho.').waitFor();
  }),
  scene('record-whole-photo', async (page) => {
    await openRecord(page, 4);
    await page.locator('#tela-gravacao [data-ver-foto] img').waitFor();
    await page.click('#tela-gravacao [data-ver-foto]');
    await page.locator('#folha img').waitFor();
    await park(page);
  }),
  scene('record-playing', async (page) => {
    await openRecord(page, 1);
    await playStill(page);
  }),
];

const albums: Scene[] = [
  scene('album-empty', (page) => openAlbum(page, { ...EMPTY, preferences: { lugar: RECIFE } })),
  scene('album-empty-mine', async (page) => {
    await openAlbum(page, { ...EMPTY, preferences: { lugar: RECIFE } });
    await choose(page, 'data-escopo=minhas');
  }),
  scene('album-empty-missing-none', async (page) => {
    await openAlbum(page, { ...EMPTY, preferences: { lugar: RECIFE } });
    await choose(page, 'data-mostrar=coladas');
  }),
  scene(
    'album-3',
    async (page) => {
      await openAlbum(page, THREE);
      await showEverything(page, '#tela-album');
    },
    whole,
  ),
  ...(['aqui', 'pais', 'minhas'] as const).flatMap((scope) =>
    (['todas', 'coladas', 'faltam'] as const)
      // "As minhas" has no filter.
      .filter((show) => scope !== 'minhas' || show === 'todas')
      .map((show) =>
        scene(
          `album-30-${scope}-${show}`,
          async (page) => {
            await openAlbum(page);
            if (scope !== 'aqui') {
              await choose(page, `data-escopo=${scope}`);
            }
            if (show !== 'todas') {
              await choose(page, `data-mostrar=${show}`);
            }
            // A whole country is too long to capture to the end: its end has its own scene.
            if (scope !== 'pais' || show === 'coladas') {
              await showEverything(page, '#tela-album');
            }
            await park(page);
          },
          { wholeScreen: scope !== 'pais' || show === 'coladas' },
        ),
      ),
  ),
  scene('album-medals-closed', async (page) => {
    await openAlbum(page);
    await park(page);
  }),
  scene('album-country-end', async (page) => {
    await openAlbum(page);
    await choose(page, 'data-escopo=pais');
    await park(page);
    await page
      .locator('#tela-album')
      .evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await page.waitForTimeout(GATHERED_MS);
  }),
  scene(
    'album-lisbon-country',
    async (page) => {
      await openAlbum(page, albumOf(30, { lugar: LISBON, capas: {} }));
      await choose(page, 'data-escopo=pais');
      await showEverything(page, '#tela-album');
    },
    whole,
  ),
  scene('album-families', async (page) => {
    await openAlbum(page);
    await page.locator('#tela-album [data-familias] >> nth=0').dispatchEvent('click');
    await page.locator('#folha [data-ir-familia] >> nth=0').waitFor();
    await park(page);
  }),
  scene('album-family-jump', async (page) => {
    await openAlbum(page);
    await choose(page, 'data-escopo=pais');
    await page.locator('#tela-album [data-familias] >> nth=0').dispatchEvent('click');
    await page.locator('#folha [data-ir-familia] >> nth=5').click();
    await park(page);
    await page.waitForTimeout(GATHERED_MS);
  }),
  scene(
    'album-no-place',
    async (page) => {
      await openAlbum(page, albumOf(30, {} as StoredData['preferences']));
      await showEverything(page, '#tela-album');
    },
    whole,
  ),
  scene('album-model-loading', (page) => openAlbum(page, THIRTY, 'loading'), { model: 'loading' }),
];

const stickers: Scene[] = [
  scene('sticker-missing', (page) => openSticker(page, 'Boana crepitans'), whole),
  scene('sticker-one', (page) => openSticker(page, 'Boana raniceps'), whole),
  scene('sticker-many', (page) => openSticker(page, 'Boana faber'), whole),
  scene('sticker-inaturalist-cover', (page) => openSticker(page, 'Rhinella marina', THREE), whole),
  scene('sticker-bar-focus', async (page) => {
    await openSticker(page, 'Boana faber');
    const bar = page.locator('#tela-figurinha .coluna[tabindex="0"]').first();
    await bar.scrollIntoViewIfNeeded();
    await page.keyboard.press('Tab');
    await bar.focus();
  }),
];

const BUTTONS: [name: string, open: (page: Page) => Promise<void>, selector: string][] = [
  ['record-play', (page) => openRecord(page, 1), '#tela-gravacao [data-tocar]'],
  ['record-delete', (page) => openRecord(page, 1), '#tela-gravacao [data-apagar]'],
  ['record-row', (page) => openRecords(page), '#tela-gravacoes [data-gravacao="1"]'],
  ['album-scope', (page) => openAlbum(page), '#tela-album [data-escopo=pais]'],
  ['album-sticker', (page) => openAlbum(page, THREE), '#tela-album .figurinha.colada >> nth=0'],
  ['album-export', (page) => openAlbum(page, THREE), '#tela-album [data-exportar]'],
  [
    'sticker-change',
    (page) => openSticker(page, 'Boana faber'),
    '#tela-figurinha .quieto >> nth=0',
  ],
];

const states: Scene[] = (['focus', 'hover'] as const).flatMap((state) =>
  BUTTONS.map(([name, open, selector]) =>
    scene(`${state}-${name}`, async (page) => {
      await open(page);
      await page.locator(selector).scrollIntoViewIfNeeded();
      if (state === 'focus') {
        // A key before, so that the focus shows its ring.
        await page.keyboard.press('Tab');
        await page.locator(selector).focus();
      } else {
        await page.locator(selector).hover();
      }
    }),
  ),
);

const marks: Scene[] = [
  ...[3, 12].map((count) =>
    scene(
      `home-${count}`,
      async (page) => {
        await start(page, count === 3 ? THREE : albumOf(12), 'loading');
        await page.waitForTimeout(1500);
      },
      { model: 'loading' },
    ),
  ),
  ...[
    ['here', ''],
    ['here-missing', 'faltam'],
  ].map(([name, group]) =>
    scene(
      name as string,
      async (page) => {
        await start(page, THIRTY);
        await tab(page, 'perto');
        await page.locator('#perto .bicho >> nth=0').waitFor();
        await page.waitForTimeout(GATHERED_MS);
        if (group) {
          await page.click(`[data-grupo="${group}"]`);
        }
        await cardsShown(page);
      },
      whole,
    ),
  ),
  ...[
    ['species-in-album', 'Boana faber'],
    ['species-not-in-album', 'Boana crepitans'],
  ].map(([name, sci]) =>
    scene(
      name as string,
      async (page) => {
        // Without lessons: the sentence about what was taught on this device is of E12.
        await start(page, { ...THIRTY, lessons: [], taught: [] });
        await openSpecies(page, sci as string);
        await showEverything(page);
      },
      whole,
    ),
  ),
];

const conditions: Scene[] = [
  // The card of a missing sticker opens the same screen again: one "back" stays on it.
  scene('sticker-missing-tapped', async (page) => {
    await openSticker(page, 'Boana crepitans');
    await page.click('#tela-figurinha .figurinha');
    await page.waitForTimeout(GATHERED_MS);
    await page.click('#tela-figurinha [data-voltar]');
    await park(page);
    await page.waitForTimeout(GATHERED_MS);
  }),
  scene('album-other-sizes', (page) => openAlbum(page), { sizes: OTHER_SIZES }),
  scene('record-other-sizes', (page) => openRecord(page, 5), { sizes: OTHER_SIZES }),
  scene('sticker-other-sizes', (page) => openSticker(page, 'Boana faber'), { sizes: OTHER_SIZES }),
  scene('album-red', async (page) => {
    await openAlbum(page);
    await turnRedLight(page);
  }),
  scene('record-red', async (page) => {
    await openRecord(page, 5);
    await turnRedLight(page);
  }),
  scene(
    'album-motion',
    async (page) => {
      await start(page, THIRTY);
      // The frog of the first screen opens its eyes and blinks when the current app is ready: that
      // screen with the model ready is of E8. Only what moves from "Álbum" on is counted, so the
      // count starts in the same instant as the tap, which takes the frog off the screen.
      await page.waitForTimeout(1000);
      await page.evaluate(() => {
        (
          window as unknown as { fidelityAnimations: Map<string, number> }
        ).fidelityAnimations.clear();
        document.querySelector<HTMLElement>('nav [data-tela=album]')?.click();
      });
      await albumShown(page);
      await page.waitForTimeout(GATHERED_MS);
      await park(page);
      // Down to stickers still missing. The clock is stopped, and both apps would take the scroll
      // as still going on: it is moved a minute ahead, and then a pair of eyes blinks.
      await page.locator('#tela-album').evaluate((element) => element.scrollTo(0, 900));
      await page.waitForTimeout(500);
      await page.clock.setFixedTime(new Date('2026-12-31T21:01:00-03:00'));
      await page.waitForFunction(() => document.querySelector('#tela-album .piscando'), null, {
        polling: 'raf',
        timeout: 60_000,
      });
    },
    { motion: true },
  ),
];

compareScenes('e7', [...records, ...albums, ...stickers, ...states, ...marks, ...conditions]);
