import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { addVacation, createRotation, dayCell, openApp, openDay, rgb, section, settled, TWO_TWO_TWO } from './helpers';

/** From here on the device has no room for anything new. */
const fillStorage = (page: Page) =>
  page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('The device is full', 'QuotaExceededError');
    };
  });

test('the first month is a limit, and a day at the edge can still be backed up', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: /2026/ }).first().click();
  const picker = page.getByRole('dialog');
  // There is no quick way to 1900 by touch, so the button is pressed as many times as needed.
  await picker.getByRole('button', { name: 'Año anterior' }).evaluate(async (button: HTMLButtonElement) => {
    while (!button.disabled) {
      button.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
  await picker.getByRole('button', { name: 'Enero 1900' }).click();
  await expect(picker).toHaveCount(0);
  const title = page.locator('[data-month-title]');
  await expect(title).toHaveText('Enero 1900');
  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await expect(title).toHaveText('Enero 1900');

  await section(page, 'Ajustes');
  await page.getByText('Domingo', { exact: true }).tap();
  await section(page, 'Calendario');
  const dialog = await openDay(page, '1899-12-31');
  await dialog.getByRole('button', { name: 'Poner turno' }).click();
  await dialog.getByRole('button', { name: /^Noche/ }).click();
  await expect(dialog).toHaveCount(0);
  await section(page, 'Ajustes');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Guardar una copia/ }).click();
  const file = await (await download).path();
  expect(JSON.parse(readFileSync(file, 'utf8')).data.manualShifts).toEqual([{ date: '1899-12-31', typeId: 'default-night' }]);
});

test('a copy made with the device full is not reported as failed', async ({ page }) => {
  await openApp(page);
  await section(page, 'Ajustes');
  await fillStorage(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Guardar una copia/ }).click();
  await download;
  await expect(page.getByText('Copia lista. Búscala en tus descargas')).toBeVisible();
  await expect(page.getByText('No se pudo crear la copia')).toHaveCount(0);
});

test('undoing without room says that it could not be done', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Eliminar/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(() => {
    const full = () => {
      throw new DOMException('The device is full', 'QuotaExceededError');
    };
    IDBObjectStore.prototype.put = full;
    IDBObjectStore.prototype.add = full;
  });
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText(/No queda espacio en el dispositivo/)).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`nothing shows through what floats, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await addVacation(page, '2026-12-26', '2026-12-30');
    const opacity = await page.locator('[data-nav-window], [data-bottom-bar], [data-top-surface], [data-active-month] .shift-surface').evaluateAll((elements) =>
      elements.map((element) => {
        // Drawn over white and over black: only an opaque color gives the same twice.
        const paint = (behind: string) => {
          const context = document.createElement('canvas').getContext('2d')!;
          context.fillStyle = behind;
          context.fillRect(0, 0, 1, 1);
          context.fillStyle = getComputedStyle(element).backgroundColor;
          context.fillRect(0, 0, 1, 1);
          return context.getImageData(0, 0, 1, 1).data.join();
        };
        return paint('#fff') === paint('#000');
      }),
    );
    expect(opacity.length).toBeGreaterThan(40);
    expect(opacity).not.toContain(false);
  });
}

test('high contrast keeps the shifts, the current section and what is chosen', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await settled(page.locator('main'));
  const background = (selector: string) => page.locator(selector).first().evaluate((element) => getComputedStyle(element).backgroundColor).then(rgb);
  const [shift, rest] = await Promise.all(['2026-12-01', '2026-12-05'].map((date) => background(`[data-active-month] [data-date='${date}'] [data-shift]`)));
  expect(shift).toBe('rgb(252, 207, 111)');
  expect(rest).not.toBe(shift);
  await expect(dayCell(page, '2026-12-01')).toBeVisible();
  expect(await background('[data-nav-window]')).not.toBe(await background('[data-bottom-bar]'));
  await section(page, 'Ajustes');
  await expect(page.getByRole('group', { name: 'Tema' })).toBeVisible();
  expect(await background('[data-segment-thumb]')).toBe('rgb(255, 255, 255)');
  await page.screenshot({ path: 'test-results/screens/r15-forced.png' });
});

const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-pick') ?? document.activeElement?.tagName);

test('the focus stays inside a panel when its content changes', async ({ page }) => {
  await openApp(page);
  const dialog = await openDay(page, '2026-12-22');
  await dialog.getByRole('button', { name: 'Poner turno' }).press('Enter');
  await expect(dialog.getByRole('heading', { name: '¿Qué turno tendrás este día?' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Volver' }).press('Enter');
  await expect(dialog.getByRole('button', { name: 'Poner turno' })).toBeVisible();
  expect(await focused(page)).not.toBe('BODY');
  await page.keyboard.press('Tab');
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
});

test('the keyboard stops at the first date that can be chosen', async ({ page }) => {
  await openApp(page);
  await addVacation(page, '2026-12-26', '2026-12-30');
  await section(page, 'Vacaciones');
  await page.getByRole('button', { name: /Editar vacaciones, 26/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Último día/ }).click();
  await page.locator("[data-slide-id]:not([inert]) [data-pick='2026-12-30']").focus();
  await page.keyboard.press('ArrowUp');
  expect(await focused(page)).toBe('2026-12-26');
  await page.keyboard.press('ArrowLeft');
  expect(await focused(page)).toBe('2026-12-26');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('2026-12-27');
});
