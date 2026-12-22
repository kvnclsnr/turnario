import { expect, test, type Page } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, openApp, TWO_TWO_TWO } from './helpers';

/** The same phone with the bars of the browser, and installed. */
const BROWSER = { width: 412, height: 750 };
const INSTALLED = { width: 412, height: 890 };

const settle = async (page: Page) => {
  await page.waitForTimeout(450);
};

/** Every day on screen, measured from the top of its card. */
const measure = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-active-month] [role=row]')].map((row) =>
      [...row.querySelectorAll('.day-tile')].map((tile) => {
        const card = tile.getBoundingClientRect();
        const part = (selector: string) => tile.querySelector(selector)?.getBoundingClientRect();
        const number = part('[data-day-number]')!;
        const name = part('[data-slot=primary]')!;
        const extra = part('[data-slot=extras]');
        const dot = part('[data-mark]');
        return {
          height: card.height,
          number: number.top + number.height / 2 - card.top,
          gap: name.top - number.bottom,
          disc: tile.hasAttribute('aria-current') ? { width: number.width, height: number.height, top: number.top - card.top, side: number.left + number.width / 2 - card.left - card.width / 2 } : null,
          name: name.top - card.top,
          below: (extra?.top ?? card.bottom) - name.bottom,
          bottom: card.bottom - name.bottom,
          extra: extra ? extra.height : null,
          dot: dot ? dot.top - card.top : null,
        };
      }),
    ),
  );

const header = async (page: Page) => (await page.locator('[data-top-surface]').boundingBox())!.height;
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);

async function fill(page: Page) {
  await openApp(page);
  // Starts late, so the first days of the month are empty.
  await createRotation(page, { ...TWO_TWO_TWO, startDate: '2026-12-05' });
  await addExtra(page, '2026-12-11', 'Noche');
  await addExtra(page, '2026-12-16', 'Día');
  await addExtra(page, '2026-12-16', 'Noche');
  await addVacation(page, '2026-12-26', '2026-12-30');
}

async function expectAligned(page: Page, where: string) {
  const rows = await measure(page);
  const rem = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(rows, where).toHaveLength(6);
  expect(spread(rows.flat().map((day) => day.height)), where).toBeLessThan(1);
  for (const key of ['number', 'name'] as const) expect(spread(rows.flat().map((day) => day[key])), `${where} ${key}`).toBeLessThan(0.6);
  // Nothing touches the extra, and what is above and below stays in proportion.
  for (const day of rows.flat()) {
    expect(day.below, where).toBeGreaterThanOrEqual(-0.1);
    expect(day.gap, where).toBeLessThan(0.26 * rem);
    if (day.height > 70) expect(day.bottom - day.number, where).toBeLessThan(2.05 * rem);
  }
  for (const { disc } of rows.flat()) {
    if (!disc) continue;
    expect(disc.width, where).toBeCloseTo(disc.height, 1);
    expect(Math.abs(disc.side), where).toBeLessThan(0.6);
    expect(disc.top, where).toBeGreaterThan(1);
  }
  expect(new Set(rows.flat().flatMap((day) => (day.dot === null ? [] : [Math.round(day.dot)]))).size, where).toBe(1);
  return rows[0]![0]!;
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`days share out their height, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(BROWSER);
    await fill(page);
    const shot = async (name: string) => {
      await settle(page);
      await page.screenshot({
        path: `test-results/screens/r11-${colorScheme}-${name}.png`,
        style: '[role=status].fixed { display: none !important }',
      });
    };
    await shot('browser');
    const short = await expectAligned(page, 'browser');
    const shortHeader = await header(page);

    await page.setViewportSize(INSTALLED);
    await shot('installed');
    const tall = await expectAligned(page, 'installed');
    expect(tall.height).toBeGreaterThan(short.height + 5);
    expect(tall.number).toBeGreaterThan(short.number + 3);
    const tallHeader = await header(page);
    expect(tallHeader).toBeGreaterThan(shortHeader + 5);
    expect(tallHeader - shortHeader).toBeLessThanOrEqual(36);

    await dayCell(page, '2026-12-22').tap();
    await shot('installed-selected');
    await expectAligned(page, 'selected');
    await page.setViewportSize(BROWSER);
    await shot('browser-selected');
    await expectAligned(page, 'browser selected');
    await page.setViewportSize(INSTALLED);
    await page.getByRole('button', { name: 'Quitar la selección' }).tap();
    for (let month = 0; month < 3; month += 1) {
      await page.getByRole('button', { name: 'Mes siguiente' }).click();
      await settle(page);
      const rows = await measure(page);
      expect(Math.abs(rows[0]![0]!.number - tall.number)).toBeLessThan(0.6);
    }
  });
}

test('the extra room of the header is progressive, limited and never takes from small days', async ({ page }) => {
  await fill(page);
  const sizes: number[] = [];
  for (const height of [560, 640, 720, 800, 880, 960, 1100, 1300]) {
    await page.setViewportSize({ width: 412, height });
    await settle(page);
    sizes.push(await header(page));
    await expectAligned(page, String(height));
  }
  test.info().annotations.push({ type: 'header', description: sizes.map(Math.round).join(' ') });
  sizes.slice(1).forEach((size, index) => expect(size).toBeGreaterThanOrEqual(sizes[index]! - 0.1));
  expect(sizes[0]).toBeCloseTo(sizes[1]!, 0);
  expect(sizes.at(-1)! - sizes[0]!).toBeCloseTo(36, 0);

  // With several extras today it grows with its content.
  await page.setViewportSize(INSTALLED);
  await settle(page);
  const before = await header(page);
  await addExtra(page, '2026-12-22', 'Día');
  await addExtra(page, '2026-12-22', 'Noche');
  await page.getByRole('button', { name: 'Quitar la selección' }).tap();
  await settle(page);
  expect(await header(page)).toBeGreaterThan(before);
  await expectAligned(page, 'extras today');
  await page.screenshot({ path: 'test-results/screens/r11-extras-today.png' });
  await dayCell(page, '2026-12-22').tap();
  await settle(page);
  await expectAligned(page, 'extras today, chosen');
  await page.screenshot({ path: 'test-results/screens/r11-extras-today-selected.png' });
  await page.setViewportSize({ width: 360, height: 600 });
  await settle(page);
  await expectAligned(page, 'smallest days');
  await dayCell(page, '2026-12-22').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/screens/r11-smallest.png' });
});

for (const [width, size] of [[320, '16px'], [360, '20px'], [412, '24px'], [360, '32px']] as const) {
  test(`text at ${size} on ${width}: aligned, and it scrolls clear of the bar`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await fill(page);
    await page.evaluate((value) => {
      document.documentElement.style.fontSize = value;
    }, size);
    await settle(page);
    await expectAligned(page, size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/screens/r11-text-${size}.png` });
    await page.evaluate(() => window.scrollTo(0, 99999));
    const last = (await page.locator('[data-active-month] .day-tile').last().boundingBox())!;
    const bar = (await page.locator('[data-bottom-bar]').boundingBox())!;
    expect(last.y + last.height).toBeLessThan(bar.y);
    await page.screenshot({ path: `test-results/screens/r11-text-${size}-end.png` });
  });
}

test('the change of height is gradual, survives quick changes and is immediate without motion', async ({ page }) => {
  await page.setViewportSize(BROWSER);
  await fill(page);
  await settle(page);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  await page.evaluate(() => {
    const frames: { cell: number; number: number; row: number }[] = [];
    Object.assign(window, { frames });
    const step = () => {
      const tiles = [...document.querySelectorAll('[data-active-month] [role=row]:nth-child(3) .day-tile')];
      const tops = tiles.map((tile) => tile.querySelector('[data-day-number]')!.getBoundingClientRect().top);
      const card = tiles[0]!.getBoundingClientRect();
      frames.push({ cell: card.height, number: tops[0]! - card.top, row: Math.max(...tops) - Math.min(...tops) });
      requestAnimationFrame(step);
    };
    step();
  });
  const frames = () => page.evaluate(() => (window as unknown as { frames: { cell: number; number: number; row: number }[] }).frames.splice(0));
  const distinct = (values: number[]) => new Set(values.map((value) => value.toFixed(1))).size;

  await page.setViewportSize(INSTALLED);
  await page.waitForTimeout(1600);
  const grown = await frames();
  expect(distinct(grown.map((frame) => frame.cell))).toBeGreaterThan(6);
  expect(distinct(grown.map((frame) => frame.number))).toBeGreaterThan(6);

  // Choosing, changing and leaving before each movement ends.
  await dayCell(page, '2026-12-16').tap();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Quitar la selección' }).click();
  await page.waitForTimeout(200);
  await dayCell(page, '2026-12-09').tap();
  await page.waitForTimeout(1600);
  const quick = await frames();
  expect(distinct(quick.map((frame) => frame.cell))).toBeGreaterThan(6);
  // The week stays aligned on every frame, and no frame jumps.
  expect(Math.max(...quick.map((frame) => frame.row))).toBeLessThan(1.5);
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(BROWSER);
  await page.waitForTimeout(100);
  const now = (await measure(page))[0]![0]!.height;
  await settle(page);
  expect((await measure(page))[0]![0]!.height).toBeCloseTo(now, 0);
});
