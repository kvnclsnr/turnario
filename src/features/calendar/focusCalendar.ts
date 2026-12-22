import type { CivilDate } from '@/domain/civilDate';

/** For controls that disappear when used: the focus goes to the days instead of getting lost. */
export function focusCalendar(date: CivilDate | null): void {
  const grid = document.querySelector('[data-active-month]');
  const cell = (date && grid?.querySelector<HTMLElement>(`[data-date='${date}']`)) || grid?.querySelector<HTMLElement>("[data-date][tabindex='0']");
  cell?.focus({ preventScroll: true });
}
