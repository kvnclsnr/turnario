import { expect, test, type Page } from '@playwright/test';

import { openApp, section } from './helpers';

const card = (page: Page, title: string) =>
  page.locator('main section').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

for (const colorScheme of ['light', 'dark'] as const) {
  test(`texts of one size, and the welcome is the last option, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page);
    await section(page, 'Ajustes');
    await expect(page.getByRole('button', { name: /Turnos y vacaciones/ })).toHaveText('Turnos y vacacionesPersonaliza nombres, horarios, colores e iconos');
    await expect(page.getByText(/Desarrollo/)).toHaveCount(0);

    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll('main section p:not(fieldset p)')].map((text) => {
        const { fontSize, lineHeight, color } = getComputedStyle(text);
        return { version: /^Turnario \d/.test(text.textContent), style: `${fontSize} ${lineHeight} ${color}` };
      }),
    );
    const texts = sizes.filter((item) => !item.version).map((item) => item.style);
    expect(texts).toHaveLength(5);
    expect(new Set(texts).size).toBe(1);

    const help = card(page, 'Ayuda');
    await expect(help).toHaveText(/^AyudaTurnario [\d.]+Ver la bienvenida otra vez$/);
    await expect(page.locator('main button').last()).toHaveText('Ver la bienvenida otra vez');

    await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/screens/r10-${colorScheme}-top.png` });
    await page.evaluate(() => window.scrollTo(0, 99999));
    const last = (await page.locator('main button').last().boundingBox())!;
    const bar = (await page.locator('[data-bottom-bar]').boundingBox())!;
    expect(last.y + last.height).toBeLessThan(bar.y);
    await expect(page.getByRole('status').filter({ hasText: /\S/ })).toHaveCount(0, { timeout: 12_000 });
    await page.screenshot({ path: `test-results/screens/r10-${colorScheme}-end.png` });
    await page.locator('main button').last().click();
    await expect(page.getByRole('button', { name: 'Omitir y ver el calendario' })).toBeVisible();
  });
}

test('installing: instructions, the button of the browser, and already installed', async ({ page }) => {
  await openApp(page);
  await section(page, 'Ajustes');
  await expect(card(page, 'Instalar en el teléfono')).toContainText('En Android, abre el menú del navegador');
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt'), { prompt: () => Promise.resolve({ outcome: 'accepted' }) });
    window.dispatchEvent(event);
  });
  await expect(card(page, 'Instalar en el teléfono')).not.toContainText('En Android');
  await page.getByRole('button', { name: 'Instalar Turnario' }).click();
  await expect(card(page, 'Aplicación instalada')).toContainText('Ya puedes abrir Turnario');
  await card(page, 'Aplicación instalada').screenshot({ path: 'test-results/screens/r10-installed.png' });
  await expect(page.getByRole('heading', { name: 'Instalar en el teléfono' })).toHaveCount(0);
});

test('opened from the home screen, it knows it is installed', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) => (query.includes('display-mode: standalone') ? original('all') : original(query));
  });
  await openApp(page);
  await section(page, 'Ajustes');
  await expect(card(page, 'Aplicación instalada')).toBeVisible();
});
