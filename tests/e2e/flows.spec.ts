import { expect, test } from '@playwright/test';

import {
  addExtra, addVacation, createRotation, dayCell, fillRotation, openApp, openDay, pickDate, pickTime, section, TWO_TWO_TWO,
} from './helpers';

const DAILY = { startDate: '2026-12-01', steps: [['Día', 1], ['Noche', 1], ['Libre', 1]] as [string, number][] };

test('welcome: customize types and start with an empty calendar', async ({ page }) => {
  await openApp(page, { skipWelcome: false });
  await page.getByRole('button', { name: 'Elegir mis turnos' }).click();
  await page.getByRole('button', { name: 'Agregar otro turno' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo turno' });
  await dialog.getByRole('button', { name: 'Guardar turno' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Escribe un nombre');
  await dialog.getByLabel('Nombre', { exact: true }).fill('Guardia nocturna');
  await dialog.getByLabel('Nombre corto para el calendario').fill('Guardia');
  await dialog.getByRole('button', { name: 'Agregar horario' }).click();
  await pickTime(page, 'Empieza', '18:00');
  await pickTime(page, 'Termina', '06:00');
  await expect(dialog.getByText('Termina al día siguiente.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Guardar turno' }).click();
  await expect(page.getByText('Trabajo, 6:00 p. m. a 6:00 a. m.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ir al calendario' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy: Sin turno' })).toBeVisible();
  await expect(page.locator("[data-active-month] [data-shift]:not([data-shift='none'])")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hoy: Sin turno' })).toBeVisible();
});

test('rotation: create, survive a reload, look at other months and come back', async ({ page }) => {
  await openApp(page);
  await createRotation(page, { startDate: '2026-12-01', steps: [['Día', 3], ['Noche', 2], ['Libre', 1]] });
  for (const [date, name] of [['2026-12-03', 'Día'], ['2026-12-04', 'Noche'], ['2026-12-06', 'Libre'], ['2026-12-07', 'Día']]) {
    await expect(dayCell(page, date!)).toContainText(name!);
  }
  await expect(dayCell(page, '2026-11-30')).toHaveAccessibleName(/Sin turno/);
  await page.reload();
  await expect(dayCell(page, '2026-12-04')).toContainText('Noche');

  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.getByRole('button', { name: 'Febrero 2027' })).toBeVisible();
  await expect(page.getByText('Martes 22 de diciembre')).toBeVisible();
  await section(page, 'Ajustes');
  await section(page, 'Calendario');
  await expect(page.getByRole('button', { name: 'Febrero 2027' })).toBeVisible();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Diciembre 2026' })).toBeVisible();

  await page.getByRole('button', { name: 'Diciembre 2026' }).click();
  for (let year = 0; year < 5; year += 1) await page.getByRole('button', { name: 'Año siguiente' }).click();
  await page.getByRole('button', { name: 'Marzo 2031' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Marzo 2031' })).toBeVisible();
  await expect(page.locator('[data-active-month] [data-shift]')).toHaveCount(42);
});

test('swipe changes month and vertical movement does not', async ({ page }) => {
  await openApp(page);
  const client = await page.context().newCDPSession(page);
  const swipe = async (dx: number, dy: number) => {
    const start = { x: 180, y: 560 };
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (let step = 1; step <= 10; step += 1) {
      const point = { x: start.x + (dx * step) / 10, y: start.y + (dy * step) / 10 };
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
      await page.waitForTimeout(16);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await swipe(-160, 4);
  await expect(page.getByRole('button', { name: 'Enero 2027' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await swipe(160, 4);
  await expect(page.getByRole('button', { name: 'Diciembre 2026' })).toBeVisible();
  await swipe(6, -160);
  await expect(page.getByRole('button', { name: 'Diciembre 2026' })).toBeVisible();
});

test('manual shift: assign, replace, and go back to the rotation', async ({ page }) => {
  await openApp(page);
  await createRotation(page, DAILY);
  await expect(dayCell(page, '2026-12-24')).toContainText('Libre');
  let dialog = await openDay(page, '2026-12-24');
  await dialog.getByRole('button', { name: 'Cambiar turno' }).click();
  await dialog.getByRole('button', { name: /^Noche/ }).click();
  await expect(dayCell(page, '2026-12-24')).toContainText('Noche');
  await expect(dayCell(page, '2026-12-25')).toContainText('Día');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  dialog = await openDay(page, '2026-12-24');
  await expect(dialog.getByText('En tu rotación sería Libre')).toBeVisible();
  await dialog.getByRole('button', { name: /Volver al turno de la rotación/ }).click();
  await expect(dayCell(page, '2026-12-24')).toContainText('Libre');
});

test('extras: several on one day, edit, delete and undo', async ({ page }) => {
  await openApp(page);
  await addExtra(page, '2026-12-22', 'Día');
  await expect(dayCell(page, '2026-12-22')).toContainText('+Día');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoy: Día');
  await addExtra(page, '2026-12-22', 'Noche');
  await expect(dayCell(page, '2026-12-22')).toContainText('+2');
  await expect(page.getByRole('group', { name: 'Turnos de hoy' }).getByRole('button')).toHaveText([/^Día/, /^Noche/]);
  const dialog = await openDay(page, '2026-12-22');
  await dialog.getByRole('button', { name: 'Editar adicional Día' }).click();
  await expect(dialog.getByRole('button', { name: /Libre/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Eliminar adicional' }).click();
  await expect(dayCell(page, '2026-12-22')).toContainText('+Noche');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(dayCell(page, '2026-12-22')).toContainText('+2');
});

test('vacations: pick on the calendar, edit, reject overlaps and delete', async ({ page }) => {
  await openApp(page);
  await createRotation(page, { ...DAILY, startDate: '2026-12-07' });
  await addVacation(page, '2026-12-08', '2026-12-10');
  for (const date of ['2026-12-08', '2026-12-09', '2026-12-10']) await expect(dayCell(page, date)).toContainText('Vacac.');
  await expect(dayCell(page, '2026-12-11')).toContainText('Noche');

  // Same first day as an existing period, reached from the section this time.
  await section(page, 'Vacaciones');
  await page.getByRole('button', { name: 'Agregar' }).click();
  await dayCell(page, '2026-12-05').click();
  await dayCell(page, '2026-12-09').click();
  await page.getByRole('button', { name: /^Continuar/ }).click();
  let dialog = page.getByRole('dialog', { name: 'Agregar vacaciones' });
  await dialog.getByRole('button', { name: 'Guardar vacaciones' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Se cruzan con las vacaciones');
  await dialog.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();

  dialog = await openDay(page, '2026-12-09');
  await dialog.getByRole('button', { name: /Editar estas vacaciones/ }).click();
  dialog = page.getByRole('dialog', { name: 'Editar vacaciones' });
  await pickDate(page, 'Último día', '2027-01-03');
  await dialog.getByRole('button', { name: 'Guardar vacaciones' }).click();
  await expect(dayCell(page, '2026-12-31')).toContainText('Vacac.');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Hoy: Vacaciones' })).toBeVisible();

  await section(page, 'Vacaciones');
  await expect(page.getByText('8 dic 2026 al 3 ene 2027')).toBeVisible();
  await page.getByRole('button', { name: /Editar vacaciones/ }).click();
  await page.getByRole('button', { name: 'Eliminar vacaciones' }).click();
  await expect(page.getByRole('heading', { name: 'Aún no tienes vacaciones' })).toBeVisible();
  await section(page, 'Calendario');
  await expect(dayCell(page, '2026-12-08')).toContainText('Noche');
});

test('new rotation right after vacations ends the previous one before them', async ({ page }) => {
  await openApp(page);
  await createRotation(page, { ...DAILY, startDate: '2026-12-22' });
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await addVacation(page, '2027-01-10', '2027-01-20');
  const dialog = await openDay(page, '2027-01-21');
  await dialog.getByRole('button', { name: /Crear una rotación desde este día/ }).click();
  await fillRotation(page, { startDate: '2027-01-21', steps: [['Noche', 1]] });
  await expect(page.getByText('La rotación anterior terminará el 9 ene 2027')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar rotación' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Rotaciones');
  await expect(page.getByText('Hasta el 9 ene 2027, antes de tus vacaciones')).toBeVisible();
  await section(page, 'Calendario');
  await expect(dayCell(page, '2027-01-20')).toContainText('Vacac.');
  await expect(dayCell(page, '2027-01-21')).toContainText('Noche');
});

test('editing a rotation can keep the past', async ({ page }) => {
  await openApp(page);
  await createRotation(page, DAILY);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Editar' }).click();
  const form = page.getByRole('dialog', { name: 'Editar rotación' });
  await form.getByRole('button', { name: 'Quitar Día' }).click();
  await form.getByRole('button', { name: 'Guardar rotación' }).click();
  await expect(page.getByRole('heading', { name: 'Esto cambia días que ya pasaron' })).toBeVisible();
  await page.getByRole('button', { name: 'Cambiar desde el 22 dic 2026' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Anteriores' })).toBeVisible();
  await section(page, 'Calendario');
  await expect(dayCell(page, '2026-12-01')).toContainText('Día');
  await expect(dayCell(page, '2026-12-19')).toContainText('Día');
  await expect(dayCell(page, '2026-12-25')).not.toContainText('Día');
});

test('finish and delete a rotation, and protect unsaved forms', async ({ page }) => {
  await openApp(page);
  await createRotation(page, DAILY);
  const dialog = await openDay(page, '2026-12-28');
  await dialog.getByRole('button', { name: /Terminar la rotación aquí/ }).click();
  await page.getByRole('button', { name: 'Terminar rotación' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(dayCell(page, '2026-12-28')).toContainText('Día');
  await expect(dayCell(page, '2026-12-28')).toHaveAccessibleName(/Termina una rotación/);
  await expect(dayCell(page, '2026-12-29')).toHaveAccessibleName(/Sin turno/);

  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByText('Sin fecha de fin').click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: '¿Salir sin guardar?' })).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await page.getByRole('button', { name: 'Guardar rotación' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Sin fecha de fin')).toBeVisible();

  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('button', { name: 'Terminarla ayer y conservar lo pasado' }).click();
  await expect(page.getByText('Hasta el 21 dic 2026')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('button', { name: 'Eliminar todo, también lo pasado' }).click();
  await expect(page.getByRole('heading', { name: 'Aún no tienes una rotación' })).toBeVisible();
});

test('reorder steps with buttons and by dragging', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Crear rotación' }).click();
  await fillRotation(page, TWO_TWO_TWO);
  const order = () => page.getByRole('dialog').getByRole('group').evaluateAll((items) => items.map((item) => item.getAttribute('aria-label')?.split(' ').at(-1)));
  await page.getByRole('button', { name: 'Bajar Día' }).click();
  expect(await order()).toEqual(['Noche', 'Día', 'Libre']);
  await page.waitForTimeout(400);
  const handle = page.locator('.cursor-grab').first();
  await handle.scrollIntoViewIfNeeded();
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y + 150, { steps: 12 });
  await page.mouse.up();
  await expect.poll(order).toEqual(['Día', 'Noche', 'Libre']);
});

test('types: rename only from today, and retire one in use', async ({ page }) => {
  await openApp(page);
  await createRotation(page, DAILY);
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await page.getByRole('button', { name: 'Editar Noche' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Velada');
  await page.getByRole('radio', { name: 'Rosa' }).check();
  await page.getByRole('button', { name: 'Guardar turno' }).click();
  await page.getByRole('button', { name: 'Solo desde hoy' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Velada', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Editar Día' }).click();
  await page.getByRole('button', { name: 'Quitar este turno' }).click();
  await expect(page.getByText(/Esos días no van a cambiar/)).toBeVisible();
  await page.getByRole('button', { name: 'Quitar turno', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Quitados' })).toBeVisible();
  await section(page, 'Calendario');
  await expect(dayCell(page, '2026-12-02')).toContainText('Noche');
  await expect(dayCell(page, '2026-12-23')).toContainText('Velada');
  await expect(dayCell(page, '2026-12-22')).toContainText('Día');
});

test('settings: theme, week start and hour format are remembered', async ({ page }) => {
  await openApp(page);
  await section(page, 'Ajustes');
  await page.getByText('Oscuro').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('Domingo').click();
  await expect(page.getByRole('radio', { name: 'Domingo' })).toBeChecked();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('Auto', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await section(page, 'Calendario');
  await expect(page.locator('[data-active-month] [data-date]').first()).toHaveAttribute('data-date', '2026-11-29');
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: 'Ver la bienvenida otra vez' }).click();
  await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
});

test('backup: export, restore over other data, and go back', async ({ page }) => {
  await openApp(page);
  await createRotation(page, DAILY);
  await section(page, 'Ajustes');
  // Chromium on Linux has no share panel, so the file is downloaded.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Guardar una copia/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('turnario-2026-12-22.json');
  const path = await download.path();
  await expect(page.getByText(/Última copia: 22 de diciembre de 2026/)).toBeVisible();

  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('button', { name: 'Eliminar todo, también lo pasado' }).click();
  await expect(page.getByRole('heading', { name: 'Aún no tienes una rotación' })).toBeVisible();

  await section(page, 'Ajustes');
  const input = page.locator('input[type=file]');
  await input.setInputFiles({ name: 'foto.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByRole('alert').filter({ hasText: 'no es una copia de Turnario' })).toBeVisible();
  await input.setInputFiles(path);
  await expect(page.getByText(/1 rotación/)).toBeVisible();
  await page.getByRole('button', { name: 'Reemplazar mis datos' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Calendario');
  await expect(dayCell(page, '2026-12-02')).toContainText('Noche');

  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Volver a lo que tenías antes/ }).click();
  await page.getByRole('button', { name: 'Reemplazar mis datos' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Calendario');
  await expect(dayCell(page, '2026-12-02')).toHaveAccessibleName(/Sin turno/);
});

test('offline: opens, calculates and saves without a connection', async ({ page, context }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost') && !request.url().startsWith('blob:')) external.push(request.url());
  });
  await openApp(page);
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('/rotaciones');
  await expect(page.getByRole('heading', { name: 'Rotaciones' })).toBeVisible();
  await createRotation(page, DAILY);
  await addExtra(page, '2026-12-23', 'Día');
  await addVacation(page, '2026-12-25', '2026-12-26');
  await page.reload();
  await expect(dayCell(page, '2026-12-23')).toContainText('+Día');
  await expect(dayCell(page, '2026-12-25')).toContainText('Vacac.');
  await section(page, 'Ajustes');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Guardar una copia/ }).click(),
  ]);
  expect(download.suggestedFilename()).toContain('turnario');
  expect(external).toEqual([]);
});

test('back button returns to the calendar', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await section(page, 'Vacaciones');
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
});
