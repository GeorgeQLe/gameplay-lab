import { expect, test } from '@playwright/test';

test('connects a slice, records stable checks, and saves an immutable run', async ({ page }) => {
  await page.goto('/?slice=movement-feel&variant=snappy&seed=42');
  await expect(page.locator('[data-status]')).toHaveText(/CONNECTED|RUNNING/);
  await expect(page.locator('.game-frame')).toHaveAttribute('src', /seed=42/);
  await page.locator('[data-check="responsive-direction"]').check();
  await page.locator('[data-verdict="pass"]').click();
  await page.locator('.note textarea').fill('repeatable browser run');
  await page.locator('[data-save-run]').click();
  const runs = await page.evaluate(() => JSON.parse(localStorage.getItem('gameplay-lab:gameplay-lab:__runs__') ?? '[]'));
  expect(runs).toHaveLength(1);
  expect(runs[0]).toMatchObject({ sliceId: 'movement-feel', variantId: 'snappy', seed: 42, verdict: 'pass', checks: { 'responsive-direction': true } });
  await page.locator('[data-command="reset"]').click();
  await expect(page.locator('[data-detail]')).toContainText('seed 42');
});
