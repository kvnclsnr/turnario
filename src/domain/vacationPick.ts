import type { CivilDate } from './civilDate';

export type PickEdge = 'start' | 'end';

/** Dates being chosen on the calendar. Only a preview: nothing is stored until the person saves. */
export interface VacationPick {
  startDate: CivilDate | null;
  endDate: CivilDate | null;
  /** With both dates chosen: the one being changed, or 'choose' while the person says which. */
  editing: PickEdge | 'choose' | null;
  /** The last touch would have left the start after the end, so it was not applied. */
  rejected: boolean;
}

export const newPick = (startDate: CivilDate | null, endDate: CivilDate | null = null): VacationPick => ({
  startDate, endDate, editing: null, rejected: false,
});

/** What touching a day does in each step. It never changes both ends at once. */
export function touchDay(pick: VacationPick, date: CivilDate): VacationPick {
  const { startDate, endDate, editing } = pick;
  // A day before the start means the person is choosing the start again.
  if (startDate === null || (endDate === null && date < startDate)) return newPick(date);
  if (endDate === null) return newPick(startDate, date);
  if (editing === 'start') return date <= endDate ? newPick(date, endDate) : { ...pick, rejected: true };
  if (editing === 'end') return date >= startDate ? newPick(startDate, date) : { ...pick, rejected: true };
  if (startDate !== endDate && date === startDate) return { ...pick, editing: 'start' };
  if (startDate !== endDate && date === endDate) return { ...pick, editing: 'end' };
  // Any other day, or the only one of the range, does not say which end to change.
  return { ...pick, editing: 'choose' };
}

/** Undoes the last step. Null when there is nothing left to undo. */
export function stepBackPick({ startDate, endDate, editing }: VacationPick): VacationPick | null {
  if (editing !== null) return newPick(startDate, endDate);
  if (endDate !== null) return newPick(startDate);
  return startDate !== null ? newPick(null) : null;
}

export type PickMark = 'start' | 'end' | 'single' | 'middle';

export function pickMark(pick: VacationPick | null, date: CivilDate): PickMark | null {
  if (!pick || pick.startDate === null) return null;
  const { startDate, endDate } = pick;
  if (date === startDate) return date === endDate ? 'single' : 'start';
  if (endDate === null || date < startDate || date > endDate) return null;
  return date === endDate ? 'end' : 'middle';
}
