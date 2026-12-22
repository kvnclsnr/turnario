import { expect, test, type Page } from '@playwright/test';

import { openApp, rgb, section, settled } from './helpers';

const TODAY = '2026-12-22';
const YESTERDAY = '2026-12-21';

type Row = Record<string, unknown>;
const type = (id: string, name: string, color: string, icon: string, startTime: string | null, endTime: string | null, kind = 'work'): Row => ({
  id, name, shortName: null, color, icon, kind, startTime, endTime, order: 9, retired: false, replacedById: null,
});
const TYPES = [
  type('t-day', 'Mañana', 'amber', 'sun', '06:00', '14:00'),
  type('t-late', 'Tarde', 'blue', 'briefcase', '12:00', '20:00'),
  type('t-night', 'Noche', 'indigo', 'moon', '22:00', '06:00'),
  type('t-open', 'Capacitación en planta', 'plum', 'book', null, null),
  type('t-rest', 'Libre', 'green', 'home', null, null, 'rest'),
];

/** Hour of the test in Bogotá, five hours behind. */
const instant = (date: string, time: string) => new Date(`${date}T${time}:00-05:00`);

interface Setup { main?: string; extras?: string[]; yesterday?: string; vacation?: boolean; time: string }

/** Writes the shifts straight into the database of this isolated browser. */
async function start(page: Page, { main, extras = [], yesterday, vacation, time }: Setup) {
  await openApp(page);
  const rows: Record<string, Row[]> = {
    shiftTypes: TYPES,
    manualShifts: [...(main ? [{ date: TODAY, typeId: main }] : []), ...(yesterday ? [{ date: YESTERDAY, typeId: yesterday }] : [])],
    extraShifts: extras.map((typeId, order) => ({ id: `x-${typeId}`, date: TODAY, typeId, order })),
    vacations: vacation ? [{ id: 'v', startDate: TODAY, endDate: '2026-12-26' }] : [],
  };
  await page.evaluate(async (data) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('turnario');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction(Object.keys(data), 'readwrite');
    for (const [store, items] of Object.entries(data)) for (const item of items) transaction.objectStore(store).put(item);
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  }, rows);
  await page.clock.setFixedTime(instant(TODAY, time));
  await page.reload();
  await expect(page.locator('[data-top-surface]')).toBeVisible();
}

const top = (page: Page) => page.locator('[data-top-surface]');
const title = (page: Page) => top(page).getByRole('heading', { level: 1 });
const chips = (page: Page) => top(page).getByRole('group', { name: 'Turnos de hoy' }).getByRole('button');
const chip = (page: Page, name: string) => chips(page).filter({ hasText: name });

const visibility = (page: Page, state: 'hidden' | 'visible') =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

/** What the header shows, after the colors have settled. */
async function look(page: Page) {
  await page.waitForTimeout(50);
  await settled(top(page));
  const seen = await top(page).evaluate((element) => {
    const style = getComputedStyle(element);
    const arc = element.querySelector('[data-dial-arc]');
    const box = arc && getComputedStyle(arc);
    return {
      background: style.backgroundColor,
      text: style.color,
      arc: box && box.stroke,
      length: box && Number.parseFloat(box.strokeDasharray),
      dotted: element.querySelector('[data-dial-untimed]') !== null,
      marker: element.querySelector('[data-dial-now]') !== null,
      height: element.getBoundingClientRect().height,
    };
  });
  return { ...seen, background: rgb(seen.background), text: rgb(seen.text), arc: seen.arc && rgb(seen.arc) };
}

test('free day with one extra: the work comes first', async ({ page }) => {
  await start(page, { main: 't-rest', extras: ['t-late'], time: '10:00' });
  await expect(title(page)).toHaveText('Hoy: Tarde');
  await expect(top(page)).toContainText('12:00 p. m. a 8:00 p. m.');
  await expect(top(page)).toContainText('Empieza en 2 h');
  await expect(top(page)).toContainText('Programado hoy: Libre');
  await expect(top(page)).toHaveAttribute('data-shift', 'blue');
  await expect(chips(page)).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`two overlapping extras: each one can be chosen, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await start(page, { main: 't-rest', extras: ['t-day', 't-late'], time: '13:00' });
    const shot = (name: string) =>
      page.screenshot({ path: `test-results/screens/r13-${colorScheme}-${name}.png`, style: '[role=status].fixed { display: none !important }' });
    await expect(chips(page)).toHaveCount(2);
    await expect(title(page)).toHaveText('Hoy: Mañana');
    await expect(top(page)).toContainText('En curso. Termina en 1 h');
    const morning = await look(page);
    // Dark text on yellow, and the arc with it.
    expect(morning).toMatchObject({ text: 'rgb(16, 18, 24)', arc: 'rgb(16, 18, 24)', length: 480, marker: true });
    await shot('morning');

    await chip(page, 'Tarde').tap();
    await expect(title(page)).toHaveText('Hoy: Tarde');
    await expect(chip(page, 'Tarde')).toHaveAttribute('aria-pressed', 'true');
    await expect(top(page)).toContainText('En curso. Termina en 7 h');
    const late = await look(page);
    expect(late).toMatchObject({ text: 'rgb(255, 255, 255)', arc: 'rgb(255, 255, 255)', length: 480, marker: true });
    expect(late.background).not.toBe(morning.background);
    expect(Math.abs(late.height - morning.height)).toBeLessThan(1);
    await expect(chips(page)).toHaveCount(2);
    await shot('late');
    await chip(page, 'Mañana').tap();
    await expect(title(page)).toHaveText('Hoy: Mañana');

    await top(page).getByRole('button', { name: 'Detalles de hoy' }).tap();
    const dialog = page.getByRole('dialog');
    for (const name of ['Libre', 'Mañana', 'Tarde']) await expect(dialog).toContainText(name);
  });
}

test('main shift and extras: a choice survives the clock, and coming back follows it again', async ({ page }) => {
  await start(page, { main: 't-day', extras: ['t-late', 't-night'], time: '10:00' });
  const to = async (time: string) => {
    await page.clock.setFixedTime(instant(TODAY, time));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  };
  await expect(title(page)).toHaveText('Hoy: Mañana');
  await expect(top(page)).not.toContainText('Programado hoy');
  // Without touching anything it goes on to the next one.
  await to('14:00');
  await expect(title(page)).toHaveText('Hoy: Tarde');
  await expect(top(page)).toContainText('Termina en 6 h');

  await chip(page, 'Mañana').tap();
  await expect(top(page)).toContainText('Terminó a las 2:00 p. m.');
  await to('20:30');
  await expect(title(page)).toHaveText('Hoy: Mañana');
  await expect(chip(page, 'Mañana')).toHaveAttribute('aria-pressed', 'true');

  await visibility(page, 'hidden');
  await visibility(page, 'visible');
  await expect(title(page)).toHaveText('Hoy: Noche');
  await expect(top(page)).toContainText('Empieza en 1 h 30 min');
  // The one chosen by hand is also left behind when leaving the calendar.
  await chip(page, 'Tarde').tap();
  await section(page, 'Ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
  await section(page, 'Calendario');
  await expect(title(page)).toHaveText('Hoy: Noche');

  // Past midnight it is still last night's shift, on a new day.
  await page.clock.setFixedTime(instant('2026-12-23', '01:00'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(top(page)).toContainText('Miércoles 23 de diciembre');
  await expect(title(page)).toHaveText('Hoy: Noche');
  await expect(top(page)).toContainText('En curso desde ayer. Termina en 5 h');
});

test('last night, and a shift without hours', async ({ page }) => {
  await start(page, { main: 't-rest', extras: ['t-open', 't-day'], yesterday: 't-night', time: '02:00' });
  await expect(title(page)).toHaveText('Hoy: Noche');
  await expect(chips(page)).toHaveCount(3);
  await expect(top(page)).toContainText('En curso desde ayer. Termina en 4 h');
  expect((await look(page)).length).toBe(480);

  await chip(page, 'Capacitación').tap();
  await expect(title(page)).toHaveText('Hoy: Capacitación en planta');
  await expect(top(page).getByText('Sin horario').first()).toBeVisible();
  expect(await look(page)).toMatchObject({ arc: null, dotted: true, marker: true });
  await expect(chip(page, 'Capacitación')).toBeInViewport({ ratio: 0.99 });
  await page.screenshot({ path: 'test-results/screens/r13-untimed.png', style: '[role=status].fixed { display: none !important }' });
});

test('every shift ended: it says so, and they can still be seen', async ({ page }) => {
  await start(page, { main: 't-day', extras: ['t-late'], time: '21:00' });
  await expect(title(page)).toHaveText('Hoy: Tarde');
  await expect(top(page)).toContainText('Terminó a las 8:00 p. m. No te quedan turnos hoy');
  await chip(page, 'Mañana').tap();
  await expect(top(page)).toContainText('Terminó a las 2:00 p. m. No te quedan turnos hoy');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/screens/r13-ended.png', style: '[role=status].fixed { display: none !important }' });
});

test('touching a shift never moves the page', async ({ page }) => {
  await start(page, { main: 't-day', extras: ['t-late', 't-night'], time: '21:00' });
  await page.waitForTimeout(700);
  for (const name of ['Tarde', 'Noche', 'Tarde', 'Mañana']) {
    const box = (await chip(page, name).boundingBox())!;
    // A plain touch on that point, without the scrolling that the test tool does by itself.
    const [left, right] = [Math.max(box.x, 0), Math.min(box.x + box.width, 360)];
    expect(right - left, `${name} can be reached`).toBeGreaterThan(20);
    await page.touchscreen.tap((left + right) / 2, box.y + box.height / 2);
    await expect(title(page)).toHaveText(`Hoy: ${name}`);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test('vacations with an extra', async ({ page }) => {
  await start(page, { main: 't-day', extras: ['t-night'], vacation: true, time: '10:00' });
  await expect(title(page)).toHaveText('Hoy: Noche');
  await expect(top(page)).toContainText('Programado hoy: Vacaciones, hasta el 26 dic');
  await expect(chips(page)).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/screens/r13-vacation.png', style: '[role=status].fixed { display: none !important }' });
});

test('only rest stays as it was', async ({ page }) => {
  await start(page, { main: 't-rest', time: '10:00' });
  await expect(title(page)).toHaveText('Hoy: Libre');
  await expect(top(page)).not.toContainText(/Programado|Sin horario|Empieza/);
  expect(await look(page)).toMatchObject({ arc: null, dotted: false });
});

for (const [width, height, size] of [[320, 568, '16px'], [360, 740, '24px'], [412, 890, '16px'], [1280, 860, '16px']] as const) {
  test(`three shifts at ${width} with text at ${size}: compact, and all within reach`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, { main: 't-day', extras: ['t-late', 't-night'], time: '10:00' });
    await page.evaluate((value) => {
      document.documentElement.style.fontSize = value;
    }, size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const name of ['Noche', 'Tarde', 'Mañana']) {
      await chip(page, name).click();
      await expect(title(page)).toHaveText(`Hoy: ${name}`);
      const box = (await chip(page, name).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    // In one row on a phone, so it is as tall with three as with two.
    const tops = await chips(page).evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
    if (width < 768) expect(new Set(tops).size).toBe(1);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/screens/r13-${width}.png`, style: '[role=status].fixed { display: none !important }' });
  });
}

test('the change is gradual, can be interrupted, and is immediate without motion', async ({ page }) => {
  await start(page, { main: 't-day', extras: ['t-night'], time: '10:00' });
  await page.waitForTimeout(700);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  const record = () =>
    page.evaluate(() => {
      const frames: string[][] = [];
      Object.assign(window, { frames });
      const began = performance.now();
      const step = () => {
        const header = document.querySelector('[data-top-surface]')!;
        const chips = header.querySelector('[role=group]')!;
        frames.push([getComputedStyle(header).backgroundColor, getComputedStyle(chips.lastElementChild!).backgroundColor]);
        if (performance.now() - began < 1500) requestAnimationFrame(step);
      };
      step();
    });
  await record();
  await chip(page, 'Noche').tap();
  await page.waitForTimeout(250);
  await chip(page, 'Mañana').tap();
  await page.waitForTimeout(250);
  await chip(page, 'Noche').tap();
  await expect(title(page)).toHaveText('Hoy: Noche');
  await page.waitForTimeout(1700);
  const frames = await page.evaluate(() => (window as unknown as { frames: string[][] }).frames);
  for (const part of [0, 1]) expect(new Set(frames.map((frame) => frame[part])).size).toBeGreaterThan(8);
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await chip(page, 'Mañana').tap();
  await page.waitForTimeout(60);
  const now = await top(page).evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.waitForTimeout(400);
  expect((await look(page)).background).toBe(rgb(now));
});
