import { expect, test } from '@playwright/test';

test('releasing movement outside the slice stops input until a new press', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?slice=movement-feel&variant=snappy&seed=42');
  const canvas = page.frameLocator('.game-frame').locator('canvas');
  await expect(page.locator('[data-status]')).toHaveText(/CONNECTED|RUNNING/);
  await canvas.click();
  const events = page.locator('[data-events]');
  await page.keyboard.down('d');
  await page.clock.runFor(96);
  await page.locator('[data-command="pause"]').focus();
  await page.keyboard.up('d');
  // Give the player enough time to coast to a stop. A latched key crosses a gate.
  await page.clock.runFor(1800);
  await expect(events).not.toContainText('CHECKPOINTS');

  // Holding a key across a focus round trip sends auto-repeat on return.
  await canvas.click();
  await page.keyboard.down('d');
  await page.locator('[data-command="pause"]').focus();
  await canvas.click();
  await page.keyboard.down('d');
  await page.clock.runFor(1800);
  await page.keyboard.up('d');
  await expect(events).not.toContainText('CHECKPOINTS');

  await canvas.click();
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(1800);
  await page.keyboard.up('ArrowRight');
  await expect(events).toContainText('CHECKPOINTS');
});
