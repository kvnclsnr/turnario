import { expect, test, type Page } from '@playwright/test';

import { createRotation, openApp, rgb, section, TWO_TWO_TWO } from './helpers';

const link = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name });
const NAMES = ['Calendario', 'Rotaciones', 'Vacaciones', 'Ajustes'];

/** Left and right edges of the blue window, in quarters of the bar, and the current section. */
const state = (page: Page) =>
  page.evaluate(() => {
    const links = [...document.querySelectorAll('nav a')];
    const [, right = 0, , left = 0] = (/inset\(([^)]*?) round/.exec(getComputedStyle(document.querySelector('[data-nav-window]')!).clipPath)?.[1] ?? '')
      .split(' ').map(Number.parseFloat);
    return { current: links.findIndex((item) => item.getAttribute('aria-current') === 'page'), left: left / 25, right: right / 25 };
  });

async function expectSettled(page: Page, name: string): Promise<void> {
  const index = NAMES.indexOf(name);
  await expect.poll(() => state(page)).toEqual({ current: index, left: index, right: 3 - index });
}

test('changing section: both rows match, the blue slides and it can be interrupted', async ({ page }) => {
  await openApp(page);
  await page.waitForTimeout(500);
  // The filled icon and its name are exactly over the outlined ones.
  const apart = await page.evaluate(() => {
    const boxes = (selector: string) => [...document.querySelectorAll(selector)].map((item) => item.getBoundingClientRect());
    const [plain, filled] = [boxes('nav a > *'), boxes('[data-nav-window] > span > *')];
    return plain.map((box, index) => Math.max(...(['x', 'y', 'width', 'height'] as const).map((side) => Math.abs(box[side] - filled[index]![side]))));
  });
  expect(apart).toHaveLength(8);
  expect(Math.max(...apart)).toBeLessThan(0.05);

  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.2 });
  await page.evaluate(() => {
    const frames: string[] = [];
    Object.assign(window, { frames });
    const step = () => {
      frames.push(getComputedStyle(document.querySelector('[data-nav-window]')!).clipPath);
      requestAnimationFrame(step);
    };
    step();
  });
  // Each touch arrives while the previous change is still under way.
  for (const [index, name] of ['Ajustes', 'Rotaciones', 'Vacaciones', 'Calendario', 'Ajustes'].entries()) {
    await link(page, name).tap();
    await expect(link(page, name)).toHaveAttribute('aria-current', 'page');
    await page.waitForTimeout(120);
    await page.locator('[data-bottom-bar]').screenshot({ path: `test-results/screens/r9-moving-${index}.png` });
  }
  await page.waitForTimeout(2000);
  await expectSettled(page, 'Ajustes');
  const frames = await page.evaluate(() => (window as unknown as { frames: string[] }).frames);
  const edges = frames.map((clip) => (/inset\(([^)]*?) round/.exec(clip)?.[1] ?? '').split(' ').map(Number.parseFloat));
  expect(new Set(edges.map(([, , , left]) => Math.round(left!))).size).toBeGreaterThan(8);
  // Always one section wide, so there are never two marked at the same time.
  for (const [, right, , left] of edges) expect(right! + left!).toBeCloseTo(75, 0);
});

test('without motion the change is immediate, and the keyboard and back work too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await link(page, 'Vacaciones').focus();
  await page.keyboard.press('Enter');
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 20)))));
  expect(await state(page)).toEqual({ current: 2, left: 2, right: 1 });
  await page.goBack();
  await expectSettled(page, 'Calendario');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the bar is solid and never hides the end of a section, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await page.waitForTimeout(600);
    await page.setViewportSize({ width: 360, height: 600 });
    await page.evaluate(() => window.scrollTo(0, 150));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `test-results/screens/r9-${colorScheme}-empty.png` });
    await createRotation(page, TWO_TWO_TWO);
    for (const name of NAMES) {
      await section(page, name);
      await expectSettled(page, name);
      const { color, filter, opacity } = await page.locator('[data-bottom-bar]').evaluate((element) => {
        const style = getComputedStyle(element);
        return { color: style.backgroundColor, filter: style.backdropFilter, opacity: style.opacity };
      });
      expect([rgb(color), filter, opacity]).toEqual([colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(32, 35, 46)', 'none', '1']);
      await page.evaluate(() => window.scrollTo(0, 120));
      await page.waitForTimeout(200);
      await page.screenshot({ path: `test-results/screens/r9-${colorScheme}-${NAMES.indexOf(name)}.png` });
      await page.evaluate(() => window.scrollTo(0, 99999));
      const gap = await page.evaluate(() => {
        const bar = document.querySelector('[data-bottom-bar]')!.getBoundingClientRect();
        const ends = [...document.querySelectorAll('main button, main p, main a, main li')]
          .filter((item) => !item.closest('[inert]') && item.getClientRects().length > 0)
          .map((item) => item.getBoundingClientRect().bottom);
        return bar.top - Math.max(...ends);
      });
      expect(gap, name).toBeGreaterThanOrEqual(0);
    }
  });
}
