import { expect, test } from '@playwright/test';

import { openApp, section } from './helpers';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`logo in the welcome and in settings, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page, { skipWelcome: false });
    await expect(page.locator('[data-logo] path')).toHaveCount(1);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `test-results/screens/r12-${colorScheme}-welcome.png` });
    await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
    await section(page, 'Ajustes');
    await page.locator('[data-logo]').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 99999));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `test-results/screens/r12-${colorScheme}-settings.png`,
      style: '[role=status].fixed { display: none !important }',
    });
  });
}

test('every icon of the manifest loads at its size, and the notice is not replaced by the app', async ({ page }) => {
  await openApp(page);
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;
    return (await (await fetch(link.href)).json()) as { icons: { src: string; sizes: string; purpose: string }[] };
  });
  expect(manifest.icons.map((icon) => icon.purpose)).toEqual(['any', 'any', 'maskable', 'maskable', 'monochrome']);
  const sizes = await page.evaluate(
    (sources) =>
      Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          return `${image.naturalWidth}x${image.naturalHeight}`;
        }),
      ),
    manifest.icons.map((icon) => icon.src),
  );
  expect(sizes).toEqual(manifest.icons.map((icon) => icon.sizes));
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await page.goto('/third-party-notices.txt');
  await expect(page.locator('body')).toContainText('Paweł Kuna');
});

test('the sun is always sun-high, and it is still called Sol', async ({ page }) => {
  const suns = async (where: string) => {
    await expect(page.locator('.tabler-icon-sun-high').first(), where).toBeVisible();
    await expect(page.locator('.tabler-icon-sun'), where).toHaveCount(0);
  };
  await openApp(page, { skipWelcome: false });
  await suns('welcome');
  await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
  await section(page, 'Ajustes');
  await suns('theme');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await suns('types');
  await page.getByRole('button', { name: 'Editar Día' }).click();
  await expect(page.getByRole('dialog').getByRole('radio', { name: 'Sol', exact: true })).toBeChecked();
  await suns('form');
  await page.getByRole('radio', { name: 'Sol', exact: true }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/screens/r12-sun.png' });
});
