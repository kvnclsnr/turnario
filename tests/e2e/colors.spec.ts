import { expect, test, type Page } from '@playwright/test';

import { addVacation, openApp, openDay, rgb, section } from './helpers';

const COLORS = ['amber', 'orange', 'coral', 'red', 'rose', 'plum', 'violet', 'indigo', 'blue', 'sky', 'teal', 'green', 'olive', 'brown', 'stone'];

/** Changes the stored type of the shift, as if the person had chosen another color. */
const paint = (page: Page, color: string) =>
  page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('turnario');
        open.onerror = () => reject(new Error('open'));
        open.onsuccess = () => {
          const transaction = open.result.transaction('shiftTypes', 'readwrite');
          const store = transaction.objectStore('shiftTypes');
          const request = store.get('default-night');
          request.onsuccess = () => store.put({ ...request.result, color: value, startTime: '06:00', endTime: '18:00' });
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    color,
  );

/** Background and text of the calendar cell, the top of the screen and the detail of the day. */
const read = (page: Page) =>
  page.evaluate(() => {
    const pair = (element: Element | null) => {
      if (!element) return 'missing';
      const { backgroundColor, color } = getComputedStyle(element);
      return `${backgroundColor} ${color}`;
    };
    const arcs = [...document.querySelectorAll('[data-dial-arc]')].map((arc) => getComputedStyle(arc).stroke);
    return {
      cell: pair(document.querySelector('[data-active-month] [data-date="2026-12-22"] .shift-fade')),
      top: pair(document.querySelector('[data-top-surface]')),
      detail: pair(document.querySelector('dialog section[data-shift]')),
      status: document.querySelector('meta[name="theme-color"]')!.getAttribute('content'),
      arcs,
    };
  });

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every shift color is the same everywhere, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 393, height: 780 });
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    const seen = new Set<string>();
    await openDay(page, '2026-12-22');
    await page.getByRole('dialog').getByRole('button', { name: 'Poner turno' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Noche/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    for (const color of COLORS) {
      await paint(page, color);
      await page.reload();
      await openDay(page, '2026-12-22');
      await expect(page.locator('[data-top-surface]')).toHaveAttribute('data-shift', color);
      await page.waitForTimeout(700);
      const { cell, top, detail, status, arcs } = await read(page);
      expect(top, color).toBe(cell);
      expect(detail, color).toBe(cell);
      const [background, text] = rgb(cell).split(/(?<=\)) /) as [string, string];
      expect(status, color).toBe(background);
      expect(['rgb(255, 255, 255)', 'rgb(16, 18, 24)'], color).toContain(text);
      expect(arcs.map(rgb), color).toEqual([text, text]);
      seen.add(background);
      await page.screenshot({ path: `test-results/screens/color-${colorScheme}-${color}.png` });
    }
    expect(seen.size).toBe(COLORS.length);
  });

  test(`vacations use the color of their cells, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 780 });
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await addVacation(page, '2026-12-22', '2026-12-24');
    await section(page, 'Ajustes');
    await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
    await page.getByRole('button', { name: 'Editar el color y el icono de las vacaciones' }).click();
    await page.getByRole('radio', { name: 'Naranja' }).check();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/vac-${colorScheme}-look.png` });
    await page.getByRole('button', { name: 'Guardar apariencia' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await section(page, 'Vacaciones');
    await page.waitForTimeout(500);
    const card = await page.locator('main section[data-shift="orange"]').evaluate((element) => getComputedStyle(element).backgroundColor);
    await page.screenshot({ path: `test-results/screens/vac-${colorScheme}-screen.png` });
    await section(page, 'Calendario');
    await openDay(page, '2026-12-22');
    await page.waitForTimeout(500);
    const { cell, top, detail } = await read(page);
    expect([top, detail]).toEqual([cell, cell]);
    expect(cell.startsWith(card)).toBe(true);
    await page.screenshot({ path: `test-results/screens/vac-${colorScheme}-day.png` });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await section(page, 'Ajustes');
    await page.evaluate(() => window.scrollTo(0, 9999));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/vac-${colorScheme}-end.png` });
  });
}
