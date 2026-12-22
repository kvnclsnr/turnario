import { test, type Page } from '@playwright/test';

import { addExtra, addVacation, createRotation, dayCell, openApp, openDay, section, TWO_TWO_TWO } from './helpers';

/** Screenshots for a human review. They are not compared automatically. */
const FOLDER = 'test-results/screens';

const VARIANTS = [
  { name: 'light-360', width: 360, height: 740, scheme: 'light', font: 16 },
  { name: 'dark-360', width: 360, height: 740, scheme: 'dark', font: 16 },
  { name: 'light-320', width: 320, height: 568, scheme: 'light', font: 16 },
  { name: 'dark-412', width: 412, height: 915, scheme: 'dark', font: 16 },
  { name: 'text-150', width: 360, height: 740, scheme: 'light', font: 24 },
  { name: 'desktop', width: 1280, height: 860, scheme: 'light', font: 16 },
  { name: 'landscape', width: 800, height: 360, scheme: 'dark', font: 16 },
] as const;

for (const variant of VARIANTS) {
  test.describe(variant.name, () => {
    test.use({ viewport: { width: variant.width, height: variant.height }, colorScheme: variant.scheme });

    test('screens', async ({ page }) => {
      test.setTimeout(60_000);
      const shot = async (name: string, target: Page = page) => {
        await target.waitForTimeout(400);
        await target.screenshot({
          path: `${FOLDER}/${variant.name}-${name}.png`,
          // The confirmation message covers content for a few seconds.
          style: '[role=status].fixed { display: none !important }',
        });
      };
      await page.addInitScript((size) => {
        document.addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.fontSize = `${size}px`;
        });
      }, variant.font);

      await openApp(page, { skipWelcome: false });
      await page.getByRole('button', { name: 'Elegir mis turnos' }).waitFor();
      await page.waitForTimeout(800);
      await shot('01-welcome');
      await page.getByRole('button', { name: 'Elegir mis turnos' }).click();
      await shot('02-welcome-types');
      await page.getByRole('button', { name: 'Ir al calendario' }).click();
      await shot('03-empty');
      await createRotation(page, TWO_TWO_TWO);
      await addExtra(page, '2026-12-22', 'Día');
      await addExtra(page, '2026-12-11', 'Día');
      await addExtra(page, '2026-12-11', 'Noche');
      await addVacation(page, '2026-12-26', '2026-12-30');
      await shot('04-calendar');
      await openDay(page, '2026-12-22');
      await shot('05-day');
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      await section(page, 'Rotaciones');
      await shot('06-rotations');
      await page.getByRole('button', { name: 'Editar' }).click();
      await shot('07-rotation-form');
      await page.getByRole('dialog').locator('div.overflow-y-auto').evaluate((element) => element.scrollTo(0, 9999));
      await shot('08-rotation-form-end');
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      await section(page, 'Vacaciones');
      await shot('09-vacations');
      await section(page, 'Ajustes');
      await shot('10-settings');
      await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
      await page.getByRole('button', { name: 'Editar Noche' }).click();
      await shot('11-type-form');
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      await section(page, 'Calendario');
      await dayCell(page, '2026-12-22').waitFor();
      await page.getByRole('button', { name: /2026/ }).first().click();
      await shot('12-month-picker');
    });
  });
}
