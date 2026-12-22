import { expect, test, type Page } from '@playwright/test';

import { openApp, section } from './helpers';

/** The positions of something on each frame, read in the page. */
async function follow(page: Page, read: string, act: () => Promise<void>, time = 700): Promise<number[]> {
  await page.evaluate(
    ([source, limit]) => {
      const seen: number[] = [];
      Object.assign(window, { seen });
      const value = new Function(`return ${source}`) as () => number;
      const from = performance.now();
      const step = () => {
        seen.push(value());
        if (performance.now() - from < Number(limit)) requestAnimationFrame(step);
      };
      step();
    },
    [read, time] as const,
  );
  await act();
  await page.waitForTimeout(time + 100);
  return page.evaluate(() => (window as unknown as { seen: number[] }).seen);
}

const biggest = (values: number[]) => Math.max(...values.slice(1).map((value, index) => Math.abs(value - values[index]!)));

test('passing two months quickly never makes the one in between jump', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openApp(page);
  const next = page.getByRole('button', { name: 'Mes siguiente' });
  const seen = await follow(page, `document.querySelector('[data-date="2027-01-15"]')?.getBoundingClientRect().x ?? NaN`, async () => {
    await page.evaluate(async () => {
      const button = document.querySelector<HTMLElement>('[aria-label="Mes siguiente"]')!;
      button.click();
      await new Promise((resolve) => { setTimeout(resolve, 90); });
      button.click();
    });
  });
  const places = seen.filter((value) => !Number.isNaN(value));
  // It only goes one way, from the right to the left.
  expect(places.length).toBeGreaterThan(8);
  expect(biggest(places)).toBeLessThan(140);
  await expect(page.getByRole('button', { name: 'Febrero 2027' })).toBeVisible();
  await next.click();
  await expect(page.locator('[data-active-month] [data-date="2027-03-15"]')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-active-month]')).toHaveCount(1);
});

test('the calendars of the date fields and the years slide to their side', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Crear rotación' }).click();
  await page.getByRole('button', { name: /^Empieza el/ }).click();
  const panel = page.getByRole('dialog', { name: 'Empieza el', exact: true });
  await expect(panel).toBeVisible();
  await page.waitForTimeout(500);
  const track = `new DOMMatrixReadOnly(getComputedStyle([...document.querySelectorAll('.slides')].at(-1).querySelector('[data-slide-id]').parentElement).transform).m41`;
  const move = async (name: string) => {
    const seen = await follow(page, track, () => panel.getByRole('button', { name }).click());
    expect(seen.at(-1)).toBe(0);
    return Math.sign(seen.find((x) => Math.abs(x) > 1) ?? 0);
  };
  expect(await move('Mes siguiente')).toBe(1);
  expect(await move('Mes anterior')).toBe(-1);
  expect(await move('Año siguiente')).toBe(1);
  for (let count = 0; count < 5; count += 1) await panel.getByRole('button', { name: 'Mes anterior' }).click();
  await expect(panel.getByText('Julio')).toBeVisible();
  await expect(panel.getByRole('grid')).toHaveCount(1);
  // The keyboard goes with it.
  await panel.getByRole('button', { name: /^Jueves 1 de julio de 2027/ }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(panel.getByRole('button', { name: /^Miércoles 30 de junio de 2027/ })).toBeFocused();
});

test('what appears is uncovered by its own space, and is still there while it closes', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: 'Crear rotación' }).click();
  await page.waitForTimeout(500);
  const title = `(() => { const e = [...document.querySelectorAll('dialog h2, dialog h3, dialog p, dialog legend')].find((x) => x.textContent === 'Así quedará'); if (!e) return -1; let o = 1; for (let n = e; n && n.tagName !== 'DIALOG'; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return getComputedStyle(e).visibility === 'visible' ? o : -2; })()`;
  const opening = await follow(page, title, () => page.getByRole('button', { name: 'Agregar Día' }).click());
  expect(new Set(opening.filter((value) => value !== -1))).toEqual(new Set([1]));
  const closing = await follow(page, title, () => page.getByRole('button', { name: 'Quitar Día' }).click());
  // At least most of the time that the space takes to close.
  expect(closing.filter((value) => value === 1).length).toBeGreaterThan(12);
  expect(closing.some((value) => value > 0 && value < 1)).toBe(false);
  expect(closing.at(-1)).toBe(-1);
  // Changing of mind halfway leaves everything in its place.
  await page.getByRole('button', { name: 'Agregar Día' }).click();
  await page.getByRole('button', { name: 'Quitar Día' }).click();
  await page.getByRole('button', { name: 'Agregar Noche' }).click();
  await expect(page.getByText('Así quedará')).toBeVisible();
  await expect(page.locator('[data-leaving]')).toHaveCount(0);
});

test('the mark of what is chosen sets off without a jump and the theme moves as one', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openApp(page);
  await section(page, 'Ajustes');
  await page.waitForTimeout(400);
  const read = `document.querySelector('[data-segment-thumb]').getBoundingClientRect().x`;
  const seen = await follow(page, read, () => page.getByText('18:00').click());
  expect(new Set(seen).size).toBe(1);
  const thumbs = `[...document.querySelectorAll('[data-segment-thumb]')].at(-1).getBoundingClientRect().x`;
  const moved = await follow(page, thumbs, () => page.getByText('6:00\u00A0p.\u00A0m.').click());
  const total = Math.abs(moved.at(-1)! - moved[0]!);
  expect(total).toBeGreaterThan(50);
  const steps = moved.slice(1).map((value, index) => Math.abs(value - moved[index]!)).filter((value) => value > 0.05);
  // It was more than a quarter of the way on the first frame.
  expect(steps[0]! / total).toBeLessThan(0.22);
});
