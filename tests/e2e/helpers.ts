import { expect, type Locator, type Page } from '@playwright/test';

export const TODAY = '2026-12-22';

export async function openApp(page: Page, options: { skipWelcome?: boolean } = {}): Promise<void> {
  await page.clock.setFixedTime(new Date(`${TODAY}T15:00:00Z`));
  await page.goto('/');
  if (options.skipWelcome !== false) {
    await page.getByRole('button', { name: 'Omitir y ver el calendario' }).click();
    await expect(page.getByRole('region', { name: 'Calendario' })).toBeVisible();
  }
}

export const dayCell = (page: Page, date: string): Locator =>
  page.locator(`[data-active-month] [data-date="${date}"]`);

/** Waits until what is moving inside has stopped, so the next touch does not land where something was. */
export const settled = (area: Locator) =>
  area.evaluate((element) => Promise.allSettled(element.getAnimations({ subtree: true }).map((item) => item.finished)));

/** The browser writes a mixed color as `color(srgb …)`. This gives every color the usual form. */
export const rgb = (text: string): string =>
  text.replaceAll(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)/g, (_match, ...channels: string[]) =>
    `rgb(${channels.slice(0, 3).map((channel) => Math.round(Number(channel) * 255)).join(', ')})`);

export const openDay = async (page: Page, date: string): Promise<Locator> => {
  // One touch chooses the day. The second one opens it.
  const cell = dayCell(page, date);
  if ((await cell.getAttribute('data-selected')) === null) {
    await cell.click();
    await expect(cell).toHaveAttribute('data-selected', '');
    // The days move down while the row of the chosen one opens.
    await settled(page.locator('[data-selected-bar]'));
  }
  await cell.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
};

export const section = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name }).click();

const monthsOf = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));

/** Chooses a date in the calendar panel that a date field opens. */
export async function pickDate(page: Page, label: string, date: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${label}`) }).click();
  const panel = page.getByRole('dialog', { name: label, exact: true });
  const shown = await panel.locator('[data-slide-id]:not([inert]) [data-pick]').nth(10).getAttribute('data-pick');
  const distance = monthsOf(date) - monthsOf(shown!);
  for (let step = 0; step < Math.abs(distance); step += 1) {
    await panel.getByRole('button', { name: distance > 0 ? 'Mes siguiente' : 'Mes anterior' }).click();
  }
  await panel.locator(`[data-slide-id]:not([inert]) [data-pick="${date}"]`).click();
  await expect(panel).toHaveCount(0);
}

/** Chooses a time given as 'HH:mm', with minutes in steps of five and the 12 hour clock. */
export async function pickTime(page: Page, label: string, time: string): Promise<void> {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  await page.getByRole('button', { name: new RegExp(`^${label}`) }).click();
  const panel = page.getByRole('dialog', { name: label, exact: true });
  await panel.getByText(hours < 12 ? 'a. m.' : 'p. m.', { exact: true }).click();
  await panel.getByRole('radio', { name: `Hora ${hours % 12 || 12}`, exact: true }).check();
  await panel.getByRole('radio', { name: `Minuto ${minutes}`, exact: true }).check();
  await panel.getByRole('button', { name: 'Usar esta hora' }).click();
  await expect(panel).toHaveCount(0);
}

export interface RotationInput {
  startDate: string;
  steps: [name: string, days: number][];
}

/** Fills the open rotation form. The panel has to be open already. */
export async function fillRotation(page: Page, { startDate, steps }: RotationInput): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Nueva rotación' });
  await pickDate(page, 'Empieza el', startDate);
  for (const [index, [name]] of steps.entries()) {
    await dialog.getByRole('button', { name: `Agregar ${name}`, exact: true }).click();
    // The buttons move down as the list grows.
    await expect(dialog.getByRole('button', { name: 'Un día más' })).toHaveCount(index + 1);
    await settled(dialog);
  }
  for (const [index, [, days]] of steps.entries()) {
    const more = dialog.getByRole('button', { name: 'Un día más' }).nth(index);
    const start = Number.parseInt((await dialog.getByRole('group').nth(index).locator('output').textContent()) ?? '1', 10);
    for (let count = start; count < days; count += 1) await more.click();
  }
}

export async function createRotation(page: Page, input: RotationInput): Promise<void> {
  await section(page, 'Rotaciones');
  await page.getByRole('button', { name: /^(Crear rotación|Nueva)$/ }).click();
  await fillRotation(page, input);
  await page.getByRole('button', { name: 'Guardar rotación' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await section(page, 'Calendario');
}

export async function addExtra(page: Page, date: string, name: string): Promise<void> {
  const dialog = await openDay(page, date);
  await dialog.getByRole('button', { name: 'Agregar adicional' }).click();
  await dialog.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export async function addVacation(page: Page, start: string, end: string): Promise<void> {
  const dialog = await openDay(page, start);
  await dialog.getByRole('button', { name: /Agregar vacaciones/ }).click();
  await expect(page.locator('[data-pick-message]').getByText('Toca el último día')).toBeVisible();
  await dayCell(page, end).click();
  await page.getByRole('button', { name: /^Continuar/ }).click();
  await page.getByRole('button', { name: 'Guardar vacaciones' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export const TWO_TWO_TWO: RotationInput = { startDate: '2026-12-01', steps: [['Día', 2], ['Noche', 2], ['Libre', 2]] };
