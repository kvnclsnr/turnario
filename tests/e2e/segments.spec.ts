import { expect, test, type Page } from '@playwright/test';

import { openApp, section, settled } from './helpers';

const control = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const CONTROLS = { Tema: 3, 'La semana empieza el': 2, 'Formato de hora': 2 };

async function openSettings(page: Page) {
  await openApp(page);
  await section(page, 'Ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
}

/** Checks one control: equal options, the thumb on the chosen one, and nothing cut or on top of something. */
async function expectEven(page: Page, name: string, count: number, where: string) {
  await settled(control(page, name));
  const found = await control(page, name).evaluate((group) => {
    const box = (element: Element) => {
      const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
      return { left, right, top, bottom, width, height };
    };
    const thumb = group.querySelector('[data-segment-thumb]')!;
    const frame = thumb.parentElement!;
    const radius = (element: Element) => Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
    return {
      frame: box(frame),
      thumb: box(thumb),
      padding: Number.parseFloat(getComputedStyle(frame).paddingLeft),
      concentric: radius(frame) - Number.parseFloat(getComputedStyle(frame).paddingLeft) - radius(thumb),
      selected: [...group.querySelectorAll('input')].findIndex((input) => input.checked),
      options: [...group.querySelectorAll('label')].map((label) => {
        const text = label.querySelector('span > span')!;
        const range = document.createRange();
        range.selectNodeContents(text);
        const icon = label.querySelector('svg');
        return { ...box(label), text: box(range as unknown as Element), icon: icon && box(icon), font: Number.parseFloat(getComputedStyle(text).fontSize) };
      }),
    };
  });
  const { frame, thumb, options, padding } = found;
  expect(options, where).toHaveLength(count);
  const widths = options.map((option) => option.width);
  expect(Math.max(...widths) - Math.min(...widths), `${where} widths`).toBeLessThan(0.1);
  expect(found.concentric, where).toBeCloseTo(0, 1);
  const chosen = options[found.selected]!;
  for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(Math.abs(thumb[side] - chosen[side]), `${where} ${side}`).toBeLessThan(0.6);
  expect(options[0]!.left - frame.left, where).toBeCloseTo(padding, 0);
  expect(frame.right - options.at(-1)!.right, where).toBeCloseTo(padding, 0);
  for (const { text, icon, font, ...option } of options) {
    expect(option.height, where).toBeGreaterThanOrEqual(44);
    expect(font, `${where} font`).toBeGreaterThanOrEqual(15);
    for (const part of icon ? [text, icon] : [text]) {
      expect(part.left, where).toBeGreaterThanOrEqual(option.left - 0.1);
      expect(part.right, where).toBeLessThanOrEqual(option.right + 0.1);
      expect(part.top, where).toBeGreaterThanOrEqual(option.top - 0.1);
      expect(part.bottom, where).toBeLessThanOrEqual(option.bottom + 0.1);
    }
    if (icon) expect(icon.right <= text.left + 0.1 || icon.bottom <= text.top + 2, `${where} overlap`).toBe(true);
  }
  // Every option places its icon the same way.
  expect(new Set(options.map(({ icon, text }) => icon !== null && icon.right <= text.left + 0.1)).size, where).toBe(1);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`even options at every width and text size, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openSettings(page);
    await expect(control(page, 'Tema').getByRole('radio')).toHaveCount(3);
    for (const name of ['Auto', 'Claro', 'Oscuro']) await expect(page.getByRole('radio', { name, exact: true })).toBeAttached();
    await expect(control(page, 'Tema')).toContainText('Auto sigue el tema de tu teléfono.');
    for (const [width, size] of [[320, 16], [360, 16], [390, 16], [430, 16], [360, 20], [412, 24], [320, 24], [360, 32], [1280, 16]] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((value) => {
        document.documentElement.style.fontSize = `${value}px`;
      }, size);
      await page.waitForTimeout(60);
      for (const [name, count] of Object.entries(CONTROLS)) await expectEven(page, name, count, `${width} ${size} ${name}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await control(page, 'Tema').evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 60));
      await page.screenshot({
        path: `test-results/screens/r14-${colorScheme}-${width}-${size}.png`,
        style: '[role=status].fixed { display: none !important }',
      });
    }
  });
}

test('auto follows the phone while the app is open, and a fixed theme does not', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openSettings(page);
  const html = page.locator('html');
  await expect(page.getByRole('radio', { name: 'Auto' })).toBeChecked();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');

  await control(page, 'Tema').getByText('Claro').tap();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'light');

  await control(page, 'Tema').getByText('Auto', { exact: true }).tap();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Auto' })).toBeChecked();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('the thumb slides, can be interrupted, works from the keyboard and is immediate without motion', async ({ page }) => {
  await openSettings(page);
  await page.waitForTimeout(400);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  await page.evaluate(() => {
    const lefts: number[] = [];
    Object.assign(window, { lefts });
    const step = () => {
      lefts.push(document.querySelector('[data-segment-thumb]')!.getBoundingClientRect().left);
      requestAnimationFrame(step);
    };
    step();
  });
  await control(page, 'Tema').getByText('Oscuro').tap();
  await page.waitForTimeout(150);
  await control(page, 'Tema').getByText('Claro').tap();
  await page.waitForTimeout(1300);
  const lefts = await page.evaluate(() => (window as unknown as { lefts: number[] }).lefts);
  expect(new Set(lefts.map(Math.round)).size).toBeGreaterThan(8);
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 });
  await expectEven(page, 'Tema', 3, 'after sliding');

  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
  await expectEven(page, 'Tema', 3, 'keyboard');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('radio', { name: 'Oscuro' }).press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Auto' })).toBeChecked();
  await page.waitForTimeout(40);
  await expectEven(page, 'Tema', 3, 'without motion');
});

test('the same control in the sheets keeps its words whole', async ({ page }) => {
  await openApp(page, { skipWelcome: false });
  await page.getByRole('button', { name: 'Elegir mis turnos' }).click();
  await page.getByRole('button', { name: 'Agregar otro turno' }).click();
  const sheet = page.getByRole('dialog', { name: 'Nuevo turno' });
  await expect(sheet).toBeVisible();
  await settled(sheet);
  for (const [width, size] of [[360, 16], [320, 16], [320, 24]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate((value) => {
      document.documentElement.style.fontSize = `${value}px`;
    }, size);
    await page.waitForTimeout(60);
    await expectEven(page, 'Este turno es de', 2, `${width} ${size} kind`);
    await expectEven(page, 'Grupo de iconos', 3, `${width} ${size} icons`);
    await page.screenshot({ path: `test-results/screens/r14-sheet-${width}-${size}.png` });
  }
});

test('the end of a rotation is an even control too', async ({ page }) => {
  await openApp(page);
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: /Crear.*rotación|Nueva rotación/ }).first().click();
  const sheet = page.getByRole('dialog');
  await settled(sheet);
  await control(page, '¿Cuándo termina?').scrollIntoViewIfNeeded();
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(60);
    await expectEven(page, '¿Cuándo termina?', 2, `${width} end`);
    await page.screenshot({ path: `test-results/screens/r14-end-${width}.png` });
  }
});
