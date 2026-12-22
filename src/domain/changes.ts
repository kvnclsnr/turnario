import { addDays, daysBetween, type CivilDate } from './civilDate';
import { continueFrom, earliestStart, resolveRotations, rotationCovers } from './rotation';
import { createSchedule } from './schedule';
import type { Rotation, RotationDraft, ScheduleData, ShiftType, ShiftTypeDraft } from './types';

/** Far enough for a working life, and still instant to compare. */
const MAX_PAST_DAYS = 366 * 40;

/**
 * Days before today that already had a shift from a rotation and would show something
 * else after a change. Lets the interface warn before touching history.
 */
export function countChangedPastDays(before: ScheduleData, after: ScheduleData, today: CivilDate): number {
  const first = earliestStart(before.rotations);
  if (first === null || first >= today) return 0;
  const current = createSchedule(before);
  const changed = createSchedule(after);
  const total = Math.min(daysBetween(first, today), MAX_PAST_DAYS);
  let count = 0;
  for (let offset = 1; offset <= total; offset += 1) {
    const date = addDays(today, -offset);
    const old = current.dayAt(date).rotationShift;
    if (!old) continue;
    const next = changed.dayAt(date);
    // Vacations and shifts set by hand hide the rotation, so a change underneath them is not visible.
    const hidden = next.primary.kind === 'vacation' || next.primary.kind === 'manual';
    if (!hidden && old.type.id !== next.rotationShift?.type.id) count += 1;
  }
  return count;
}

export function withRotation(data: ScheduleData, rotation: Rotation): ScheduleData {
  return { ...data, rotations: [...data.rotations.filter((item) => item.id !== rotation.id), rotation] };
}

export function withoutRotation(data: ScheduleData, id: string): ScheduleData {
  return { ...data, rotations: data.rotations.filter((item) => item.id !== id) };
}

/**
 * Applies an edited rotation only from `date` on. The original keeps its days and is
 * cut automatically by the new one. Returns the rotations to store.
 */
export function applyRotationFrom(
  original: Rotation,
  draft: RotationDraft,
  date: CivilDate,
  newId: string,
): Rotation[] {
  if (date <= original.startDate) return [{ ...draft, id: original.id }];
  return [original, { ...continueFrom(draft, date), id: newId }];
}

/** Changes that alter what a past day says. Color and icon are only presentation. */
export function changesMeaning(type: ShiftType, draft: ShiftTypeDraft): boolean {
  return (
    type.name !== draft.name.trim() ||
    type.kind !== draft.kind ||
    type.startTime !== draft.startTime ||
    type.endTime !== draft.endTime
  );
}

export interface ShiftTypeUsage {
  rotations: number;
  /** Rotations that still apply today or later. */
  activeRotations: number;
  manualShifts: number;
  extraShifts: number;
  /** Whether any day before today shows this type. */
  inPast: boolean;
  total: number;
}

export function shiftTypeUsage(data: ScheduleData, typeId: string, today: CivilDate): ShiftTypeUsage {
  const using = resolveRotations(data.rotations, data.vacations).filter(({ rotation }) =>
    rotation.steps.some((step) => step.typeId === typeId),
  );
  const manual = data.manualShifts.filter((item) => item.typeId === typeId);
  const extra = data.extraShifts.filter((item) => item.typeId === typeId);
  return {
    rotations: using.length,
    activeRotations: using.filter(({ endDate }) => endDate === null || endDate >= today).length,
    manualShifts: manual.length,
    extraShifts: extra.length,
    inPast:
      using.some(({ rotation }) => rotation.startDate < today) ||
      [...manual, ...extra].some((item) => item.date < today),
    total: using.length + manual.length + extra.length,
  };
}

/**
 * Gives a type a new definition from `date` on, keeping the old one for earlier days.
 * Rotations that cross the date are split and keep their place in the sequence.
 */
export function replaceShiftTypeFrom(
  data: ScheduleData,
  typeId: string,
  replacement: ShiftType,
  date: CivilDate,
  createId: () => string,
): ScheduleData {
  const swap = (id: string) => (id === typeId ? replacement.id : id);
  const swapSteps = (rotation: Rotation): Rotation => ({
    ...rotation,
    steps: rotation.steps.map((step) => ({ ...step, typeId: swap(step.typeId) })),
  });

  const rotations = resolveRotations(data.rotations, data.vacations).flatMap((resolved) => {
    const { rotation } = resolved;
    if (!rotation.steps.some((step) => step.typeId === typeId)) return [rotation];
    if (rotation.startDate >= date) return [swapSteps(rotation)];
    if (!rotationCovers(resolved, date)) return [rotation];
    return [rotation, { ...swapSteps(continueFrom(rotation, date)), id: createId() }];
  });

  return {
    ...data,
    shiftTypes: [
      ...data.shiftTypes.map((type) =>
        type.id === typeId ? { ...type, retired: true, replacedById: replacement.id } : type,
      ),
      replacement,
    ],
    rotations,
    manualShifts: data.manualShifts.map((item) =>
      item.date >= date ? { ...item, typeId: swap(item.typeId) } : item,
    ),
    extraShifts: data.extraShifts.map((item) =>
      item.date >= date ? { ...item, typeId: swap(item.typeId) } : item,
    ),
  };
}
