import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/data/db';
import { addRotation, readPreferences, updatePreferences } from '@/data/repository';
import { addDays, todayFrom } from '@/domain/civilDate';
import { monthIndexOf } from '@/domain/monthGrid';
import { useDataStore } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { App } from './App';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const today = todayFrom(new Date());
const activeGrid = () => screen.getAllByRole('grid').find((grid) => grid.closest('[data-active-month]'))!;

beforeEach(async () => {
  await db.delete();
  await db.open();
  useDataStore.setState({ status: 'loading' });
  useUiStore.setState({ sheet: null, toast: null, selectedDate: null, vacationPick: null, month: monthIndexOf(today) });
  window.history.replaceState(null, '', '/');
});

describe('App', () => {
  it('welcomes the person once and lets them skip it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Omitir y ver el calendario' }));
    expect(await screen.findByRole('heading', { name: /Hoy:\s*Sin turno/ })).toBeInTheDocument();
    expect((await readPreferences()).welcomeDone).toBe(true);
    expect(within(activeGrid()).getAllByRole('gridcell')).toHaveLength(42);
    expect(within(activeGrid()).getAllByRole('row')).toHaveLength(6);
  });

  it('shows today from the rotation and changes one day by hand', async () => {
    await updatePreferences({ welcomeDone: true });
    await addRotation({
      startDate: today, startOffset: 0, manualEnd: null,
      steps: [{ typeId: 'default-day', days: 1 }, { typeId: 'default-night', days: 1 }],
    });
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByRole('heading', { name: /Hoy:\s*Día/ })).toBeInTheDocument();
    expect(screen.getByText('Mañana').nextElementSibling).toHaveTextContent('Noche');

    await user.click(within(activeGrid()).getByRole('button', { current: 'date' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(within(activeGrid()).getByRole('button', { current: 'date' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar turno' }));
    await user.click(within(dialog).getByRole('button', { name: /Libre/ }));
    expect(await screen.findByRole('heading', { name: /Hoy:\s*Libre/ })).toBeInTheDocument();
    expect(await db.manualShifts.toArray()).toEqual([{ date: today, typeId: 'default-rest' }]);

    await user.click(await screen.findByRole('button', { name: 'Deshacer' }));
    expect(await screen.findByRole('heading', { name: /Hoy:\s*Día/ })).toBeInTheDocument();
  });

  it('refreshes today when the app returns after midnight', async () => {
    await updatePreferences({ welcomeDone: true });
    await addRotation({
      startDate: today, startOffset: 0, manualEnd: null,
      steps: [{ typeId: 'default-day', days: 1 }, { typeId: 'default-night', days: 1 }],
    });
    render(<App />);
    await screen.findByRole('heading', { name: /Hoy:\s*Día/ });
    const tomorrow = new Date(`${addDays(today, 1)}T08:00:00`);
    vi.useFakeTimers({ now: tomorrow, toFake: ['Date'] });
    window.dispatchEvent(new Event('focus'));
    await waitFor(() => expect(screen.getByRole('heading', { name: /Hoy:\s*Noche/ })).toBeInTheDocument());
    vi.useRealTimers();
  });
});
