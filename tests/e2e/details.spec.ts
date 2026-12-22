import { expect, test, type Locator, type Page } from '@playwright/test';

import { addVacation, createRotation, dayCell, openApp, openDay, section, TWO_TWO_TWO } from './helpers';

const dot = (page: Page, date: string, edge: 'start' | 'end') => dayCell(page, date).locator(`[data-mark='${edge}']`);
const box = async (locator: Locator) => (await locator.boundingBox())!;

/** Night from 18:00 to 06:00 and, if given, other colors, as if the person had edited the types. */
const editTypes = (page: Page, colors: Record<string, string> = {}) =>
  page.evaluate(
    (byId) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('turnario');
        open.onsuccess = () => {
          const transaction = open.result.transaction('shiftTypes', 'readwrite');
          const store = transaction.objectStore('shiftTypes');
          const request = store.getAll();
          request.onsuccess = () => {
            for (const type of request.result) {
              const hours = type.id === 'default-night' ? { startTime: '18:00', endTime: '06:00' } : {};
              store.put({ ...type, ...hours, color: byId[type.id] ?? type.color });
            }
          };
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    colors,
  );

async function finishOn(page: Page, date: string): Promise<void> {
  const dialog = await openDay(page, date);
  await dialog.getByRole('button', { name: /Terminar la rotación aquí/ }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: /^Terminar/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** In its top corner: inside the curve of the card and apart from the number, or from the disc of today. */
async function checkDot(page: Page, date: string, edge: 'start' | 'end'): Promise<void> {
  const [cell, mark, number] = [await box(dayCell(page, date)), await box(dot(page, date, edge)), await box(dayCell(page, date).locator('[data-day-number]'))];
  const curve = await dayCell(page, date).locator('.shift-fade').first().evaluate((element) => Number.parseFloat(getComputedStyle(element).borderTopLeftRadius));
  const size = mark.width / 2;
  const [x, y] = [mark.x + size, mark.y + size];
  const side = edge === 'start' ? x - cell.x : cell.x + cell.width - x;
  expect(side).toBeCloseTo(y - cell.y, 0);
  expect(side).toBeLessThan(cell.width / 4);
  if (side < curve) expect(Math.hypot(curve - side, curve - (y - cell.y)) + size).toBeLessThan(curve - 0.5);
  const apart = Math.hypot(number.x + number.width / 2 - x, number.y + number.height / 2 - y);
  expect(apart - size - number.width / 2).toBeGreaterThan(0.4);
  const colors = await dot(page, date, edge).evaluate((element) => [
    getComputedStyle(element).backgroundColor, getComputedStyle(element.parentElement!).color,
  ]);
  expect(colors[0]).toBe(colors[1]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`dots mark where a rotation starts and ends, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await createRotation(page, TWO_TWO_TWO);
    await finishOn(page, '2026-12-22');
    await createRotation(page, { startDate: '2026-12-25', steps: [['Libre', 1], ['Día', 1]] });
    await finishOn(page, '2026-12-25');
    await createRotation(page, { startDate: '2026-12-28', steps: [['Noche', 2], ['Día', 1]] });
    await page.keyboard.press('Escape');
    for (const width of [320, 360, 393, 1180]) {
      await page.setViewportSize({ width, height: 780 });
      await page.waitForTimeout(400);
      await checkDot(page, '2026-12-01', 'start');
      await checkDot(page, '2026-12-22', 'end');
      await checkDot(page, '2026-12-25', 'start');
      await checkDot(page, '2026-12-25', 'end');
      await page.screenshot({ path: `test-results/screens/r7-${colorScheme}-dots-${width}.png` });
    }
    await expect(dot(page, '2026-12-22', 'start')).toHaveCount(0);
    await expect(dayCell(page, '2026-12-25')).toHaveAccessibleName(/Empieza una rotación\. Termina una rotación\./);
    await page.setViewportSize({ width: 360, height: 780 });
    await editTypes(page, { 'default-day': 'plum', 'default-night': 'sky', 'default-rest': 'stone' });
    await page.reload();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/r7-${colorScheme}-dots-colors.png` });
    await page.addStyleTag({ content: 'html { font-size: 150% }' });
    await page.waitForTimeout(400);
    await checkDot(page, '2026-12-22', 'end');
    await checkDot(page, '2026-12-25', 'start');
  });

  test(`a day without a shift: icon and order of the actions, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await dayCell(page, '2026-12-17').tap();
    await page.waitForTimeout(500);
    const background = (locator: Locator) => locator.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(await background(page.locator('[data-selected-bar] [data-shift]'))).toBe(await background(page.getByRole('region', { name: 'Calendario' })));
    await page.screenshot({ path: `test-results/screens/r7-${colorScheme}-empty.png` });
    await dayCell(page, '2026-12-17').tap();
    const actions = page.getByRole('region', { name: 'Vacaciones y rotación' }).getByRole('button');
    await expect(actions).toHaveText([/^Crear una rotación desde este día/, /^Agregar vacaciones/]);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/r7-${colorScheme}-actions.png` });
  });
}

test('night hours: no mention of the next day, and the shift still crosses midnight', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await editTypes(page);
  // The 22nd is a night. 23:00 in Bogotá.
  await page.clock.setFixedTime(new Date('2026-12-23T04:00:00Z'));
  await page.reload();
  const top = page.locator('[data-top-surface]');
  await expect(top).toContainText(/6:00\sp\.\sm\. a 6:00\sa\.\sm\./);
  await expect(top).toContainText('En curso. Termina en 7 h');
  await expect(top.locator('[data-dial-arc]')).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/screens/r7-hours-12.png' });
  const dialog = await openDay(page, '2026-12-22');
  await expect(dialog).toContainText(/6:00\sp\.\sm\. a 6:00\sa\.\sm\./);
  await expect(page.getByText('día siguiente')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Ajustes');
  await page.getByText('18:00', { exact: true }).click();
  await section(page, 'Calendario');
  await expect(top).toContainText('18:00 a 06:00');
  await expect(top).toContainText('En curso. Termina en 7 h');
  await expect(page.getByText('día siguiente')).toHaveCount(0);
});

const EDIT_VACATION = /^Editar estas vacaciones/;
const EDIT = /^Editar esta rotación/;
const SEE = /^Ver mis rotaciones/;
const CREATE = /^Crear una rotación desde este día/;
const VACATION = /^Agregar vacaciones/;
const FINISH = /^Terminar la rotación aquí/;

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the last actions of a day follow its context, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await createRotation(page, TWO_TWO_TWO);
    await addVacation(page, '2026-12-10', '2026-12-12');
    await finishOn(page, '2026-12-22');
    const actions = page.getByRole('region', { name: 'Vacaciones y rotación' }).getByRole('button');
    const expectActions = async (name: string, date: string, order: RegExp[]) => {
      const dialog = await openDay(page, date);
      await expect(actions, name).toHaveText(order);
      const main = dialog.getByRole('region', { name: 'Acciones de este día' }).getByRole('button');
      await expect(main.first()).toHaveText(/^(Poner|Cambiar) turno$/);
      await expect(main.nth(1)).toHaveText('Adicional');
      await actions.last().scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `test-results/screens/r8-${colorScheme}-${name}.png` });
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    };
    await expectActions('empty', '2026-12-24', [CREATE, VACATION]);
    await expectActions('start', '2026-12-01', [EDIT, SEE, VACATION, FINISH]);
    await expectActions('middle', '2026-12-08', [SEE, CREATE, VACATION, FINISH]);
    await expectActions('end', '2026-12-22', [SEE, CREATE, VACATION]);
    await expectActions('vacation', '2026-12-11', [EDIT_VACATION, SEE, CREATE, FINISH]);
    // A rotation of a single day starts and ends on it.
    await createRotation(page, { startDate: '2026-12-28', steps: [['Libre', 1], ['Día', 1]] });
    await finishOn(page, '2026-12-28');
    await expectActions('single', '2026-12-28', [EDIT, SEE, VACATION]);
  });
}

test('each of the last actions opens its own flow', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await addVacation(page, '2026-12-10', '2026-12-12');
  const press = async (date: string, name: RegExp) => {
    const dialog = await openDay(page, date);
    await dialog.getByRole('button', { name }).click();
  };
  const opens = async (title: string) => {
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: title })).toHaveCount(0);
  };
  await press('2026-12-01', EDIT);
  await opens('Editar rotación');
  await press('2026-12-08', CREATE);
  await opens('Nueva rotación');
  await press('2026-12-11', EDIT_VACATION);
  await opens('Editar vacaciones');
  await press('2026-12-08', VACATION);
  await expect(page.getByRole('group', { name: 'Elegir vacaciones' })).toContainText('Toca el último día');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await press('2026-12-08', SEE);
  await expect(page.getByRole('heading', { name: 'Rotaciones', level: 1 })).toBeVisible();
  await section(page, 'Calendario');
  await finishOn(page, '2026-12-08');
  await expect(dot(page, '2026-12-08', 'end')).toHaveCount(1);
});
