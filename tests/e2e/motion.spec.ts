import { expect, test, type Page } from '@playwright/test';

import { dayCell, section, settled } from './helpers';

const TODAY = '2026-12-22';
const type = (id: string, name: string, color: string, icon: string, startTime: string | null, endTime: string | null, order: number, kind = 'work') => ({
  id, name, shortName: null, color, icon, kind, startTime, endTime, order, retired: false, replacedById: null,
});
const DATA: Record<string, unknown[]> = {
  shiftTypes: [
    type('default-day', 'Día', 'amber', 'sun', '06:00', '18:00', 0), type('default-night', 'Noche', 'indigo', 'moon', '18:00', '06:00', 1),
    type('default-rest', 'Libre', 'green', 'home', null, null, 2, 'rest'), type('late', 'Tarde', 'plum', 'book', '12:00', '20:00', 3),
    type('dawn', 'Madrugada', 'coral', 'shield', '01:00', '05:00', 4),
    type('long', 'Capacitación en planta', 'teal', 'book', '12:30', '14:30', 5),
  ],
  rotations: [{
    id: 'r', startDate: '2026-12-01', startOffset: 0, manualEnd: null,
    steps: [{ typeId: 'default-day', days: 2 }, { typeId: 'default-night', days: 2 }, { typeId: 'default-rest', days: 2 }],
  }],
  vacations: [{ id: 'v', startDate: '2026-12-26', endDate: '2026-12-30' }],
  extraShifts: [
    { id: 'a', date: TODAY, typeId: 'late', order: 0 }, { id: 'b', date: TODAY, typeId: 'dawn', order: 1 },
    { id: 'd', date: TODAY, typeId: 'long', order: 2 },
    { id: 'c', date: '2026-12-18', typeId: 'default-day', order: 0 },
  ],
};

/** Opens the app with sample data. The clock starts at ten and runs, because motion needs time to pass. */
async function start(page: Page): Promise<void> {
  await page.addInitScript((now) => {
    const RealDate = Date;
    const ahead = new RealDate(now).getTime() - RealDate.now();
    globalThis.Date = class extends RealDate {
      constructor(...parts: []) {
        super(...((parts.length > 0 ? parts : [RealDate.now() + ahead]) as []));
      }
      static override now = () => RealDate.now() + ahead;
    } as DateConstructor;
  }, `${TODAY}T10:00:00-05:00`);
  await page.goto('/');
  await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
  await page.evaluate(async (data) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('turnario');
      request.onsuccess = () => resolve(request.result);
    });
    const transaction = db.transaction(Object.keys(data), 'readwrite');
    for (const [store, rows] of Object.entries(data)) for (const row of rows) transaction.objectStore(store).put(row);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    db.close();
  }, DATA);
  await page.reload();
  await expect(page.locator('[data-active-month] [data-slot=extras]')).toHaveCount(2);
  await page.waitForTimeout(500);
}

interface Sync { moved: number; frames: number; between: number; apart: number; worst: string; begin: number; end: number }

/** Records every color of every element on each frame, against the one value that should move them all. */
async function recordColors(page: Page): Promise<() => Promise<Sync>> {
  await page.evaluate(() => {
    const properties = ['backgroundColor', 'color', 'fill', 'stroke', 'borderTopColor', 'boxShadow'] as const;
    const read = (text: string): number[] | null => {
      const [match] = /(?:rgba?|color)\([^)]*\)/.exec(text) ?? [];
      if (!match) return null;
      const parts = match.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
      const scale = match.startsWith('color') ? 255 : 1;
      return [parts[0]! * scale, parts[1]! * scale, parts[2]! * scale, (parts[3] ?? 1) * 255];
    };
    const watched: { name: string; style: CSSStyleDeclaration }[] = [];
    for (const element of document.querySelectorAll('html, body, #root *')) {
      if (element !== document.documentElement && element.getClientRects().length === 0) continue;
      for (const pseudo of [undefined, '::before', '::after']) {
        const style = getComputedStyle(element, pseudo);
        if (pseudo && (style.content === 'none' || style.content === 'normal')) continue;
        watched.push({ name: `${element.tagName}${pseudo ?? ''} ${element.getAttribute('class')?.slice(0, 50) ?? ''}`, style });
      }
    }
    const root = getComputedStyle(document.documentElement);
    const frames: { dark: number; colors: (number[] | null)[] }[] = [];
    const step = () => {
      frames.push({
        dark: Number.parseFloat(root.getPropertyValue('--dark')) / 100,
        colors: watched.flatMap(({ style }) => properties.map((property) => read(style[property]))),
      });
      if (!('stopColors' in window)) requestAnimationFrame(step);
    };
    step();
    Object.assign(window, { colors: { frames, names: watched.flatMap(({ name }) => properties.map((property) => `${name} ${property}`)) } });
  });
  return () =>
    page.evaluate(() => {
      Object.assign(window, { stopColors: true });
      const { frames, names } = (window as unknown as { colors: { frames: { dark: number; colors: (number[] | null)[] }[]; names: string[] } }).colors;
      const [first, last] = [frames[0]!, frames.at(-1)!];
      const result = { moved: 0, frames: frames.length, between: 0, apart: 0, worst: '', begin: first.dark, end: last.dark };
      result.between = frames.filter(({ dark }) => dark > 0.02 && dark < 0.98).length;
      names.forEach((name, index) => {
        const [from, to] = [first.colors[index], last.colors[index]];
        if (!from || !to) return;
        const whole = Math.hypot(...from.map((value, channel) => value - to[channel]!));
        if (whole < 40) return;
        result.moved += 1;
        for (const { dark, colors } of frames) {
          const now = colors[index];
          if (!now) continue;
          const done = Math.hypot(...from.map((value, channel) => value - now[channel]!)) / whole;
          const expected = Math.abs(dark - first.dark) / Math.abs(last.dark - first.dark);
          if (Math.abs(done - expected) > result.apart) Object.assign(result, { apart: Math.abs(done - expected), worst: name });
        }
      });
      return result;
    });
}

function expectTogether(sync: Sync, least: number): void {
  expect(sync.moved).toBeGreaterThan(least);
  expect(sync.between).toBeGreaterThan(2);
  expect(sync.apart, sync.worst).toBeLessThan(0.03);
}

for (const [from, to] of [['light', 'dark'], ['dark', 'light']] as const) {
  test(`every color follows the system at the same time, ${from} to ${to}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: from });
    await start(page);
    await dayCell(page, '2026-12-18').tap();
    await page.waitForTimeout(600);
    const finish = await recordColors(page);
    await page.emulateMedia({ colorScheme: to });
    await page.waitForTimeout(700);
    expectTogether(await finish(), 800);
    await expect(page.locator('html')).not.toHaveAttribute('data-theme-changing');
    const same = await page.evaluate(() => {
      const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const paint = (color: string) => {
        probe.fillStyle = color;
        probe.fillRect(0, 0, 1, 1);
        return probe.getImageData(0, 0, 1, 1).data.join();
      };
      return [paint(document.querySelector('meta[name="theme-color"]')!.getAttribute('content')!), paint(getComputedStyle(document.querySelector('[data-top-surface]')!).backgroundColor)];
    });
    expect(same[0]).toBe(same[1]);
  });
}

test('every color moves together with a panel open, and without motion too', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Detalles de hoy' }).tap();
  await page.waitForTimeout(700);
  let finish = await recordColors(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(700);
  expectTogether(await finish(), 900);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => delete (window as { stopColors?: boolean }).stopColors);
  finish = await recordColors(page);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.waitForTimeout(500);
  const sync = await finish();
  expect(sync.apart, sync.worst).toBeLessThan(0.03);
});

test('the theme can change again halfway, without a jump', async ({ page }) => {
  await start(page);
  await section(page, 'Ajustes');
  const control = page.getByRole('group', { name: 'Tema' });
  await expect(control).toBeVisible();
  await page.waitForTimeout(400);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.2 });
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    const step = () => {
      seen.push(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dark')));
      requestAnimationFrame(step);
    };
    step();
  });
  await control.getByText('Oscuro').tap();
  await page.waitForTimeout(700);
  await control.getByText('Claro').tap();
  await page.waitForTimeout(2000);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(Math.max(...seen)).toBeGreaterThan(20);
  expect(Math.max(...seen)).toBeLessThan(100);
  expect(seen.at(-1)).toBe(0);
  expect(Math.max(...seen.slice(1).map((value, index) => Math.abs(value - seen[index]!)))).toBeLessThan(30);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-changing');
});

test('the saved theme is there from the first frame', async ({ page }) => {
  await start(page);
  await section(page, 'Ajustes');
  await page.getByRole('group', { name: 'Tema' }).getByText('Oscuro').tap();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const step = () => {
      if (document.body) seen.push(getComputedStyle(document.documentElement).backgroundColor);
      if (seen.length < 40) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  await page.reload();
  await page.waitForTimeout(1000);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(new Set(seen.filter((color) => color !== 'rgba(0, 0, 0, 0)')).size).toBe(1);
});

const trackOffset = (page: Page) =>
  page.evaluate(() => {
    const month = document.querySelector('[data-active-month]')!;
    return month.getBoundingClientRect().x - month.closest('.overflow-x-clip')!.getBoundingClientRect().x;
  });

test('touching the calendar while a month arrives does not leave it halfway', async ({ page }) => {
  await start(page);
  for (const wait of [60, 120, 180]) {
    await page.getByRole('button', { name: 'Mes siguiente' }).tap();
    await page.waitForTimeout(wait);
    await page.touchscreen.tap(180, 480);
    await expect.poll(() => trackOffset(page)).toBe(0);
  }
});

test('today arrives from its side however far it is, next to the month that leaves', async ({ page }) => {
  await start(page);
  for (let step = 0; step < 4; step += 1) await page.getByRole('button', { name: 'Mes siguiente' }).tap();
  await expect.poll(() => trackOffset(page)).toBe(0);
  await page.evaluate(() => {
    const seen: { x: number; next: string | null }[] = [];
    Object.assign(window, { seen });
    const step = () => {
      const month = document.querySelector('[data-active-month]')!;
      seen.push({ x: month.getBoundingClientRect().x, next: month.nextElementSibling?.querySelector('[role=grid]')?.getAttribute('aria-label') ?? null });
      if (seen.length < 60) requestAnimationFrame(step);
    };
    step();
  });
  await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
  await page.waitForTimeout(1200);
  const seen = await page.evaluate(() => (window as unknown as { seen: { x: number; next: string }[] }).seen);
  const moving = seen.filter(({ x }) => Math.abs(x) > 1);
  expect(moving.length).toBeGreaterThan(4);
  expect(new Set(moving.map(({ next }) => next))).toEqual(new Set(['Abril 2027']));
  expect(seen.at(-1)).toEqual({ x: 0, next: 'Enero 2027' });
});

test('a panel is held where it is when it is grabbed while opening', async ({ page }) => {
  await start(page);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.1 });
  await page.getByRole('button', { name: 'Detalles de hoy' }).tap();
  await page.waitForTimeout(250);
  const [before, after] = await page.getByRole('dialog').evaluate((dialog) => {
    const header = dialog.querySelector('header')!;
    header.setPointerCapture = () => undefined;
    const top = () => dialog.getBoundingClientRect().y;
    const start = top();
    header.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: 60, clientY: start + 15 }));
    const held = top();
    header.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, clientX: 60, clientY: start + 15 }));
    return [start, held] as const;
  });
  expect(Math.abs(after - before)).toBeLessThan(2);
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 });
  await settled(page.getByRole('dialog'));
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('quick changes of section end in the last one, and back undoes them', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await start(page);
  for (const name of ['Rotaciones', 'Ajustes', 'Vacaciones', 'Calendario', 'Rotaciones', 'Ajustes']) {
    await page.getByRole('navigation').getByRole('link', { name }).tap();
    await page.waitForTimeout(40);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes');
  await expect(page.locator('main')).toHaveCount(1);
  await page.getByRole('navigation').getByRole('link', { name: 'Vacaciones' }).tap();
  // Back, with the change still under way.
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('html')).not.toHaveAttribute('data-slide');
  expect(errors).toEqual([]);
});

test('going back finds settings where it was left, and choosing it starts from the top', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 420 });
  await start(page);
  await section(page, 'Ajustes');
  await expect(page.getByRole('group', { name: 'Tema' })).toBeVisible();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 60));
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).tap();
  await expect(page.getByRole('button', { name: 'Volver a Ajustes' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole('button', { name: 'Volver a Ajustes' }).tap();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(60);
  await section(page, 'Vacaciones');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vacaciones');
  await section(page, 'Ajustes');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('the header changes as one, and the ring never shows hours that nobody has', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const seen: { arcs: string[]; titles: number; apart: number }[] = [];
    Object.assign(window, { seen });
    const step = () => {
      const header = document.querySelector('[data-top-surface]')!;
      const gap = getComputedStyle(header.querySelector('.dial-gap')!).fill;
      seen.push({
        arcs: [...header.querySelectorAll('circle[pathLength="1440"]')].map((arc) => `${arc.getAttribute('transform')} ${arc.getAttribute('stroke-dasharray')}`),
        titles: header.querySelectorAll('h1:not([aria-hidden=true] *)').length,
        apart: gap === getComputedStyle(header).backgroundColor ? 0 : 1,
      });
      if (seen.length < 90) requestAnimationFrame(step);
    };
    step();
  });
  const chips = page.getByRole('group', { name: 'Turnos de hoy' }).getByRole('button');
  await chips.filter({ hasText: 'Tarde' }).tap();
  await page.waitForTimeout(110);
  await chips.filter({ hasText: 'Noche' }).tap();
  await expect(page.locator('[data-top-surface] h1:visible')).toHaveCount(1);
  await page.waitForTimeout(900);
  const seen = await page.evaluate(() => (window as unknown as { seen: { arcs: string[]; titles: number; apart: number }[] }).seen);
  // 18:00 to 6:00 and 12:00 to 20:00, always whole.
  expect(new Set(seen.flatMap(({ arcs }) => arcs))).toEqual(new Set(['rotate(180 50 50) 720 1440', 'rotate(90 50 50) 480 1440']));
  expect(new Set(seen.map(({ titles }) => titles))).toEqual(new Set([1]));
  expect(seen.filter(({ apart }) => apart > 0)).toEqual([]);
});

test('what is below the text of the header follows it without jumping', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const seen: number[][] = [];
    Object.assign(window, { seen });
    const step = () => {
      const header = document.querySelector('[data-top-surface]')!;
      seen.push(['[role=group]', 'svg:has(.dial-gap)', ':scope'].map((part) => header.querySelector(part)?.getBoundingClientRect().bottom ?? header.getBoundingClientRect().bottom));
      if (seen.length < 60) requestAnimationFrame(step);
    };
    step();
  });
  await page.getByRole('group', { name: 'Turnos de hoy' }).getByRole('button').filter({ hasText: 'Capacitación' }).tap();
  await page.waitForTimeout(1200);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[][] }).seen);
  const travel = [0, 1, 2].map((part) => Math.abs(seen.at(-1)![part]! - seen[0]![part]!));
  expect(travel[0]).toBeGreaterThan(10);
  for (const part of [0, 1, 2]) {
    const steps = seen.slice(1).map((frame, index) => Math.abs(frame[part]! - seen[index]![part]!));
    expect(Math.max(...steps)).toBeLessThan(travel[part]! * 0.7);
  }
});
