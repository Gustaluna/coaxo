// The two buttons of the header: place and settings.

import { expect, test } from '@playwright/test';

const NEW_APP = '/coaxo/';

test('the header buttons work with the keyboard alone', async ({ page }) => {
  await page.goto(NEW_APP, { waitUntil: 'networkidle' });
  const sheet = page.locator('#folha');
  const place = page.locator('#abrir-lugar');
  await place.focus();
  await page.keyboard.press('Enter');
  await expect(sheet.getByRole('heading', { name: 'Onde você está?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(place).toBeFocused();

  await page.keyboard.press('Tab');
  const settings = page.getByRole('button', { name: 'Ajustes' });
  await expect(settings).toBeFocused();
  await page.keyboard.press('Space');
  await expect(sheet.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
});

test('the place button is lit until there is a place', async ({ page }) => {
  await page.goto(NEW_APP, { waitUntil: 'networkidle' });
  const button = page.locator('#abrir-lugar');
  await expect(button).toHaveText('Escolher lugar');
  await expect(button).toHaveAttribute('data-falta', '');

  await page.evaluate(() =>
    localStorage.setItem('coaxo-lugar', '{"nome":"Olinda, PE","lat":-8,"lon":-34.86}'),
  );
  await page.reload({ waitUntil: 'networkidle' });
  await expect(button).toHaveText('Olinda, PE');
  await expect(button).not.toHaveAttribute('data-falta');
});
