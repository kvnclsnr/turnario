import { expect, test } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, fillRotation, openApp, openDay, pickTime, section, TWO_TWO_TWO } from './helpers';

/**
 * The same conditions as a phone opening the app by IP: plain HTTP, touch, and both the
 * development server (React runs effects twice there) and the final build.
 */
for (const [name, port] of [['development', 4174], ['production', 4173]] as const) {
  test.describe(`over plain HTTP, ${name}`, () => {
    test.use({ baseURL: `http://turnario.test:${port}` });

    test('every main action completes and survives a reload', async ({ page }) => {
      test.setTimeout(60_000);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

      await openApp(page);
      expect(await page.evaluate(() => window.isSecureContext)).toBe(false);

      // Any day opens, also those of the neighboring months, and stays open.
      for (const date of ['2026-12-01', '2026-12-22', '2027-01-08']) {
        const dialog = await openDay(page, date);
        await page.waitForTimeout(300);
        await expect(dialog.getByRole('button', { name: 'Poner turno' })).toBeVisible();
        await dialog.getByRole('button', { name: 'Cerrar' }).tap();
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }

      await page.getByRole('button', { name: 'Crear mi rotación' }).tap();
      await fillRotation(page, TWO_TWO_TWO);
      await page.getByRole('button', { name: 'Guardar rotación' }).tap();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(dayCell(page, '2026-12-22')).toContainText('Noche');

      await addExtra(page, '2026-12-10', 'Día');
      await addVacation(page, '2026-12-26', '2026-12-30');
      await openDay(page, '2026-12-15');
      await page.getByRole('button', { name: 'Cambiar turno' }).tap();
      await page.getByRole('dialog').getByRole('button', { name: /^Libre/ }).tap();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await section(page, 'Ajustes');
      await page.getByRole('button', { name: /Turnos y vacaciones/ }).tap();
      await page.getByRole('button', { name: 'Agregar otro turno' }).tap();
      await page.getByLabel('Nombre', { exact: true }).fill('Guardia');
      await page.getByRole('dialog').getByRole('button', { name: /^Guardar/ }).tap();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Editar Guardia' })).toBeVisible();

      await section(page, 'Calendario');
      await page.reload();
      await expect(dayCell(page, '2026-12-10')).toContainText('+Día');
      await expect(dayCell(page, '2026-12-15')).toContainText('Libre');
      await expect(dayCell(page, '2026-12-28')).toContainText('Vacac.');
      await openDay(page, '2026-12-23');
      await page.getByRole('button', { name: 'Cambiar turno' }).tap();
      await expect(page.getByRole('dialog').getByRole('button', { name: /^Guardia/ })).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}

test('sample data stays in its own database', async ({ page }) => {
  await page.goto('http://localhost:4174/');
  await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
  // Leaving before this would interrupt the saving of the welcome.
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
  await page.goto('http://localhost:4174/?demo=1');
  await expect(page.locator('[data-active-month]').getByText('Guardia').first()).toBeVisible();
  await section(page, 'Ajustes');
  await expect(page.getByText(/Desarrollo|mis datos/)).toHaveCount(0);
  // It stays on while moving around and after a reload, until it is turned off.
  await page.reload();
  await section(page, 'Calendario');
  await expect(page.locator('[data-active-month]').getByText('Guardia').first()).toBeVisible();
  await page.goto('http://localhost:4174/?demo=0');
  await expect(page.getByRole('button', { name: 'Crear mi rotación' })).toBeVisible();
});

test('the header follows the hours of the shift', async ({ page }) => {
  await openApp(page);
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await page.getByRole('button', { name: 'Editar Noche' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Agregar horario' }).click();
  await pickTime(page, 'Empieza', '18:00');
  await pickTime(page, 'Termina', '06:00');
  await dialog.getByRole('button', { name: /^Guardar/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await createRotation(page, TWO_TWO_TWO);
  const header = page.locator('[data-top-surface]');
  await expect(header).toContainText('Empieza en 8 h');
  // 11 at night in Bogotá, and then 2 in the morning of a free day.
  await page.clock.setFixedTime(new Date('2026-12-23T04:00:00Z'));
  await page.reload();
  await expect(header).toContainText('Termina en 7 h');
  await page.screenshot({ path: 'test-results/screens/extra-during.png' });
  await page.clock.setFixedTime(new Date('2026-12-23T07:00:00Z'));
  await page.reload();
  await expect(header).toContainText('En curso desde ayer. Termina en 4 h');
});
