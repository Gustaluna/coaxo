// E8: the first screen with the model, listening, the sheets and the record just made, beside the
// current app. The microphone is the fake one (../fake-microphone.ts) and what the model answers is
// written here, so that both apps show exactly the same state.

import { type Page, test } from '@playwright/test';
import { feed, installMicrophone } from '../fake-microphone.ts';
import { fillStorage, RECIFE, STORED_DATA, type StoredData } from '../stored-data.ts';
import { LAUNCH_OPTIONS } from './gathered.ts';
import { compareScenes, type Scene, type Size } from './harness.ts';

test.use({ launchOptions: LAUNCH_OPTIONS });

const OTHER_SIZES: Size[] = [
  { width: 320, height: 568 },
  { width: 700, height: 900 },
  { width: 844, height: 390 },
];

// --- The data ---

const empty = (preferences: StoredData['preferences'], encounters: StoredData['encounters']) => ({
  ...STORED_DATA,
  records: [] as unknown as StoredData['records'],
  sounds: [],
  photos: [],
  encounters,
  lessons: [],
  taught: [],
  preferences,
});

const HERE = empty({ lugar: RECIFE }, []);
const NOWHERE = empty({}, []);
// With the species in the album, hearing it again is one more encounter.
const COLLECTED = empty({ lugar: RECIFE }, [
  { id: 1, sci: 'Boana faber', quando: 1, lugar: null, como: 'visto', situacao: null },
] as unknown as StoredData['encounters']);

// --- What the model answers ---

type Answer = {
  scores?: Record<string, number>;
  noise?: Record<string, number>;
  frog?: number;
};

/** "similar": the first two species that the app tells apart with difficulty. */
type Script = { answer: Answer | 'similar'; until?: number };

/** Runs in the page before the app: the listenings are answered here instead of by the model. */
function answerListenings() {
  type Message = { id: number; task?: string; tarefa?: string };
  const script = window as unknown as { __answer: unknown; __left: number };
  script.__left = Number.POSITIVE_INFINITY;
  let lists: Promise<{ names: string[]; noises: string[]; similar: string[] }> | null = null;
  const load = async () => {
    const json = async (path: string) => (await fetch(`/coaxo/${path}`)).json();
    const [model, extra, similar] = await Promise.all([
      json('modelo/especies.json'),
      json('modelo/extra.json'),
      json('dados/parecidas.json'),
    ]);
    const names: string[] = model.especies.map((one: { sci: string }) => one.sci);
    const known = new Set(names);
    for (const one of extra.especies as { sci: string }[]) {
      if (!known.has(one.sci)) {
        known.add(one.sci);
        names.push(one.sci);
      }
    }
    const pair = Object.entries(similar as Record<string, string[]>).find(
      ([sci, others]) => sci.startsWith('Boana') && known.has(sci) && known.has(others[0] ?? ''),
    );
    return { names, noises: model.ruidos, similar: [pair?.[0] ?? '', pair?.[1][0] ?? ''] };
  };
  const Inner = window.Worker;
  window.Worker = class extends Inner {
    postMessage(message: Message, more?: unknown) {
      const legacy = message.tarefa === 'ouvir';
      if (!legacy && message.task !== 'listen') {
        super.postMessage(message, more as Transferable[]);
        return;
      }
      if (script.__left <= 0) {
        return;
      }
      script.__left -= 1;
      // The fake microphone never sees this listening: count it here, so feed() waits for it.
      const { __fake: fake } = window;
      fake.pending += 1;
      lists ??= load();
      lists.then(({ names, noises, similar }) => {
        const asked = script.__answer as
          | 'similar'
          | { scores?: Record<string, number>; noise?: Record<string, number>; frog?: number };
        const answer =
          asked === 'similar'
            ? { scores: { [similar[0] as string]: 0.95, [similar[1] as string]: 0.85 } }
            : asked;
        const scores = Float32Array.from(names, (sci) => answer.scores?.[sci] ?? 0);
        const noise = Float32Array.from(noises, (name) => answer.noise?.[name] ?? 0);
        const frog = answer.frog ?? 0.95;
        const data = legacy
          ? { tipo: 'feito', id: message.id, valor: { notas: scores, barulho: noise, anuro: frog } }
          : { id: message.id, value: { scores, noise, frog } };
        this.dispatchEvent(new MessageEvent('message', { data }));
        setTimeout(() => {
          fake.pending -= 1;
        });
      });
    }
  };
}

// --- The steps ---

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    if (!document.querySelector('script[src*="/_next/"]')) {
      return document.readyState === 'complete';
    }
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
}

/** Writes the data and opens the app again over it, with the fake microphone and model. */
async function start(page: Page, data: StoredData = HERE, permission = '') {
  await fillStorage(page, data);
  await installMicrophone(page, { permission });
  await page.addInitScript(answerListenings);
  await page.reload();
  await hydrated(page);
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
}

/** Listens and gives each answer of the script until its second. */
async function listen(page: Page, scripts: Script[], data: StoredData = HERE) {
  await start(page, data);
  await page.click('#botao');
  await page.locator('#tela-ouvir[data-estado="ouvindo"]').waitFor();
  let from = 0;
  for (const { answer, until = 12 } of scripts) {
    await page.evaluate((next) => Object.assign(window, { __answer: next }), answer);
    await feed(page, until, from);
    from = until;
  }
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1500);
}

/** Makes the next message stay, so that it is in the picture of both apps. */
async function holdMessage(page: Page) {
  await page.evaluate(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      ms === 4200 ? 0 : wait(handler, ms, ...rest)) as typeof window.setTimeout;
  });
}

async function stop(page: Page) {
  await holdMessage(page);
  await page.click('#botao');
  await page.locator('#tela-gravacao:not([hidden]) [data-baixar]').waitFor({ timeout: 30_000 });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(2000);
}

const MODEL = /\/modelo\/ouvido\.onnx/;
const PLACE_MODEL = /\/modelo\/lugar\.onnx/;

/** The opening stops at 40%: part of the sound model and the weights arrive, the rest never. */
async function openingAt40(page: Page) {
  // 34e6 bytes are the whole of app.js; cabeca.bin has 5,020,312.
  await page.route(MODEL, (route) => route.fulfill({ body: Buffer.alloc(8_579_688) }));
  await page.route(PLACE_MODEL, () => undefined);
  await page.route(/\/modelo\/cabeca\.bin/, (route) => route.continue());
  await fillStorage(page, HERE);
  await page.reload();
  await hydrated(page);
  await page.getByText('40%').waitFor();
}

async function openingFails(page: Page) {
  // Last to answer: a progress arriving after the failure would write over its message.
  await page.route(MODEL, async (route) => {
    await new Promise((done) => setTimeout(done, 3000));
    await route.fulfill({ status: 404, body: '' });
  });
  await page.route(PLACE_MODEL, (route) => route.continue());
  await page.route(/\/modelo\/cabeca\.bin/, (route) => route.continue());
  await fillStorage(page, HERE);
  await page.reload();
  await hydrated(page);
  await page.getByText('tente de novo').waitFor();
}

/** A WAV of silence, 8 bits at 8 kHz. */
function silence(seconds: number): Buffer {
  const rate = 8000;
  const size = seconds * rate;
  const wav = Buffer.alloc(44 + size, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + size, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(size, 40);
  return wav;
}

const openFile = (page: Page, seconds: number) =>
  page
    .locator('#arquivo')
    .setInputFiles({ name: 'brejo.wav', mimeType: 'audio/wav', buffer: silence(seconds) });

// --- The scenes ---

const scene = (name: string, steps: Scene['steps'], more: Partial<Scene> = {}): Scene => ({
  name,
  steps,
  model: 'ready',
  ...more,
});

const FABER: Script[] = [{ answer: { scores: { 'Boana faber': 0.95 } } }];
const TWO: Script[] = [
  { answer: { scores: { 'Boana faber': 0.95 } }, until: 7 },
  { answer: { scores: { 'Rhinella marina': 0.95 } }, until: 13 },
];

compareScenes('e8', [
  scene('opening-40', openingAt40, { model: 'loading' }),
  scene('opening-failed', openingFails, { model: 'loading' }),
  scene('stopped', (page) => start(page)),
  scene('stopped-no-place', (page) => start(page, NOWHERE)),
  scene('asking', async (page) => {
    await start(page, HERE, 'ask');
    await page.click('#botao');
    await page.locator('#tela-ouvir[data-estado="pedindo"]').waitFor();
  }),
  ...['NotAllowedError', 'NotFoundError'].map((error) =>
    scene(`microphone-${error === 'NotFoundError' ? 'absent' : 'refused'}`, async (page) => {
      await start(page, HERE, error);
      await page.click('#botao');
      await page.locator('#folha[open]').waitFor();
    }),
  ),
  scene('listening-nothing', (page) => listen(page, [{ answer: { frog: 0.1 }, until: 5 }])),
  scene('listening-one', (page) => listen(page, FABER)),
  scene('listening-two', (page) => listen(page, TWO)),
  scene('listening-rivals', (page) => listen(page, [{ answer: 'similar' }])),
  scene('listening-doubt', (page) =>
    listen(page, [{ answer: { scores: { 'Boana faber': 0.08, 'Rhinella marina': 0.05 } } }]),
  ),
  scene('listening-noise', (page) =>
    listen(page, [{ answer: { noise: { chuva: 0.9 }, frog: 0.05 } }]),
  ),
  scene('more', async (page) => {
    await start(page);
    await page.click('#mais');
    await page.locator('#folha[open]').waitFor();
  }),
  scene('file-half', async (page) => {
    await start(page);
    await page.evaluate(() => Object.assign(window, { __answer: {}, __left: 19 }));
    await openFile(page, 40);
    await page.waitForFunction(
      () => (document.querySelector('#andamento') as HTMLProgressElement | null)?.value === 0.525,
    );
  }),
  scene('file-too-long', async (page) => {
    await start(page);
    await openFile(page, 41 * 60);
    await page.locator('#folha[open]').waitFor();
  }),
  scene('saved-record', async (page) => {
    await listen(page, FABER, COLLECTED);
    await stop(page);
  }),
  scene('loose-record', async (page) => {
    await page.addInitScript(() => {
      // The data of the test is already written: from the reload on, nothing new fits.
      IDBObjectStore.prototype.add = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
    });
    await listen(page, FABER);
    await stop(page);
  }),
  scene('listening-sizes', (page) => listen(page, TWO), { sizes: OTHER_SIZES }),
  scene('listening-red', async (page) => {
    await listen(page, TWO);
    await page.evaluate(() => document.documentElement.setAttribute('data-vermelha', ''));
    await page.waitForTimeout(500);
  }),
  // With the sound arriving, the throat and the eyes are retargeted at each block, and where each
  // transition starts depends on the frame it was cut in, on both apps: only what runs once the
  // screen is still is compared here.
  scene(
    'listening-motion',
    async (page) => {
      await listen(page, FABER);
      await page.evaluate(() => {
        const seen = (window as unknown as { fidelityAnimations: Map<string, number> })
          .fidelityAnimations;
        const note = seen.set.bind(seen);
        seen.clear();
        // The frog blinks when lots are drawn, and a busy computer cuts the blink short: only the
        // animations are noted. The blink itself is compared on the first screen, in E2.
        seen.set = (key, most) => (key.includes('"kind":"CSSTransition"') ? seen : note(key, most));
      });
      await page.waitForTimeout(1500);
    },
    { motion: true },
  ),
]);
