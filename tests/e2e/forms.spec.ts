import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { openApp, pickTime, section } from './helpers';

const sheet = (page: Page) => page.getByRole('dialog');
const button = (page: Page, name: string) => sheet(page).getByRole('button', { name, exact: true });
const rest = (page: Page) => page.waitForTimeout(600);

async function newRotation(page: Page, ...types: string[]): Promise<void> {
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: /^(Crear rotación|Nueva)$/ }).click();
  await rest(page);
  for (const type of types) {
    await button(page, `Agregar ${type}`).click();
    await rest(page);
  }
}

async function newType(page: Page): Promise<void> {
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await page.getByRole('button', { name: 'Agregar otro turno' }).click();
  await rest(page);
}

/** Records on each frame where some things are, as the person sees them. */
async function watch(page: Page, selectors: string[]): Promise<() => Promise<number[][]>> {
  await page.evaluate((parts) => {
    const frames: number[][] = [];
    const elements = parts.map((part) => [...document.querySelectorAll('dialog *')].find((element) => element.matches(part))!);
    const step = () => {
      frames.push([...elements.map((element) => element.getBoundingClientRect().y), performance.now()]);
      if (!('stopWatching' in window)) requestAnimationFrame(step);
    };
    step();
    Object.assign(window, { frames });
  }, selectors);
  return async () => {
    await page.waitForTimeout(800);
    return page.evaluate(() => {
      Object.assign(window, { stopWatching: true });
      return (window as unknown as { frames: number[][] }).frames;
    });
  };
}

const END = 'fieldset:has([value=never])';
const COLORS = 'fieldset:has([data-color-ring])';
const SAVE = 'footer button';

const CASES: [name: string, prepare: (page: Page) => Promise<void>, act: (page: Page) => Promise<void>, below: string][] = [
  ['the first shift', (page) => newRotation(page), (page) => button(page, 'Agregar Día').click(), END],
  ['the second shift', (page) => newRotation(page, 'Día'), (page) => button(page, 'Agregar Noche').click(), END],
  ['going back to one shift', (page) => newRotation(page, 'Día', 'Noche'), (page) => button(page, 'Quitar Noche').click(), END],
  ['removing the last shift', (page) => newRotation(page, 'Día'), (page) => button(page, 'Quitar Día').click(), END],
  ['an error', (page) => newRotation(page), (page) => button(page, 'Guardar rotación').click(), END],
  ['adding hours', newType, (page) => button(page, 'Agregar horario').click(), COLORS],
  ['a long name', newType, (page) => page.getByLabel('Nombre', { exact: true }).fill('Un nombre bastante largo'), COLORS],
];

for (const [name, prepare, act, below] of CASES) {
  test(`${name} moves what is below little by little, and never the save button`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await openApp(page);
    await prepare(page);
    const finish = await watch(page, [below, SAVE]);
    await act(page);
    const frames = await finish();
    // A busy computer skips frames. What counts is how much it moves in the time of one.
    const steps = (part: number) =>
      frames.slice(1).map((frame, index) => {
        const skipped = Math.max(1, (frame[2]! - frames[index]![2]!) / 16.7);
        return Math.abs(frame[part]! - frames[index]![part]!) / skipped;
      });
    const moved = steps(0).filter((step) => step > 0.5);
    expect(moved.length).toBeGreaterThan(5);
    expect(Math.max(...moved)).toBeLessThan(65);
    expect(Math.max(...steps(1))).toBeLessThan(1.5);
  });
}

/** Follows the slides on each frame: where the piece is, and whether anything in it fades. */
async function followSlides(page: Page, inside: string): Promise<() => Promise<{ at: number[]; faded: boolean }>> {
  await page.evaluate((selector) => {
    const track = document.querySelector(selector)!.closest('[data-slide-id]')!.parentElement!;
    const vertical = selector.includes('hours');
    const seen = { at: [] as number[], faded: false };
    Object.assign(window, { seen });
    const from = performance.now();
    const step = () => {
      const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(track).transform);
      seen.at.push(vertical ? m42 : m41);
      for (const slide of track.children) if (getComputedStyle(slide).opacity !== '1') seen.faded = true;
      if (performance.now() - from < 700) requestAnimationFrame(step);
    };
    step();
  }, inside);
  return async () => {
    await page.waitForTimeout(800);
    return page.evaluate(() => (window as unknown as { seen: { at: number[]; faded: boolean } }).seen);
  };
}

test('the icon groups slide to the side of the chosen one, and their height follows', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await openApp(page);
  await newType(page);
  const group = (name: string) => page.getByRole('group', { name: 'Grupo de iconos' }).getByText(name);
  const height = () => page.locator('.slides:has([aria-label="Fábrica"], [aria-label="Sol"], [aria-label="Cama"])').evaluate((box) => box.clientHeight);
  await group('Trabajo').scrollIntoViewIfNeeded();
  const low = await height();
  const go = async (name: string) => {
    const finish = await followSlides(page, 'dialog .slides input[type=radio]');
    await group(name).click();
    const { at, faded } = await finish();
    expect(faded).toBe(false);
    expect(at.at(-1)).toBe(0);
    const moving = at.filter((x) => Math.abs(x) > 1);
    expect(moving.length).toBeGreaterThan(5);
    return Math.sign(moving[0]!);
  };
  // To the right in the list, the new one comes from the right.
  expect(await go('Trabajo')).toBe(1);
  expect(await height()).toBeGreaterThan(low + 50);
  expect(await go('Horario')).toBe(-1);
  expect(await height()).toBe(low);
  expect(await go('Descanso')).toBe(1);

  for (const name of ['Horario', 'Trabajo', 'Descanso', 'Horario', 'Descanso']) {
    await group(name).click();
    await page.waitForTimeout(60);
  }
  await expect(page.locator('dialog [aria-label="Fábrica"]')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Cama' })).toBeVisible();
  // The icon that was chosen is still the one of the shift.
  await expect(sheet(page).getByText('Reloj')).toBeVisible();
  await group('Horario').click();
  await expect(page.getByRole('radio', { name: 'Reloj' })).toBeChecked();
});

test('a change of mind turns the slides around from where they are', async ({ page }) => {
  await openApp(page);
  await newType(page);
  const result = await page.evaluate(async () => {
    const click = (text: string) => [...document.querySelectorAll<HTMLElement>('dialog button')].find((item) => item.textContent === text)!.click();
    const frame = () => new Promise(requestAnimationFrame);
    const place = () => document.querySelector("[data-hours='true']")!.getBoundingClientRect().y - document.querySelector('.slides')!.getBoundingClientRect().y;
    click('Agregar horario');
    const from = performance.now();
    while (performance.now() - from < 130) await frame();
    const before = place();
    click('Quitar horario');
    await new Promise((resolve) => { queueMicrotask(() => resolve(null)); });
    const after = place();
    return { before, after };
  });
  expect(result.before).toBeGreaterThan(9);
  expect(Math.abs(result.after - result.before)).toBeLessThan(25);
  await expect(page.locator("dialog [data-hours='true']")).toHaveCount(0);
  await expect(button(page, 'Agregar horario')).toBeVisible();
});

test('the hours move up and down without fading, and leave with the time they had', async ({ page }) => {
  await openApp(page);
  await newType(page);
  let finish = await followSlides(page, "[data-hours='false']");
  await button(page, 'Agregar horario').click();
  let seen = await finish();
  expect(seen.faded).toBe(false);
  expect(seen.at.filter((y) => y > 1).length).toBeGreaterThan(5);
  await pickTime(page, 'Empieza', '09:00');
  finish = await followSlides(page, "[data-hours='true']");
  await page.evaluate(() => {
    const texts = new Set<string>();
    Object.assign(window, { texts });
    const step = () => {
      const fields = document.querySelector("[data-hours='true']");
      if (fields) texts.add(fields.querySelector('button')!.textContent);
      requestAnimationFrame(step);
    };
    step();
  });
  await button(page, 'Quitar horario').click();
  seen = await finish();
  expect(seen.faded).toBe(false);
  expect(seen.at.filter((y) => y < -1).length).toBeGreaterThan(5);
  expect(await page.evaluate(() => (window as unknown as { texts: Set<string> }).texts.size)).toBe(1);
});

test('the border travels to the chosen color, and quick changes end in the last one', async ({ page }) => {
  await openApp(page);
  await newType(page);
  const color = (name: string) => sheet(page).getByRole('radio', { name, exact: true });
  await color('Piedra').scrollIntoViewIfNeeded();
  const distance = () =>
    page.evaluate(() => {
      const ring = document.querySelector('[data-color-ring]')!;
      const chosen = ring.parentElement!.querySelector('label:has(:checked)')!;
      const [a, b] = [ring.getBoundingClientRect(), chosen.getBoundingClientRect()];
      return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
    });
  const marks = () =>
    page.locator('dialog label:has([data-on])').evaluateAll((labels) =>
      labels.map((label) => [...label.querySelectorAll('.swatch-mark')].map((mark) => Number(getComputedStyle(mark).opacity)).join('')),
    );
  await expect.poll(distance).toBeLessThan(1);
  await color('Ámbar').click();
  await rest(page);
  const start = await page.locator('[data-color-ring]').boundingBox();
  await page.evaluate(() => {
    const places: string[] = [];
    Object.assign(window, { places });
    const step = () => {
      const { x, y } = document.querySelector('[data-color-ring]')!.getBoundingClientRect();
      places.push(`${Math.round(x)} ${Math.round(y)}`);
      if (places.length < 40) requestAnimationFrame(step);
    };
    step();
  });
  // From the first corner to the last one.
  await color('Piedra').click();
  await expect(color('Piedra')).toBeChecked();
  await page.waitForTimeout(700);
  const places = await page.evaluate(() => (window as unknown as { places: string[] }).places);
  expect(new Set(places).size).toBeGreaterThan(5);
  expect((await page.locator('[data-color-ring]').boundingBox())!.x).toBeGreaterThan(start!.x + 200);

  for (const name of ['Ámbar', 'Azul', 'Coral', 'Piedra', 'Rojo', 'Índigo']) await color(name).click();
  await expect(color('Índigo')).toBeChecked();
  await expect.poll(distance).toBeLessThan(1);
  await expect.poll(async () => (await marks()).filter((mark) => mark === '01').length).toBe(1);
  await expect.poll(async () => (await marks()).filter((mark) => mark === '10').length).toBe(14);
});

test('adding and removing hours keeps the rest of the form and the focus', async ({ page }) => {
  await openApp(page);
  await newType(page);
  await page.getByLabel('Nombre', { exact: true }).fill('Tarde');
  await button(page, 'Agregar horario').focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page).getByRole('button', { name: /^Empieza/ })).toBeFocused();
  await rest(page);
  await button(page, 'Quitar horario').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Agregar horario')).toBeFocused();
  await expect(sheet(page).getByRole('button', { name: /^Empieza/ })).toHaveCount(0);
  // Changing of mind before it ends.
  for (let turn = 0; turn < 3; turn += 1) {
    await button(page, 'Agregar horario').click();
    await button(page, 'Quitar horario').click();
  }
  await expect(sheet(page).getByRole('button', { name: /horario$/ })).toHaveCount(1);
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Tarde');
  await sheet(page).getByText('Descanso', { exact: true }).first().click();
  await button(page, 'Guardar turno').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: 'Tarde' })).toContainText('Descanso');
});

test('the focus stays close when a shift of the rotation is removed', async ({ page }) => {
  await openApp(page);
  await newRotation(page, 'Día', 'Noche');
  await button(page, 'Quitar Día').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Quitar Noche')).toBeFocused();
  await expect(sheet(page).getByText('Mismos días para todos')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Agregar Día')).toBeFocused();
  await expect(sheet(page).getByText('Así quedará')).toHaveCount(0);
  // Nothing is left half open, and it can start again at once.
  await button(page, 'Agregar Libre').click();
  await button(page, 'Agregar Noche').click();
  await button(page, 'Quitar Libre').click();
  await button(page, 'Agregar Día').click();
  await rest(page);
  await expect(sheet(page).getByText('Así quedará')).toBeVisible();
  await expect(sheet(page).getByText('Mismos días para todos')).toBeVisible();
  await button(page, '3 días para todos').click();
  await button(page, 'Subir Día').click();
  await rest(page);
  expect(await sheet(page).locator('[data-moving]').count()).toBe(0);
  await button(page, 'Guardar rotación').click();
  await expect(page.getByRole('list', { name: 'Orden de los turnos' }).getByRole('listitem')).toHaveText([/Día3 días/, /Noche3 días/]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`small screen, large text and no motion: everything appears complete at once, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme });
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '24px')));
    await openApp(page);
    await newType(page);
    await button(page, 'Agregar horario').click();
    await page.waitForTimeout(80);
    expect(await sheet(page).locator('[data-moving]').count()).toBe(0);
    await expect(button(page, 'Quitar horario')).toBeVisible();
    const cut = () =>
      page.locator('dialog .auto-height').evaluateAll((boxes) =>
        boxes.filter((box) => Math.abs(box.getBoundingClientRect().height - box.firstElementChild!.getBoundingClientRect().height) > 1).length,
      );
    await expect.poll(cut).toBe(0);
    expect(await page.locator('dialog .overflow-y-auto').evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
    // openApp freezes the clock that fades use, so the check waits for them.
    await page.waitForFunction(() => document.getAnimations().every((item) => item.playState !== 'running'));
    const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
    expect(violations.map(({ id, nodes }) => `${id} ${nodes[0]?.html}`)).toEqual([]);
    await page.screenshot({ path: `test-results/screens/r17-type-${colorScheme}.png` });
  });
}
