// The two buttons of the header: place and settings.

import { expect, test } from '@playwright/test';

const NEW_APP = '/coaxo/';
const NOT_MIGRATED = 'Esta parte ainda está sendo feita.';

test('the header buttons work with the keyboard alone', async ({ page }) => {
  await page.goto(NEW_APP, { waitUntil: 'networkidle' });
  const toast = page.locator('#recado');
  await page.locator('#abrir-lugar').focus();
  await page.keyboard.press('Enter');
  await expect(toast).toHaveText(NOT_MIGRATED);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Ajustes' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(toast).toHaveText(NOT_MIGRATED);
});
