import { expect, test, type Page } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, openApp, openDay, pickDate, section, TWO_TWO_TWO, settled } from './helpers';

const bar = (page: Page) => page.locator('[data-selected-bar]');
const dialog = (page: Page) => page.getByRole('dialog');
const pickBar = (page: Page) => page.getByRole('group', { name: 'Elegir vacaciones' });
const historyLength = (page: Page) => page.evaluate(() => window.history.length);
const mark = (page: Page) =>
  page.evaluate(() => {
    const state = window.history.state as { page?: number; layer?: number } | null;
    return `${window.location.pathname} ${state?.page ?? 0}.${state?.layer ?? 0}`;
  });

test('the row of the chosen day only exists while a day is chosen', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await expect(bar(page)).toBeHidden();
  await expect(page.getByText(/Toca un día/)).toHaveCount(0);

  await dayCell(page, '2026-12-15').tap();
  await expect(bar(page)).toContainText('Martes 15 de diciembre');
  await dayCell(page, '2026-12-17').tap();
  await expect(bar(page)).toContainText('Jueves 17 de diciembre');
  await expect(dialog(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'Quitar la selección' }).tap();
  await expect(bar(page)).toBeHidden();
  await expect(page.locator('[data-selected]')).toHaveCount(0);
  await expect(dayCell(page, '2026-12-17')).toBeFocused();

  // Keyboard: choose, reach the row, leave with Escape.
  await page.keyboard.press('Enter');
  await expect(bar(page)).toContainText('Jueves 17');
  await page.keyboard.press('Escape');
  await expect(bar(page)).toBeHidden();
});

test('two quick touches in the same place open the first day, even while the days move', async ({ page }) => {
  await openApp(page);
  // A busy computer can separate the touches so much that they are no longer a double one.
  // Only a pair as quick as the app asks for says something, so the others are repeated.
  let elapsed = Infinity;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await page.evaluate(() => {
      const times: number[] = [];
      (window as unknown as { times: number[] }).times = times;
      window.addEventListener('pointerdown', (event) => times.push(event.timeStamp), true);
    });
    const box = (await dayCell(page, '2026-12-08').boundingBox())!;
    // Near the top edge, where the day leaves the finger first.
    const point = [box.x + box.width / 2, box.y + 5] as const;
    await page.touchscreen.tap(...point);
    await page.waitForTimeout(150);
    await page.touchscreen.tap(...point);
    const [first, second] = await page.evaluate(() => (window as unknown as { times: number[] }).times);
    elapsed = second! - first!;
    test.info().annotations.push({ type: 'elapsed', description: String(Math.round(elapsed)) });
    if (elapsed < 440) break;
    await page.reload();
    await expect(dayCell(page, '2026-12-08')).toBeVisible();
  }
  expect(elapsed).toBeLessThan(440);
  await expect(dialog(page).getByRole('heading', { name: 'Martes 8 de diciembre' })).toBeVisible();
});

test('back: panel first, then the chosen day, and then it leaves', async ({ page }) => {
  await page.goto('about:blank');
  await openApp(page);
  const length = await historyLength(page);

  await dayCell(page, '2026-12-15').tap();
  await dayCell(page, '2026-12-17').tap();
  await dayCell(page, '2026-12-17').tap();
  await expect(dialog(page)).toBeVisible();
  await expect.poll(() => mark(page)).toBe('/ 0.2');
  await page.goBack();
  await expect(dialog(page)).toHaveCount(0);
  await expect(dayCell(page, '2026-12-17')).toHaveAttribute('data-selected', '');
  await page.goBack();
  await expect(bar(page)).toBeHidden();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();

  // Closing things by hand leaves nothing behind, however many times.
  for (const date of ['2026-12-03', '2026-12-09', '2026-12-22']) {
    await openDay(page, date);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Quitar la selección' }).tap();
  }
  await expect.poll(() => mark(page)).toBe('/ 0.0');
  expect(await historyLength(page)).toBeLessThanOrEqual(length + 2);
  await page.goBack();
  expect(page.url()).toBe('about:blank');
});

test('back from a section returns to the calendar once, and the next one leaves', async ({ page }) => {
  await page.goto('about:blank');
  await openApp(page);
  await dayCell(page, '2026-12-15').tap();
  await section(page, 'Rotaciones');
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).tap();
  await expect.poll(() => mark(page)).toBe('/ajustes/turnos 2.0');
  await page.getByRole('button', { name: 'Editar Día' }).tap();
  await expect(dialog(page)).toBeVisible();
  await expect.poll(() => mark(page)).toBe('/ajustes/turnos 2.1');
  await page.goBack();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Turnos y vacaciones' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();

  // Going to the calendar by its button does not pile up another calendar.
  await section(page, 'Vacaciones');
  await section(page, 'Calendario');
  await expect.poll(() => mark(page)).toBe('/ 0.0');
  await expect(bar(page)).toBeHidden();
  await page.goBack();
  expect(page.url()).toBe('about:blank');
});

test('back works after a reload and with unsaved changes', async ({ page }) => {
  await page.goto('about:blank');
  await openApp(page);
  await dayCell(page, '2026-12-15').tap();
  await expect.poll(() => mark(page)).toBe('/ 0.1');
  await page.reload();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
  await expect.poll(() => mark(page)).toBe('/ 0.0');

  await page.getByRole('button', { name: 'Crear mi rotación' }).tap();
  await page.getByRole('button', { name: 'Agregar Día' }).tap();
  await page.goBack();
  const question = page.getByRole('heading', { name: '¿Salir sin guardar?' });
  await expect(question).toBeVisible();
  await page.goBack();
  await expect(question).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Quitar Día' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar' }).tap();
  await page.getByRole('button', { name: 'Salir sin guardar' }).tap();
  await expect(dialog(page)).toHaveCount(0);
  await expect.poll(() => mark(page)).toBe('/ 0.0');
  await page.goBack();
  expect(page.url()).toBe('about:blank');
});

test('vacations: the bar takes the place of the navigation, and back undoes one step', async ({ page }) => {
  await openApp(page);
  await section(page, 'Vacaciones');
  const before = (await page.locator('[data-bottom-bar]').boundingBox())!;
  await page.getByRole('button', { name: 'Agregar vacaciones' }).tap();
  await expect(pickBar(page)).toContainText('Toca el primer día');
  await expect(page.getByRole('navigation')).toHaveCount(0);
  expect(await page.locator('[data-bottom-bar]').boundingBox()).toEqual(before);
  await expect(bar(page)).toBeHidden();

  // Across months and years, with the month controls available.
  await dayCell(page, '2026-12-28').tap();
  await expect(pickBar(page)).toContainText('Toca el último día');
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'test-results/screens/pick-light.png' });
  for (let month = 0; month < 2; month += 1) await page.getByRole('button', { name: 'Mes siguiente' }).tap();
  await dayCell(page, '2027-02-10').tap();
  await page.getByRole('button', { name: /^Continuar/ }).tap();
  await expect(dialog(page)).toContainText('45 días');

  await page.goBack();
  await expect(dialog(page)).toHaveCount(0);
  await expect(pickBar(page).getByRole('button', { name: /^Continuar/ })).toBeVisible();
  await page.goBack();
  await expect(pickBar(page)).toContainText('Toca el último día');
  await page.goBack();
  await expect(pickBar(page)).toContainText('Toca el primer día');
  await page.goBack();
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();

  // Cancelling, and then a vacation of a single day.
  await section(page, 'Vacaciones');
  await page.getByRole('button', { name: 'Agregar vacaciones' }).tap();
  await page.getByRole('button', { name: 'Cancelar' }).tap();
  await expect(page.getByRole('navigation')).toBeVisible();
  await section(page, 'Vacaciones');
  await page.getByRole('button', { name: 'Agregar vacaciones' }).tap();
  await dayCell(page, '2027-02-10').tap();
  await dayCell(page, '2027-02-10').tap();
  await page.getByRole('button', { name: /^Continuar/ }).tap();
  await page.getByRole('button', { name: 'Guardar vacaciones' }).tap();
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(dayCell(page, '2027-02-10')).toContainText('Vacac.');
  await expect.poll(() => mark(page)).toBe('/ 0.0');
});

test('the days follow the header and the chosen row without jumps', async ({ page }) => {
  await openApp(page);
  await page.waitForTimeout(500);
  // Slowed down, so a busy computer that skips frames still sees the steps. A jump would have none.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  /** Positions of the calendar on every frame while something changes. */
  const record = (selector: string) =>
    page.evaluate((target) => {
      const element = document.querySelector(target)!;
      const tops: number[] = [];
      const start = performance.now();
      (window as unknown as { tops: number[] }).tops = tops;
      const step = () => {
        tops.push(element.getBoundingClientRect().top + window.scrollY);
        if (performance.now() - start < 2500) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, selector);
  const expectGradual = async (where: string) => {
    await page.waitForTimeout(2600);
    const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops);
    const total = Math.abs(tops.at(-1)! - tops[0]!);
    const steps = new Set(tops.map((top) => Math.round(top)));
    expect(total, where).toBeGreaterThan(15);
    expect(steps.size, where).toBeGreaterThan(5);
  };

  await record('[data-active-month]');
  await dayCell(page, '2026-12-16').tap();
  await expectGradual('chosen row');

  // From an empty day, with its buttons, to a shift.
  await page.getByRole('button', { name: 'Poner turno' }).tap();
  await record('section[aria-label=Calendario]');
  await dialog(page).getByRole('button', { name: /^Día/ }).tap();
  await expectGradual('header');
});

test('an extra cannot repeat the main shift', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  // The 23rd is a rest day, the 22nd a night.
  await openDay(page, '2026-12-22');
  await page.getByRole('button', { name: 'Agregar adicional' }).click();
  const night = dialog(page).getByRole('button', { name: /^Noche/ });
  await expect(night).toHaveAttribute('aria-disabled', 'true');
  await expect(night).toContainText('Ya es tu turno principal este día');
  // A forced touch does not wait for the panel to stop, and could land on the row next to it.
  await settled(dialog(page));
  await night.click({ force: true });
  await expect(dialog(page)).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'test-results/screens/blocked-light.png' });
  await dialog(page).getByRole('button', { name: /^Día/ }).click();
  await expect(dialog(page)).toHaveCount(0);

  // Changing the main shift afterwards asks first, and both answers are respected.
  await openDay(page, '2026-12-22');
  await page.getByRole('button', { name: 'Cambiar turno' }).click();
  await dialog(page).getByRole('button', { name: /^Día/ }).click();
  const question = page.getByRole('dialog', { name: 'Día quedaría repetido' });
  await expect(question).toContainText('martes 22 de diciembre');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/screens/question-light.png' });
  await question.getByRole('button', { name: 'No cambiar nada' }).click();
  await expect(question).toHaveCount(0);
  await expect(dialog(page).getByRole('alert')).toHaveText('');
  await expect(dayCell(page, '2026-12-22')).toContainText('+Día');
  await expect(dayCell(page, '2026-12-22')).toContainText('Noche');
  await dialog(page).getByRole('button', { name: /^Día/ }).click();
  await question.getByRole('button', { name: 'Guardar y quitar el adicional' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(dayCell(page, '2026-12-22')).not.toContainText('+Día');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(dayCell(page, '2026-12-22')).toContainText('+Día');

  // The same from a whole period: the vacation was hiding a day shift.
  await addVacation(page, '2026-12-25', '2026-12-26');
  await addExtra(page, '2026-12-25', 'Día');
  await openDay(page, '2026-12-25');
  await page.getByRole('button', { name: /Editar estas vacaciones/ }).click();
  await page.getByRole('button', { name: 'Eliminar vacaciones' }).click();
  await question.getByRole('button', { name: 'No cambiar nada' }).click();
  await expect(question).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Editar vacaciones' })).toBeVisible();
});

test('older repeated extras are kept, shown and can be fixed', async ({ page }) => {
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  await addExtra(page, '2026-12-22', 'Día');
  // As an earlier version could have stored it.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('turnario');
        open.onerror = () => reject(new Error('open'));
        open.onsuccess = () => {
          const transaction = open.result.transaction('extraShifts', 'readwrite');
          transaction.objectStore('extraShifts').put({ id: 'old', date: '2026-12-22', typeId: 'default-night', order: 5 });
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await expect(dayCell(page, '2026-12-22')).toContainText('+2');
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Martes 22 de diciembre de 2026/ }).click();
  await expect(dialog(page)).toContainText('Repite el turno principal');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/screens/repeated-light.png' });
  await page.getByRole('button', { name: 'Eliminar adicional Noche' }).click();
  await expect(dayCell(page, '2026-12-22')).toContainText('+Día');
  await section(page, 'Ajustes');
  await expect(page.getByRole('heading', { name: 'Adicionales por revisar' })).toHaveCount(0);
});

test('segmented controls are concentric and the bar has no shadow behind it', async ({ page }) => {
  await openApp(page);
  await section(page, 'Ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
  const corners = await page.locator('[data-segment-thumb]').evaluateAll((labels) =>
    labels.map((label) => {
      const box = label.parentElement!;
      const [outer, padding, inner] = [getComputedStyle(box).borderTopLeftRadius, getComputedStyle(box).paddingTop, getComputedStyle(label).borderTopLeftRadius];
      return Number.parseFloat(outer) - Number.parseFloat(padding) - Number.parseFloat(inner);
    }),
  );
  expect(corners).toEqual([0, 0, 0]);
  // The container has the color of the page and the chosen option the color of the card.
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.waitForTimeout(400);
    const colors = await page.locator('[data-segment-thumb]').evaluateAll((labels) =>
      labels.map((label) => {
        const background = (element: Element) => getComputedStyle(element).backgroundColor;
        const card = label.closest('.bg-surface, section')!.querySelector('.bg-surface') ?? label.closest('.bg-surface')!;
        return [background(label.parentElement!) === background(document.documentElement), background(label) === background(card)];
      }),
    );
    expect(colors, colorScheme).toEqual([[true, true], [true, true], [true, true]]);
  }
  const style = await page.locator('[data-bottom-bar]').evaluate((element) => {
    const { backdropFilter, boxShadow } = getComputedStyle(element);
    return { backdropFilter, boxShadow, behind: getComputedStyle(element.parentElement!).backgroundImage };
  });
  expect(style.backdropFilter).toBe('none');
  expect(style.boxShadow).toMatch(/0px 0px 0px 1px$/);
  expect(style.behind).toBe('none');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`captures, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 780 });
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    const shot = async (name: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({
        path: `test-results/screens/r4-${colorScheme}-${name}.png`,
        style: '[role=status].fixed { display: none !important }',
      });
    };
    await createRotation(page, TWO_TWO_TWO);
    await addExtra(page, '2026-12-22', 'Día');
    await page.getByRole('button', { name: 'Quitar la selección' }).click();
    await shot('none');
    await dayCell(page, '2026-12-17').click();
    await shot('selected');
    await openDay(page, '2026-12-22');
    await shot('one-extra');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await addExtra(page, '2026-12-17', 'Día');
    await addExtra(page, '2026-12-17', 'Noche');
    await openDay(page, '2026-12-17');
    await shot('two-extras');
    await page.getByRole('button', { name: /Agregar vacaciones/ }).click();
    await shot('pick-last');
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await section(page, 'Ajustes');
    await page.mouse.wheel(0, 260);
    await shot('settings-scrolled');
    await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
    await shot('types');
    await section(page, 'Calendario');
    await openDay(page, '2026-12-22');
    await page.getByRole('button', { name: 'Agregar adicional' }).click();
    await shot('blocked');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await page.setViewportSize({ width: 360, height: 600 });
    await page.mouse.wheel(0, 90);
    await shot('over-content');
  });
}

test('a rotation with an end date can still be saved from the keyboard', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Crear rotación' }).press('Enter');
  await page.getByRole('button', { name: 'Agregar Día' }).press('Enter');
  await page.getByText('En una fecha', { exact: true }).click();
  await pickDate(page, 'Último día', '2027-01-05');
  await page.getByRole('button', { name: 'Guardar rotación' }).press('Enter');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText(/5 ene 2027/)).toBeVisible();
});

test.describe('development server, where React runs effects twice', () => {
  test.use({ baseURL: 'http://localhost:4174' });

  test('back undoes one thing at a time there too', async ({ page }) => {
    await openApp(page);
    await openDay(page, '2026-12-15');
    await expect.poll(() => mark(page)).toBe('/ 0.2');
    await page.goBack();
    await expect(dialog(page)).toHaveCount(0);
    await expect(bar(page)).toBeVisible();
    await page.goBack();
    await expect(bar(page)).toBeHidden();
    await expect.poll(() => mark(page)).toBe('/ 0.0');
  });
});
