import { expect, test, type Page } from '@playwright/test';

import { addVacation, openApp, pickDate, section } from './helpers';

const question = (page: Page) => page.getByRole('dialog', { name: '¿Salir sin guardar?' });
const panels = (page: Page) => page.locator('dialog');
const layer = (page: Page) => page.evaluate(() => (window.history.state as { layer: number }).layer);
const settings = async (page: Page) => {
  await section(page, 'Ajustes');
  await page.getByRole('button', { name: /Turnos y vacaciones/ }).click();
};

/** Opens each form that asks, and changes something in it. */
const FORMS: Record<string, (page: Page) => Promise<void>> = {
  rotation: async (page) => {
    await section(page, 'Rotaciones');
    await page.getByRole('button', { name: /^(Crear rotación|Nueva)$/ }).click();
    await page.getByRole('button', { name: 'Agregar Día' }).click();
  },
  shift: async (page) => {
    await settings(page);
    await page.getByRole('button', { name: 'Agregar otro turno' }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Tarde');
  },
  'vacation look': async (page) => {
    await settings(page);
    await page.getByRole('button', { name: /^Editar.*vacaciones/i }).click();
    await page.getByRole('radio', { name: 'Coral', exact: true }).click();
  },
  vacation: async (page) => {
    await addVacation(page, '2026-12-23', '2026-12-26');
    await section(page, 'Vacaciones');
    await page.getByRole('button', { name: /^Editar/ }).first().click();
    await pickDate(page, 'Último día', '2026-12-28');
  },
};

/** What each panel is doing on each frame. */
const record = (page: Page) =>
  page.evaluate(() => {
    const frames: { panels: { closing: boolean; y: number; height: number }[] }[] = [];
    Object.assign(window, { frames });
    const step = () => {
      frames.push({
        panels: [...document.querySelectorAll('dialog')].map((panel) => ({
          closing: 'closing' in panel.dataset, y: panel.getBoundingClientRect().y, height: panel.getBoundingClientRect().height,
        })),
      });
      requestAnimationFrame(step);
    };
    step();
  });

for (const [name, open] of Object.entries(FORMS)) {
  test(`leaving without saving closes the question first and then the form: ${name}`, async ({ page }) => {
    await openApp(page);
    await open(page);
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await expect(question(page)).toBeVisible();
    await page.waitForTimeout(500);
    await record(page);
    await page.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(panels(page)).toHaveCount(0);
    const frames = await page.evaluate(() => (window as unknown as { frames: { panels: { closing: boolean; y: number; height: number }[] }[] }).frames);
    const together = frames.filter((frame) => frame.panels.length === 2);
    const outside = await page.evaluate(() => window.innerHeight);
    // The form does not move while any of the question can be seen.
    const seen = together.filter(({ panels: [, asked] }) => asked!.y < outside - 1);
    expect(seen.filter(({ panels: [form] }) => form!.closing || Math.abs(form!.y - seen[0]!.panels[0]!.y) >= 1)).toEqual([]);
    // The question goes all the way out before it is removed, and then the form does the same.
    const last = together.at(-1)!.panels[1]!;
    expect(last.closing).toBe(true);
    expect(last.y).toBeGreaterThan(outside - last.height * 0.2);
    const alone = frames.filter((frame) => frame.panels.length === 1);
    expect(alone.filter(({ panels: [form] }) => form!.closing).length).toBeGreaterThan(4);
    expect(alone.at(-1)!.panels[0]!.y).toBeGreaterThan(outside - alone.at(-1)!.panels[0]!.height * 0.2);
    await expect.poll(() => layer(page)).toBe(0);
  });

  test(`going on with the changes closes only the question: ${name}`, async ({ page }) => {
    await openApp(page);
    await open(page);
    await page.waitForTimeout(500);
    const leave = [
      () => page.getByRole('button', { name: 'Seguir editando' }).click(),
      () => question(page).getByRole('button', { name: 'Cerrar' }).click(),
      () => page.keyboard.press('Escape'),
      () => page.goBack(),
    ];
    for (const close of leave) {
      const opener = page.getByRole('dialog').first().getByRole('button', { name: 'Cerrar' });
      await opener.click();
      await expect(question(page)).toBeVisible();
      await close();
      await expect(panels(page)).toHaveCount(1);
      await expect(opener).toBeFocused();
      await expect.poll(() => layer(page)).toBe(1);
    }
    // Still with changes: it asks again.
    await page.goBack();
    await expect(question(page)).toBeVisible();
  });
}

test('back during each step of leaving never goes further than the form', async ({ page }) => {
  await openApp(page);
  for (const wait of [0, 100, 260, 400]) {
    await FORMS.shift!(page);
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await expect(question(page)).toBeVisible();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Salir sin guardar' }).click();
    await page.waitForTimeout(wait);
    await page.evaluate(() => window.history.back());
    await expect(panels(page)).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(await layer(page)).toBe(0);
    // Nothing is left blocked, and it was not saved.
    expect(new URL(page.url()).pathname).toMatch(/^\/ajustes/);
    await expect(page.getByRole('listitem').filter({ hasText: 'Tarde' })).toHaveCount(0);
    await section(page, 'Calendario');
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`with less motion it also closes in order, and at once: ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme });
    await openApp(page);
    await FORMS.rotation!(page);
    await page.keyboard.press('Escape');
    await expect(question(page)).toBeVisible();
    await page.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(panels(page)).toHaveCount(0, { timeout: 500 });
    await expect.poll(() => layer(page)).toBe(0);
  });
}
