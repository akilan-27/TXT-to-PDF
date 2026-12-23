import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
test.beforeEach(async ({ page }) => {
  page.on('requestfailed', (r) => console.log('failed', r.url(), r.failure()));
  page.on('pageerror', (e) => console.error(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 250));
  });
  await page.goto('/');
});
test('theme persists across deep links and first paint', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.click('#theme');
  await page.addInitScript(() => {
    requestAnimationFrame(() => (window.initial = document.documentElement.dataset.theme));
  });
  for (const path of ['/', '/txt-to-pdf']) {
    await page.goto(path);
    await page.reload();
    await page.mouse.wheel(0, 800);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => page.evaluate(() => window.initial)).toBe('dark');
  }
});
test('keyboard picker and focus return', async ({ page }) => {
  await page.focus('[data-panel=formats]');
  await page.keyboard.press('Control+k');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-panel=formats]')).toBeFocused();
  await page.keyboard.press('Control+k');
  await page.keyboard.type('TXT');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'PDF', exact: true }).click();
  await expect(page).toHaveURL(/\/txt-to-pdf$/);
  await expect(page.locator('#prompt')).toHaveText('TXT to PDF');
});
test('card scroll and context-aware sample', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 660 });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.click('.grid [href="/pdf-to-word"]');
  await expect(page).toHaveURL(/\/pdf-to-word$/);
  await expect
    .poll(() =>
      page.locator('#box').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return Math.abs(r.y + r.height / 2 - innerHeight / 2);
      })
    )
    .toBeLessThan(50);
  await page.click('#sample');
  await expect(page.locator('.row b')).toHaveText('Filefold sample.pdf');
  await page.click('#queue .primary');
  await expect(page.locator('.row small')).toContainText('Ready');
});
test('offline reload and valid PDF download', async ({ page, context }) => {
  await expect(page.locator('#offline')).toHaveText('Offline ready', { timeout: 15000 });
  await context.setOffline(true);
  await page.reload();
  await page.click('#sample');
  await page.click('#queue .primary');
  await expect(page.locator('.row small')).toContainText('Ready');
  const downloading = page.waitForEvent('download');
  await page.click('.row a');
  const file = await downloading;
  expect((await readFile(await file.path())).subarray(0, 5).toString()).toBe('%PDF-');
});
test('light and dark accessibility scan', async ({ page }) => {
  for (const mode of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  }
});
test('reject bad signature and convert multiple files with cancellation', async ({ page }) => {
  await page.setInputFiles('#input', [
    { name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('Wrong') },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Hello') },
    { name: 'large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(11000000, 65) },
  ]);
  await page.evaluate(() => {
    document.querySelector('#queue .primary').click();
    document.querySelectorAll('.cancel')[2].click();
  });
  await expect(page.locator('.row').nth(0)).toContainText('do not match');
  await expect(page.locator('.row').nth(1)).toContainText('Ready');
  await expect(page.locator('.row').nth(2)).toContainText('Cancelled');
});
test('sample matrix under security headers', async ({ page }) => {
  test.setTimeout(90000);
  for (const path of [
    'jpg-to-pdf',
    'txt-to-html',
    'pdf-to-jpg',
    'excel-to-pdf',
    'word-to-pdf',
    'xls-to-csv',
    'ods-to-txt',
    'csv-to-excel',
    'tsv-to-pdf',
    'webp-to-png',
    'png-to-jpg',
    'md-to-html',
  ]) {
    await page.goto('/' + path + '/');
    await page.click('#sample');
    await page.click('#queue .primary');
    await expect(page.locator('.row small'), path).toContainText('Ready');
  }
});
test('batch archive contains both outputs and HTML stays inert', async ({ page }) => {
  const { unzipSync, strFromU8 } = await import('fflate');
  await page.setInputFiles(
    '#input',
    ['one.txt', 'two.md'].map((name) => ({
      name,
      mimeType: 'text/plain',
      buffer: Buffer.from('Quarterly report <strong>Draft</strong>'),
    }))
  );
  await page.locator('.row select').first().selectOption('html');
  await page.click('#queue .primary');
  await expect(page.locator('.row a')).toHaveCount(2);
  const ready = page.waitForEvent('download');
  await page.getByText('Download all (.zip)').click();
  const download = await ready;
  const zip = unzipSync(await readFile(await download.path()));
  expect(Object.keys(zip)).toEqual(['1-one.html', '2-two.pdf']);
  expect(strFromU8(zip['1-one.html'])).toContain('&lt;strong&gt;Draft');
  expect(strFromU8(zip['2-two.pdf'].slice(0, 5))).toBe('%PDF-');
});
