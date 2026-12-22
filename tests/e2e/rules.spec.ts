import { expect, test, type Page } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, openApp, openDay, section, TWO_TWO_TWO } from './helpers';

const dialog = (page: Page) => page.getByRole('dialog');
const option = (page: Page, name: string) => dialog(page).getByRole('button', { name: new RegExp(`^${name}`) });

/** As an earlier version could have stored them. */
async function store(page: Page, table: string, records: object[]): Promise<void> {
  await page.evaluate(
    ([name, rows]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('turnario');
        open.onerror = () => reject(new Error('open'));
        open.onsuccess = () => {
          const transaction = open.result.transaction(name as string, 'readwrite');
          for (const row of rows as object[]) transaction.objectStore(name as string).put(row);
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    [table, records] as const,
  );
  await page.reload();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
}

const stored = (page: Page, table: string) =>
  page.evaluate(
    (name) =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('turnario');
        open.onsuccess = () => {
          const count = open.result.transaction(name).objectStore(name).count();
          count.onsuccess = () => {
            open.result.close();
            resolve(count.result);
          };
        };
      }),
    table,
  );

for (const colorScheme of ['light', 'dark'] as const) {
  test(`one extra of each type a day, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await addExtra(page, '2026-12-23', 'Día');
    let panel = await openDay(page, '2026-12-23');
    await panel.getByRole('button', { name: 'Agregar adicional' }).click();
    await expect(option(page, 'Día')).toHaveAttribute('aria-disabled', 'true');
    await expect(option(page, 'Día')).toContainText('Ya es un adicional de este día');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/screens/r19-extra-${colorScheme}.png` });
    await option(page, 'Día').click({ force: true });
    await expect(panel).toBeVisible();
    expect(await stored(page, 'extraShifts')).toBe(1);
    await option(page, 'Noche').click();
    await expect(dialog(page)).toHaveCount(0);
    // The same type again, on another day.
    await addExtra(page, '2026-12-24', 'Día');

    // Its own type is not a copy, and the one of the other extra is.
    panel = await openDay(page, '2026-12-23');
    await panel.getByRole('button', { name: 'Editar adicional Día' }).click();
    await expect(option(page, 'Noche')).toContainText('Ya es un adicional de este día');
    await option(page, 'Noche').click({ force: true });
    await expect(option(page, 'Día')).not.toHaveAttribute('aria-disabled', 'true');
    await option(page, 'Día').click();
    await expect(dialog(page)).toHaveCount(0);
    expect(await stored(page, 'extraShifts')).toBe(3);
  });

  test(`a manual shift has to change the day, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await createRotation(page, TWO_TWO_TWO);
    // The 15th is a night.
    let panel = await openDay(page, '2026-12-15');
    await panel.getByRole('button', { name: 'Cambiar turno' }).click();
    await expect(option(page, 'Noche')).toHaveAttribute('aria-disabled', 'true');
    await expect(option(page, 'Noche')).toContainText('Ya te toca por tu rotación');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/screens/r19-manual-${colorScheme}.png` });
    await option(page, 'Noche').click({ force: true });
    await expect(panel).toBeVisible();
    expect(await stored(page, 'manualShifts')).toBe(0);
    await option(page, 'Libre').click();
    await expect(dayCell(page, '2026-12-15')).toContainText('Libre');
    await expect(dialog(page)).toHaveCount(0);

    // With an exception, its own shift can be kept and the one of the rotation comes back by removing it.
    panel = await openDay(page, '2026-12-15');
    await panel.getByRole('button', { name: 'Cambiar turno' }).click();
    await expect(option(page, 'Libre')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(option(page, 'Noche')).toContainText('quita el turno puesto a mano');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/screens/r19-exception-${colorScheme}.png` });
    await panel.getByRole('button', { name: 'Volver' }).click();
    await panel.getByRole('button', { name: /Volver al turno de la rotación/ }).click();
    await expect(dayCell(page, '2026-12-15')).toContainText('Noche');
    expect(await stored(page, 'manualShifts')).toBe(0);

    // Nothing is planned before the rotation, so anything goes.
    panel = await openDay(page, '2026-11-30');
    await panel.getByRole('button', { name: 'Poner turno' }).click();
    await expect(panel.locator('[aria-disabled=true]')).toHaveCount(0);
  });
}

test('older copies are kept, shown and can be fixed', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await store(page, 'extraShifts', [
    { id: 'a', date: '2026-12-17', typeId: 'default-day', order: 0 },
    { id: 'b', date: '2026-12-17', typeId: 'default-day', order: 1 },
  ]);
  await store(page, 'manualShifts', [{ date: '2026-12-15', typeId: 'default-night' }]);

  // The exception that says the same stays, explained, until it is removed.
  let panel = await openDay(page, '2026-12-15');
  await expect(panel).toContainText('coincide con tu rotación');
  await panel.getByRole('button', { name: /Volver al turno de la rotación/ }).click();
  await expect(dialog(page)).toHaveCount(0);

  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Jueves 17 de diciembre de 2026/ }).click();
  await expect(dialog(page)).toContainText('Repite otro adicional. Cámbialo o quítalo.');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/screens/r19-old.png' });
  expect(await stored(page, 'extraShifts')).toBe(2);
  panel = dialog(page);
  await panel.getByRole('button', { name: 'Editar adicional Día' }).last().click();
  await option(page, 'Noche').click();
  await expect(dialog(page)).toHaveCount(0);
  await section(page, 'Ajustes');
  await expect(page.getByRole('heading', { name: 'Adicionales por revisar' })).toHaveCount(0);
  expect(await stored(page, 'extraShifts')).toBe(2);
});

test('vacations hide an exception without losing it', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  let panel = await openDay(page, '2026-12-15');
  await panel.getByRole('button', { name: 'Cambiar turno' }).click();
  await option(page, 'Libre').click();
  await expect(dialog(page)).toHaveCount(0);
  await addVacation(page, '2026-12-14', '2026-12-16');
  await expect(dayCell(page, '2026-12-15')).toContainText('Vacac.');
  expect(await stored(page, 'manualShifts')).toBe(1);
  panel = await openDay(page, '2026-12-15');
  await panel.getByRole('button', { name: /Editar estas vacaciones/ }).click();
  await page.getByRole('button', { name: 'Eliminar vacaciones' }).click();
  await expect(dayCell(page, '2026-12-15')).toContainText('Libre');
});
