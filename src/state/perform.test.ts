import { beforeEach, expect, it, vi } from 'vitest';

import { perform } from './perform';
import { useUiStore } from './uiStore';

beforeEach(() => useUiStore.setState({ toast: null }));

const toast = () => useUiStore.getState().toast;

it('says so when a change could not be undone', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const undo = vi.fn().mockRejectedValue(Object.assign(new Error('full'), { name: 'QuotaExceededError' }));
  await perform(async () => undo, 'Turno guardado');
  expect(toast()).toMatchObject({ text: 'Turno guardado', tone: 'success' });
  await toast()?.undo?.();
  expect(toast()).toMatchObject({ tone: 'error', undo: null });
  expect(toast()?.text).toContain('No queda espacio');
});

it('confirms a change that was undone', async () => {
  await perform(async () => async () => {}, 'Turno guardado');
  await toast()?.undo?.();
  expect(toast()).toMatchObject({ text: 'Cambio deshecho', tone: 'success', undo: null });
});

it('never leaves the years that can be stored', () => {
  const { setMonth } = useUiStore.getState();
  setMonth(1900 * 12 - 1);
  expect(useUiStore.getState().month).toBe(1900 * 12);
  setMonth(9999 * 12);
  expect(useUiStore.getState().month).toBe(9998 * 12 + 11);
});
