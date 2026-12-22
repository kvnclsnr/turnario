import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, openApp, pickDate, section, TWO_TWO_TWO } from './helpers';

const bar = (page: Page) => page.getByRole('group', { name: 'Elegir vacaciones' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Agregar vacaciones' });
const next = (page: Page) => bar(page).getByRole('button', { name: /^Continuar/ });
const edge = (page: Page, name: 'inicio' | 'fin') =>
  bar(page).locator('> :not([inert])').getByRole('button', { name: new RegExp(`^Editar ${name}`) });
const mark = (page: Page, date: string) => dayCell(page, date).getAttribute('data-pick-mark');
const message = (page: Page) => bar(page).locator('[data-pick-message]').last();
const surface = (page: Page, date: string) =>
  dayCell(page, date).locator('.shift-fade').first().evaluate((element) => getComputedStyle(element).backgroundColor);

async function startPicking(page: Page): Promise<void> {
  await section(page, 'Vacaciones');
  await page.getByRole('button', { name: /^Agregar/ }).first().tap();
  await expect(message(page)).toContainText('Toca el primer día');
}

const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`);

/** Everything stored about vacations and shifts, to prove a preview writes nothing. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const open = indexedDB.open('turnario');
        open.onsuccess = () => {
          const names = ['vacations', 'manualShifts', 'rotations', 'extraShifts'];
          const transaction = open.result.transaction(names);
          const requests = names.map((name) => transaction.objectStore(name).getAll());
          transaction.oncomplete = () => {
            open.result.close();
            resolve(JSON.stringify(requests.map((request) => request.result)));
          };
        };
      }),
  );

test('the range is painted as it is chosen, and nothing is stored before saving', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  const before = await stored(page);
  await startPicking(page);
  await dayCell(page, '2026-12-28').tap();
  await expect(message(page)).toContainText('Toca el último día');
  await expect(dayCell(page, '2026-12-28').locator('.shift-fade')).toHaveAttribute('data-shift', 'teal');
  await expect(dayCell(page, '2026-12-28')).toContainText('Inicio');
  await page.getByRole('button', { name: 'Mes siguiente' }).tap();
  await dayCell(page, '2027-01-05').tap();
  await expect(next(page)).toContainText('9 días');
  await expect(sheet(page)).toHaveCount(0);

  // The same color from one end to the other, on both months.
  await page.waitForTimeout(500);
  const color = await surface(page, '2027-01-05');
  for (const date of ['2027-01-01', '2027-01-04']) {
    expect(await mark(page, date)).toBe('middle');
    expect(await surface(page, date)).toBe(color);
  }
  await expect(dayCell(page, '2027-01-05')).toContainText('Fin');
  expect(await mark(page, '2027-01-06')).toBeNull();
  await page.getByRole('button', { name: 'Mes anterior' }).tap();
  expect(await mark(page, '2026-12-28')).toBe('start');
  expect(await mark(page, '2026-12-30')).toBe('middle');
  expect(await stored(page)).toBe(before);

  // From the summary: back to correct, cancel, and nothing has changed.
  await next(page).tap();
  await expect(sheet(page)).toContainText('9 días');
  await expect(sheet(page)).toContainText('Tu rotación sigue contando');
  await sheet(page).getByRole('button', { name: 'Corregir fechas' }).tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect(next(page)).toContainText('9 días');
  await next(page).tap();
  await sheet(page).getByRole('button', { name: 'Cancelar' }).tap();
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(dayCell(page, '2026-12-28')).toContainText('Noche');
  expect(await stored(page)).toBe(before);

  // Saving, and still there after a reload.
  await addVacation(page, '2026-12-28', '2026-12-30');
  await page.reload();
  await expect(dayCell(page, '2026-12-29')).toContainText('Vacac.');
  await expect(dayCell(page, '2026-12-27')).toContainText('Noche');
});

test('each end can be changed from the calendar, also in another month', async ({ page }) => {
  await openApp(page);
  await startPicking(page);
  await dayCell(page, '2026-12-14').tap();
  await dayCell(page, '2026-12-18').tap();

  await dayCell(page, '2026-12-14').tap();
  await expect(message(page)).toContainText('Toca el nuevo inicio');
  await expect(dayCell(page, '2026-12-14')).toHaveAttribute('data-selected', '');
  // Past the end: explained, not applied, and it can go on.
  await dayCell(page, '2026-12-20').tap();
  await expect(message(page)).toContainText('Va después del fin');
  expect(await mark(page, '2026-12-14')).toBe('start');
  await dayCell(page, '2026-12-16').tap();
  await expect(next(page)).toContainText('3 días');

  await dayCell(page, '2026-12-18').tap();
  await expect(message(page)).toContainText('Toca el nuevo fin');
  await dayCell(page, '2026-12-10').tap();
  await expect(message(page)).toContainText('Va antes del inicio');
  await page.getByRole('button', { name: 'Mes siguiente' }).tap();
  await dayCell(page, '2027-01-20').tap();
  await expect(next(page)).toContainText('36 días');

  // A day that is not an end asks which one to change, and the bar goes to its month.
  await dayCell(page, '2027-01-12').tap();
  await expect(edge(page, 'inicio')).toHaveText(/Editar inicio/);
  await edge(page, 'inicio').tap();
  await expect(dayCell(page, '2026-12-16')).toHaveAttribute('data-selected', '');
  await bar(page).locator('> :not([inert])').getByRole('button', { name: 'Volver' }).tap();
  await expect(next(page)).toContainText('36 días');

  // Back undoes editing first, then the end, then the start.
  await edge(page, 'fin').tap();
  await expect(message(page)).toContainText('Toca el nuevo fin');
  await page.waitForTimeout(100);
  await page.goBack();
  await expect(next(page)).toBeVisible();
  await page.goBack();
  await expect(message(page)).toContainText('Toca el último día');
  await page.goBack();
  await expect(message(page)).toContainText('Toca el primer día');
});

test('a single day: chosen with two touches, and its ends are changed one at a time', async ({ page }) => {
  await openApp(page);
  await startPicking(page);
  await dayCell(page, '2026-12-24').tap();
  await dayCell(page, '2026-12-24').tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(dayCell(page, '2026-12-24')).toContainText('1 día');
  await expect(next(page)).toContainText('1 día');
  await expect(edge(page, 'inicio')).toContainText('24 dic');
  await expect(edge(page, 'fin')).toContainText('24 dic');

  await dayCell(page, '2026-12-24').tap();
  await expect(edge(page, 'fin')).toHaveText(/Editar fin/);
  expect(await mark(page, '2026-12-24')).toBe('single');
  await edge(page, 'fin').tap();
  await dayCell(page, '2026-12-26').tap();
  await expect(next(page)).toContainText('3 días');
  await dayCell(page, '2026-12-26').tap();
  await dayCell(page, '2026-12-24').tap();
  await expect(next(page)).toContainText('1 día');
  await edge(page, 'inicio').tap();
  await dayCell(page, '2026-12-22').tap();
  await expect(next(page)).toContainText('3 días');
  // The Today button moves the calendar without choosing a day.
  await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
  await expect(next(page)).toContainText('3 días');
  await expect(page.locator('[data-selected-bar]')).toBeHidden();
});

test('the summary explains crossed dates and overlaps without losing the range', async ({ page }) => {
  await openApp(page);
  await addVacation(page, '2026-12-10', '2026-12-12');
  await startPicking(page);
  await dayCell(page, '2026-12-08').tap();
  await dayCell(page, '2026-12-11').tap();
  await next(page).tap();
  const alert = sheet(page).getByRole('alert');
  await expect(alert).toContainText('Se cruzan con las vacaciones que empiezan el 10 dic 2026');
  const before = await stored(page);
  await sheet(page).getByRole('button', { name: 'Guardar vacaciones' }).tap();
  await expect(alert).toContainText('Se cruzan');
  expect(await stored(page)).toBe(before);

  await pickDate(page, 'Primer día', '2026-12-14');
  await expect(alert).toContainText('La fecha final no puede ser anterior');
  await expect(sheet(page)).toContainText('Revisa las fechas');
  await pickDate(page, 'Último día', '2026-12-16');
  await expect(alert).toBeEmpty();
  // What was corrected here is what the calendar shows on the way back.
  await sheet(page).getByRole('button', { name: 'Corregir fechas' }).tap();
  await expect(sheet(page)).toHaveCount(0);
  expect(await mark(page, '2026-12-14')).toBe('start');
  expect(await mark(page, '2026-12-16')).toBe('end');
  await next(page).tap();
  await sheet(page).getByRole('button', { name: 'Guardar vacaciones' }).tap();
  // The period just stored is never announced as crossing itself.
  for (let check = 0; check < 6; check += 1) {
    expect(await page.getByText('Se cruzan').count()).toBe(0);
    await page.waitForTimeout(30);
  }
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(dayCell(page, '2026-12-15')).toContainText('Vacac.');
});

test('keyboard: choose, change an end and open the summary', async ({ page }) => {
  await openApp(page);
  await startPicking(page);
  await dayCell(page, '2026-12-22').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(bar(page).getByRole('status')).toContainText('2 días. Puedes continuar o editar el inicio y el fin');
  await edge(page, 'fin').focus();
  await page.keyboard.press('Enter');
  await expect(dayCell(page, '2026-12-23')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(bar(page).getByRole('status')).toContainText('9 días');
  await next(page).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  await expect(next(page)).toBeFocused();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`days without a shift and the bar at every size, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    const shot = async (name: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: `test-results/screens/r6-${colorScheme}-${name}.png` });
    };
    await addExtra(page, '2026-12-17', 'Día');
    await addExtra(page, '2026-12-18', 'Día');
    await addExtra(page, '2026-12-18', 'Noche');
    await dayCell(page, '2026-12-17').tap();
    await expect(page.locator('[data-selected-bar]')).toContainText('Sin turno + Día');
    await shot('empty');
    // The cells have a surface, quiet and the same height, and a chosen day is told apart.
    expect(await surface(page, '2026-12-15')).not.toBe('rgba(0, 0, 0, 0)');
    const heights = await page.locator('[data-active-month] [data-date]').evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().height)));
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
    expect(await violations(page)).toEqual([]);

    await startPicking(page);
    await dayCell(page, '2026-12-15').tap();
    await shot('last');
    await dayCell(page, '2026-12-24').tap();
    for (const width of [320, 360, 393]) {
      await page.setViewportSize({ width, height: 780 });
      await shot(`review-${width}`);
      const bounds = (await page.locator('[data-bottom-bar]').boundingBox())!;
      for (const button of await bar(page).getByRole('button').all()) {
        const box = (await button.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(bounds.x);
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 0.5);
        expect(await button.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
      }
      // The last row can be seen whole above the bar.
      await page.evaluate(() => window.scrollTo(0, 9999));
      const last = (await dayCell(page, '2027-01-10').boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(bounds.y);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    expect(await violations(page)).toEqual([]);
    await dayCell(page, '2026-12-20').tap();
    await shot('choose');
    await edge(page, 'inicio').tap();
    await shot('edit');
    await dayCell(page, '2026-12-27').tap();
    await shot('rejected');
    await page.setViewportSize({ width: 320, height: 780 });
    await shot('rejected-320');
    await dayCell(page, '2026-12-24').tap();
    await shot('single-320');
    await page.setViewportSize({ width: 393, height: 780 });
    await next(page).tap();
    await shot('summary');
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await page.addStyleTag({ content: 'html { font-size: 150% }' });
    await shot('large-text');
    await page.setViewportSize({ width: 1180, height: 820 });
    await shot('desktop');
  });
}

test('the chosen day joins its extras with a plus sign and keeps long names readable', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await addExtra(page, '2026-12-17', 'Día');
  await addExtra(page, '2026-12-17', 'Noche');
  const row = page.locator('[data-selected-bar]');
  if (await row.isHidden()) await dayCell(page, '2026-12-17').tap();
  await expect(row).toContainText('Libre + Día + Noche');
  // Names as long as the app allows, stored as the person would have written them.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('turnario');
        open.onsuccess = () => {
          const transaction = open.result.transaction('shiftTypes', 'readwrite');
          const store = transaction.objectStore('shiftTypes');
          for (const [id, name] of [['default-day', 'Guardia de fin de semana'], ['default-night', 'Refuerzo de madrugada']] as const) {
            const request = store.get(id);
            request.onsuccess = () => store.put({ ...request.result, name });
          }
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await dayCell(page, '2026-12-17').tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/screens/r6-long-names.png' });
  const text = row.getByRole('button').getByText('Libre + Guardia');
  expect(await text.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: /Detalles$/ }).tap();
  for (const name of ['Guardia de fin de semana', 'Refuerzo de madrugada']) {
    await expect(page.getByRole('dialog').getByText(name).first()).toBeVisible();
  }
});
