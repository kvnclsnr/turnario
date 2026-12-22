import { expect, test } from '@playwright/test';

import {
  addExtra, addVacation, createRotation, dayCell, openApp, openDay, pickTime, section, TWO_TWO_TWO,
} from './helpers';

test('the first touch chooses a day and the second one opens it', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  const dialog = page.getByRole('dialog');
  const grid = page.locator('[data-active-month]');

  await dayCell(page, '2026-12-15').tap();
  await expect(dayCell(page, '2026-12-15')).toHaveAttribute('data-selected', '');
  await dayCell(page, '2026-12-17').tap();
  await expect(grid.locator('[data-selected]')).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(dialog).toHaveCount(0);

  await dayCell(page, '2026-12-17').tap();
  await expect(dialog.getByRole('heading', { name: 'Jueves 17 de diciembre' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar' }).tap();
  await expect(dialog).toHaveCount(0);

  // The visible way in, also with the keyboard.
  await page.getByRole('button', { name: /^Jueves 17 de diciembre.*Detalles$/ }).press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  // Today is chosen by its button and still opens with one more touch.
  await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
  await expect(dayCell(page, '2026-12-22')).toHaveAttribute('data-selected', '');
  await expect(dialog).toHaveCount(0);
});

test('two escapes in a row still ask before losing changes', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Crear rotación' }).click();
  await page.getByRole('button', { name: 'Agregar Día' }).click();
  await page.getByRole('button', { name: /^Empieza el/ }).click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: '¿Salir sin guardar?' })).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByRole('button', { name: 'Quitar Día' })).toBeVisible();
});

test('choosing vacations never opens the details of a day', async ({ page }) => {
  await openApp(page);
  await dayCell(page, '2026-12-24').tap();
  await section(page, 'Vacaciones');
  await page.getByRole('button', { name: 'Agregar vacaciones' }).tap();
  await dayCell(page, '2026-12-24').tap();
  await expect(dayCell(page, '2026-12-24')).toContainText('Inicio');
  await dayCell(page, '2026-12-20').tap();
  await expect(dayCell(page, '2026-12-20')).toContainText('Inicio');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // The same day twice is a vacation of one day.
  await dayCell(page, '2026-12-20').tap();
  await expect(dayCell(page, '2026-12-20')).toContainText('1 día');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /^Continuar/ }).tap();
  await expect(page.getByRole('dialog', { name: 'Agregar vacaciones' })).toContainText('1 día');
});

test('neighboring months keep the color and the extras of their shifts', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await addExtra(page, '2027-01-02', 'Día');
  const piece = (date: string) => dayCell(page, date).locator('.shift-fade').first();
  await expect(piece('2027-01-02')).toHaveAttribute('data-shift', 'indigo');
  await expect(dayCell(page, '2027-01-02')).toContainText('+Día');
  const color = (date: string) => piece(date).evaluate((element) => getComputedStyle(element).backgroundColor);
  const [current, neighbor, empty] = [await color('2026-12-22'), await color('2027-01-02'), 'rgba(0, 0, 0, 0)'];
  expect(neighbor).not.toBe(current);
  expect(neighbor).not.toBe(empty);
});

test('the look of vacations changes everywhere and stays', async ({ page }) => {
  await openApp(page);
  await addVacation(page, '2026-12-22', '2026-12-24');
  await expect(page.locator('[data-top-surface]')).toHaveAttribute('data-shift', 'teal');
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await page.getByRole('button', { name: 'Editar el color y el icono de las vacaciones' }).click();
  await page.getByRole('radio', { name: 'Naranja' }).check();
  await page.getByText('Descanso', { exact: true }).last().click();
  await page.getByRole('radio', { name: 'Playa' }).check();
  await page.getByRole('button', { name: 'Guardar apariencia' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Vacaciones');
  await expect(page.locator('main [data-shift="orange"] .tabler-icon-beach')).toBeVisible();
  await section(page, 'Calendario');
  await page.reload();
  await expect(page.locator('[data-top-surface][data-shift="orange"] .tabler-icon-beach')).toBeVisible();
  await expect(dayCell(page, '2026-12-23').locator('[data-shift="orange"]')).toContainText('Vacac.');
  const dialog = await openDay(page, '2026-12-23');
  await expect(dialog.locator('[data-shift="orange"] .tabler-icon-beach')).toBeVisible();
  // Still vacations: they can be edited as such and they are not offered as a shift.
  await expect(dialog.getByRole('button', { name: /Editar estas vacaciones/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cambiar turno' }).click();
  await expect(dialog.getByRole('list', { name: 'Turnos' }).getByText('Vacaciones')).toHaveCount(0);
});

test('the dial moves with the clock while the app is open', async ({ page }) => {
  await openApp(page);
  const now = page.locator('[data-dial-now]');
  await expect(now).toHaveAttribute('data-dial-now', '600');
  await page.clock.setFixedTime(new Date('2026-12-22T17:00:00Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(now).toHaveAttribute('data-dial-now', '720');
  // Noon is at the bottom of the ring.
  await page.waitForTimeout(400);
  const ring = (await page.locator('[data-dial]').boundingBox())!;
  const marker = (await now.locator('circle').last().boundingBox())!;
  expect(Math.abs(marker.x + marker.width / 2 - (ring.x + ring.width / 2))).toBeLessThan(1);
  expect(marker.y).toBeGreaterThan(ring.y + ring.height * 0.8);
});

test('time and date panels work with the keyboard and return the focus', async ({ page }) => {
  await openApp(page);
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await page.getByRole('button', { name: 'Editar Día' }).click();
  await page.getByRole('button', { name: 'Agregar horario' }).click();
  const start = page.getByRole('button', { name: /^Empieza/ });
  await expect(start).toHaveAccessibleName(/6:00/);
  await start.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Empieza', exact: true });
  await panel.getByRole('radio', { name: 'Hora 6', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await panel.getByRole('button', { name: 'Un minuto más' }).press('Enter');
  await panel.getByRole('button', { name: 'Usar esta hora' }).press('Enter');
  await expect(panel).toHaveCount(0);
  await expect(start).toHaveAccessibleName(/7:01/);
  await expect(start).toBeFocused();

  // Escape leaves the time as it was, and only closes the panel on top.
  await start.press('Enter');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Editar turno' })).toBeVisible();
  await pickTime(page, 'Termina', '07:00');
  await page.getByRole('dialog', { name: 'Editar turno' }).getByRole('button', { name: 'Guardar turno' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Crear rotación' }).click();
  const date = page.getByRole('button', { name: /^Empieza el/ });
  await date.press('Enter');
  await expect(page.locator('[data-slide-id]:not([inert]) [data-pick="2026-12-22"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('PageDown');
  await expect(page.locator('[data-slide-id]:not([inert]) [data-pick="2027-01-01"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(date).toHaveAccessibleName(/1 ene 2027/);
  await expect(date).toBeFocused();
});

for (const viewport of [{ width: 320, height: 568 }, { width: 393, height: 780 }]) {
  test(`nothing ends under the navigation or the edge at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openApp(page);
    await createRotation(page, TWO_TWO_TWO);
    const nav = page.getByRole('navigation').getByRole('list');
    const endOf = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const items = [...document.querySelectorAll('main button, main p, main a, main label')];
        return Math.max(...items.filter((item) => !item.closest('[inert]')).map((item) => item.getBoundingClientRect().bottom));
      });
    for (const name of ['Calendario', 'Rotaciones', 'Vacaciones', 'Ajustes']) {
      await section(page, name);
      await page.waitForTimeout(350);
      expect(await endOf(), name).toBeLessThanOrEqual((await nav.boundingBox())!.y - 8);
    }
    await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
    await page.waitForTimeout(350);
    expect(await endOf(), 'types').toBeLessThanOrEqual((await nav.boundingBox())!.y - 8);
    await section(page, 'Calendario');
    await openDay(page, '2026-12-10');
    const last = page.getByRole('dialog').getByRole('button', { name: /Crear una rotación/ });
    await last.scrollIntoViewIfNeeded();
    const box = (await last.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`gallery of states, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 780 });
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    const shot = async (name: string) => {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: `test-results/screens/state-${colorScheme}-${name}.png`,
        style: '[role=status].fixed { display: none !important }',
      });
    };
    await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
    await shot('empty-today-selected');
    await dayCell(page, '2026-12-16').tap();
    await shot('empty-selected');
    await createRotation(page, TWO_TWO_TWO);
    await addExtra(page, '2026-12-22', 'Día');
    await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
    await shot('today-selected-extra');
    // Every color at once: the pieces of the month are painted one by one.
    await page.evaluate(() => {
      const colors = ['amber', 'orange', 'coral', 'red', 'rose', 'plum', 'violet', 'indigo', 'blue', 'sky', 'teal', 'green', 'olive', 'brown', 'stone'];
      document.querySelectorAll<HTMLElement>('[data-active-month] .day-tile').forEach((tile, index) => {
        const piece = tile.querySelector<HTMLElement>('.shift-fade')!;
        piece.dataset.shift = colors[index % colors.length]!;
        if (index % 2 === 0) tile.dataset.selected = '';
      });
    });
    await shot('all-colors');
    await section(page, 'Ajustes');
    await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
    await shot('types');
    await page.getByRole('button', { name: 'Editar Noche' }).click();
    await page.getByRole('button', { name: 'Agregar horario' }).click();
    await page.getByRole('dialog').locator('div.overflow-y-auto').evaluate((element) => element.scrollTo(0, 9999));
    await shot('colors-icons');
    await page.getByRole('button', { name: /^Empieza/ }).click();
    await shot('time');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await section(page, 'Rotaciones');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rotaciones');
    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('button', { name: /^Empieza el/ }).click();
    await shot('date');
  });
}
