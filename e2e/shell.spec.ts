import { readFile } from 'node:fs/promises';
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
  expect(runs[0].identity).toEqual({
    build: 'starter 0.1', contentRevision: expect.stringMatching(/^[a-f0-9]{64}$/),
    manifestSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  expect(runs[0]).toMatchObject({ sliceId: 'movement-feel', variantId: 'snappy', seed: 42, verdict: 'pass', checks: { 'responsive-direction': true } });
  await page.locator('[data-command="reset"]').click();
  await expect(page.locator('[data-detail]')).toContainText('seed 42');
});

test('a new seed cannot inherit a pass from the previous scenario', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => { document.body.dataset.handoff = text; } },
    });
  });
  await page.goto('/?slice=movement-feel&variant=snappy&seed=42');
  const check = page.locator('[data-check="responsive-direction"]');
  const note = page.locator('.note textarea');
  const selected = page.locator('.verdict button.selected');
  await check.check();
  await page.locator('button[data-verdict="pass"]').click();
  await note.fill('Reviewed seed 42');
  await page.locator('[data-save-run]').click();
  await page.locator('[data-seed]').fill('99');
  await page.locator('[data-seed]').press('Enter');
  await expect(page.locator('.game-frame')).toHaveAttribute('src', /seed=99/);
  await expect(check).not.toBeChecked();
  await expect(note).toHaveValue('');
  await expect(selected).toHaveText('UNTESTED');
  await page.locator('[data-ai]').click();
  await expect(page.locator('body')).toHaveAttribute('data-handoff', /Seed: 99\nVerdict: untested/);
  await page.locator('[data-save-run]').click();
  const runs = await page.evaluate(() => JSON.parse(localStorage.getItem('gameplay-lab:gameplay-lab:__runs__') ?? '[]'));
  expect(runs).toMatchObject([
    { seed: 42, verdict: 'pass', note: 'Reviewed seed 42' },
    { seed: 99, verdict: 'untested', note: '' },
  ]);
  expect(runs[1].checks).toEqual({});
  await page.goto('/?slice=movement-feel&variant=snappy&seed=42');
  await expect(check).toBeChecked();
  await expect(note).toHaveValue('Reviewed seed 42');
  await expect(selected).toHaveText('PASS');
});

test('says so when the browser cannot store a run', async ({ page }) => {
  await page.goto('/?slice=movement-feel&variant=snappy&seed=42');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  });
  const warning = page.locator('[data-storage-warning]');
  await expect(warning).toBeHidden();
  await page.locator('.note textarea').fill('not stored');
  await expect(warning).toContainText('Browser storage is full');
  await page.locator('[data-save-run]').click();
  await expect(page.locator('[data-save-run]')).toHaveText('NOT SAVED — EXPORT RUN');
  const downloading = page.waitForEvent('download');
  await page.locator('[data-export]').click();
  const exported = JSON.parse(await readFile(await (await downloading).path(), 'utf8'));
  expect(exported.runs).toMatchObject([{ note: 'not stored' }]);
});

test('a narrow screen can export a run when storage access is denied', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('blocked', 'SecurityError'); },
    });
  });
  await page.goto('/?slice=movement-feel&variant=snappy&seed=42');
  await page.locator('button[data-verdict="pass"]').click();
  await page.locator('[data-save-run]').click();
  const warning = page.locator('[data-storage-warning]');
  await expect(warning).toBeInViewport();
  await expect(warning).toContainText('Browser storage is full or blocked');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'EXPORT RUN', exact: true }).click();
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(exported.runs).toMatchObject([{ seed: 42, verdict: 'pass' }]);
});
