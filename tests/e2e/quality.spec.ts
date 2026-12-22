import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, openApp, openDay, section, TWO_TWO_TWO } from './helpers';

async function expectAccessible(page: Page, where: string) {
  await page.waitForTimeout(400);
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const summary = violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(' ')).join(' | ')}`);
  expect(summary, where).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`accessibility, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page, { skipWelcome: false });
    await expectAccessible(page, 'welcome');
    await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
    await createRotation(page, TWO_TWO_TWO);
    await addExtra(page, '2026-12-22', 'Día');
    await addVacation(page, '2026-12-26', '2026-12-30');
    await expectAccessible(page, 'calendar');
    await openDay(page, '2026-12-22');
    await expectAccessible(page, 'day');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    for (const name of ['Rotaciones', 'Vacaciones', 'Ajustes']) {
      await section(page, name);
      await expectAccessible(page, name);
    }
    await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
    await page.getByRole('button', { name: 'Agregar otro turno' }).click();
    await expectAccessible(page, 'type form');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await section(page, 'Rotaciones');
    // The section before is still there for one frame.
    await expect(page.getByRole('heading', { level: 1, name: 'Rotaciones' })).toBeVisible();
    await page.getByRole('button', { name: 'Editar' }).click();
    await expectAccessible(page, 'rotation form');
  });
}

interface CellBox { row: number; column: number; top: number; height: number; width: number; labels: { left: number; right: number; top: number }[] }

const measure = (page: Page) =>
  page.locator('[data-active-month]').evaluate((grid): CellBox[] =>
    [...grid.querySelectorAll('[role=row]')].flatMap((row, rowIndex) =>
      [...row.querySelectorAll('[role=gridcell]')].map((cell, column) => {
        const box = cell.firstElementChild!.getBoundingClientRect();
        const labels = [...cell.querySelectorAll('[data-shift] > [data-slot=primary]')].map((label) => {
          const { left, right, top } = label.getBoundingClientRect();
          return { left, right, top };
        });
        return { row: rowIndex, column, top: box.top, height: box.height, width: box.width, labels };
      }),
    ),
  );

for (const viewport of [{ width: 320, height: 568 }, { width: 360, height: 740 }, { width: 412, height: 915 }, { width: 1280, height: 860 }]) {
  test(`calendar geometry at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openApp(page);
    const empty = await measure(page);
    await createRotation(page, TWO_TWO_TWO);
    await addExtra(page, '2026-12-11', 'Día');
    await addExtra(page, '2026-12-11', 'Noche');
    await addVacation(page, '2026-12-26', '2026-12-30');
    const full = await measure(page);

    for (const cells of [empty, full]) {
      expect(cells).toHaveLength(42);
      const heights = cells.map((cell) => cell.height);
      const widths = cells.map((cell) => cell.width);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    }
    for (let row = 0; row < 6; row += 1) {
      const labels = full.filter((cell) => cell.row === row).flatMap((cell) => cell.labels);
      expect(new Set(labels.map((label) => Math.round(label.top))).size).toBeLessThanOrEqual(1);
      labels.slice(1).forEach((label, index) => expect(label.left - labels[index]!.right).toBeGreaterThanOrEqual(3));
    }

    // The basic names fit, today is a perfect circle and nothing scrolls sideways.
    const cut = await page.locator('[data-active-month] :is([data-slot].truncate, [data-slot] .truncate)').evaluateAll((labels) =>
      labels.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent),
    );
    expect(cut).toEqual([]);
    const circle = (await dayCell(page, '2026-12-22').locator('[data-day-number]').boundingBox())!;
    expect(Math.abs(circle.width - circle.height)).toBeLessThan(0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    // Same height in every month, and the last week can be moved clear of the navigation.
    const height = async () => (await page.locator('[data-active-month]').boundingBox())!.height;
    const before = await height();
    for (let month = 0; month < 3; month += 1) {
      await page.getByRole('button', { name: 'Mes siguiente' }).click();
      expect(await height()).toBe(before);
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastRow = (await measure(page)).at(-1)!;
    const nav = (await page.getByRole('navigation').getByRole('list').boundingBox())!;
    expect(lastRow.top + lastRow.height).toBeLessThanOrEqual(nav.y);
  });
}

for (const [width, size] of [[320, '16px'], [360, '16px'], [360, '24px']] as const) {
  test(`every month name shows its year at ${width} with text at ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await openApp(page);
    await page.evaluate((value) => {
      document.documentElement.style.fontSize = value;
    }, size);
    const title = page.locator('[data-month-title]');
    for (let month = 0; month < 12; month += 1) {
      const cut = await title.evaluate((element) => {
        const box = element.parentElement!;
        return box.scrollWidth > box.clientWidth || element.scrollWidth > element.parentElement!.clientWidth;
      });
      expect(cut, (await title.textContent()) ?? '').toBe(false);
      await page.getByRole('button', { name: 'Mes siguiente' }).click();
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `test-results/screens/month-${width}-${size}.png` });
  });
}

test('keyboard: move through days, open one and get the focus back', async ({ page }) => {
  await openApp(page);
  await dayCell(page, '2026-12-22').focus();
  await page.keyboard.press('ArrowRight');
  await expect(dayCell(page, '2026-12-23')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Enero 2027' })).toBeVisible();
  await expect(dayCell(page, '2027-01-06')).toBeFocused();
  await page.keyboard.press('PageUp');
  await expect(dayCell(page, '2026-12-01')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dayCell(page, '2026-12-01')).toHaveAccessibleName(/Toca otra vez para ver los detalles/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(dayCell(page, '2026-12-01')).toBeFocused();
});

test('reduced motion still works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.getByRole('button', { name: 'Enero 2027' })).toBeVisible();
  await openDay(page, '2027-01-05');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('nothing overflows with text at 150%', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '24px';
    });
  });
  await openApp(page);
  await createRotation(page, TWO_TWO_TWO);
  const expectNoOverflow = async (where: string) => {
    const wide = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('dialog, dialog .overflow-y-auto, label, button')]
        .filter((element) => element.scrollWidth > element.clientWidth + 1 && !element.closest('[data-date]'))
        .map((element) => `${element.tagName}: ${element.textContent?.slice(0, 40)}`),
    );
    expect(wide, where).toEqual([]);
  };
  await expectNoOverflow('calendar');
  await addExtra(page, '2026-12-11', 'Día');
  await addExtra(page, '2026-12-11', 'Noche');
  const extras = dayCell(page, '2026-12-11').locator('[data-slot=extras]');
  expect(await extras.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await openDay(page, '2026-12-22');
  await expectNoOverflow('day');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Rotaciones');
  await expectNoOverflow('rotations');
  await page.getByRole('button', { name: 'Editar' }).click();
  await expectNoOverflow('rotation form');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Ajustes');
  await expectNoOverflow('settings');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
  await page.getByRole('button', { name: 'Editar Noche' }).click();
  await expectNoOverflow('type form');
});
