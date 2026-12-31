// The songs of the new app (part P5 of E2), through the sheet "Que tipos de canto existem?".

import { expect, type Page, test } from '@playwright/test';

declare global {
  interface Window {
    players: HTMLAudioElement[];
  }
}

const FAILED = 'Não consegui tocar este canto. Confira a internet.';

/** Opens the groups page, keeping every Audio the app creates, to ask it whether it plays. */
async function openGroups(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.players = [];
    window.Audio = class extends Audio {
      constructor() {
        super();
        window.players.push(this);
      }
    };
  });
  await page.goto('/coaxo/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
  await expect(page.locator('[data-tipos-de-canto]')).toBeVisible();
}

async function openSheet(page: Page): Promise<void> {
  await page.locator('[data-tipos-de-canto]').click();
  await expect(page.locator('#folha .tipo')).toHaveCount(8);
}

const audio = (page: Page) =>
  page.evaluate(() => {
    const [player, ...others] = window.players;
    return {
      players: others.length + (player ? 1 : 0),
      playing: Boolean(player && !player.paused),
      time: player?.currentTime ?? 0,
      file: player?.src.split('/').pop(),
    };
  });

const example = (page: Page, type: string) =>
  page.getByRole('button', { name: `Ouvir um exemplo de ${type}` });

const marked = (page: Page) => page.locator('#folha .bola.tocando');

test('the sheet has the 8 types in order, with an example to hear in 7', async ({ page }) => {
  await openGroups(page);
  await openSheet(page);

  await expect(page.locator('#folha .tipo h3')).toHaveText([
    'Canto de anúncio',
    'Canto territorial',
    'Canto de encontro',
    'Canto de corte',
    'Canto de soltura',
    'Grito de agonia',
    'Canto de alarme',
    'Canto de chuva',
  ]);
  await expect(page.locator('#folha [data-exemplo]')).toHaveCount(7);
  await page.locator('#folha [data-fechar]').click();
  await expect(page.locator('#folha')).toBeHidden();
});

test('plays one song at a time, and stops on the second tap and at the end', async ({ page }) => {
  await openGroups(page);
  await openSheet(page);
  const first = example(page, 'canto de anúncio');
  const other = example(page, 'canto territorial');

  await first.click();
  await expect(first).toHaveClass(/tocando/);
  await expect.poll(async () => (await audio(page)).time).toBeGreaterThan(0.3);

  await first.click();
  await expect(marked(page)).toHaveCount(0);
  const stopped = await audio(page);
  expect(stopped.playing).toBe(false);

  // As in the current app, the same song goes on from where it stopped.
  await first.click();
  expect((await audio(page)).time).toBeGreaterThanOrEqual(stopped.time);

  await other.click();
  await expect(other).toHaveClass(/tocando/);
  await expect(marked(page)).toHaveCount(1);
  await expect.poll(async () => (await audio(page)).playing).toBe(true);
  expect((await audio(page)).players).toBe(1);

  // Faster, so that the test does not wait for the whole song. Seeking would not do: the local
  // server does not answer range requests.
  await page.evaluate(() => {
    const [player] = window.players;
    if (player) {
      player.playbackRate = 8;
    }
  });
  await expect(marked(page)).toHaveCount(0);
});

test('says so when the song cannot be downloaded', async ({ page }) => {
  await openGroups(page);
  await openSheet(page);
  await page.route('**/cantos/*.mp3', (route) => route.abort());

  await example(page, 'canto de anúncio').click();

  await expect(page.locator('#recado')).toHaveText(FAILED);
  await expect(marked(page)).toHaveCount(0);
});

test('a second tap while the song downloads stops it and shows the message', async ({ page }) => {
  await openGroups(page);
  await openSheet(page);
  // Never answered: the song stays downloading.
  await page.route('**/cantos/*.mp3', () => undefined);
  const first = example(page, 'canto de anúncio');

  await first.click();
  await expect(first).toHaveClass(/tocando/);
  await first.click();

  await expect(page.locator('#recado')).toHaveText(FAILED);
  await expect(marked(page)).toHaveCount(0);
});

test('closing the sheet keeps the song; opening it again stops it', async ({ page }) => {
  await openGroups(page);
  await openSheet(page);
  await example(page, 'canto de anúncio').click();
  await expect.poll(async () => (await audio(page)).playing).toBe(true);

  await page.locator('#folha [data-fechar]').click();
  expect((await audio(page)).playing).toBe(true);

  await openSheet(page);
  expect((await audio(page)).playing).toBe(false);
  await expect(marked(page)).toHaveCount(0);
});

test('leaving the screen stops the song', async ({ page }) => {
  await openGroups(page);
  await openSheet(page);
  await example(page, 'canto de anúncio').click();
  await expect.poll(async () => (await audio(page)).playing).toBe(true);

  await page.goBack();

  await expect(page.getByRole('heading', { name: 'Quem está cantando?' })).toBeVisible();
  await expect.poll(async () => (await audio(page)).playing).toBe(false);
  await expect(page.locator('.tocando')).toHaveCount(0);
});
