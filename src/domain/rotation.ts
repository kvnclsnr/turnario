import { addDays, daysBetween, minDate, type CivilDate } from './civilDate';
import type { Rotation, RotationStep, Vacation } from './types';

export type RotationEndReason = 'manual' | 'nextRotation' | 'vacation';
export type RotationStatus = 'current' | 'upcoming' | 'past';

export interface ResolvedRotation {
  rotation: Rotation;
  /** Last day it applies, inclusive. Null means it never ends. */
  endDate: CivilDate | null;
  endReason: RotationEndReason | null;
}

export interface SequencePosition {
  /** Index from 0 inside the whole cycle. */
  cycleIndex: number;
  stepIndex: number;
  typeId: string;
  /** From 1: which day of this step it is. */
  dayInStep: number;
  stepDays: number;
}

export function cycleLength(steps: readonly RotationStep[]): number {
  return steps.reduce((total, step) => total + step.days, 0);
}

export function positionAt(steps: readonly RotationStep[], cycleIndex: number): SequencePosition {
  let remaining = cycleIndex;
  for (const [stepIndex, step] of steps.entries()) {
    if (remaining < step.days) {
      return { cycleIndex, stepIndex, typeId: step.typeId, dayInStep: remaining + 1, stepDays: step.days };
    }
    remaining -= step.days;
  }
  throw new RangeError('Cycle index is outside the sequence');
}

/** Index inside the cycle for any date, ignoring where the rotation starts or ends. */
export function cycleIndexOn(
  rotation: Pick<Rotation, 'startDate' | 'startOffset' | 'steps'>,
  date: CivilDate,
): number {
  const length = cycleLength(rotation.steps);
  const raw = (rotation.startOffset + daysBetween(rotation.startDate, date)) % length;
  return raw < 0 ? raw + length : raw;
}

/**
 * When a rotation starts right after some vacations, the previous one ends the day
 * before those vacations. Walks back through adjacent periods.
 */
function vacationStartBefore(nextStart: CivilDate, vacations: readonly Vacation[]): CivilDate | null {
  let boundary = nextStart;
  let found = true;
  while (found) {
    const lastDay = addDays(boundary, -1);
    const adjacent = vacations.find((vacation) => vacation.endDate === lastDay);
    found = adjacent !== undefined;
    if (adjacent) boundary = adjacent.startDate;
  }
  return boundary === nextStart ? null : boundary;
}

/**
 * Works out the real end of every rotation. A later rotation always cuts the previous
 * one, so two can never overlap. Because these ends are derived, editing or deleting a
 * rotation or a vacation recalculates them, while manual ends stay untouched.
 */
export function resolveRotations(
  rotations: readonly Rotation[],
  vacations: readonly Vacation[],
): ResolvedRotation[] {
  const sorted = rotations.toSorted((a, b) => (a.startDate < b.startDate ? -1 : 1));
  return sorted.map((rotation, index) => {
    const next = sorted[index + 1];
    let limit: CivilDate | null = null;
    let limitReason: RotationEndReason = 'nextRotation';

    if (next) {
      limit = addDays(next.startDate, -1);
      const vacationStart = vacationStartBefore(next.startDate, vacations);
      if (vacationStart !== null && vacationStart > rotation.startDate) {
        limit = addDays(vacationStart, -1);
        limitReason = 'vacation';
      }
    }

    const { manualEnd } = rotation;
    if (limit === null) return { rotation, endDate: manualEnd, endReason: manualEnd ? 'manual' : null };
    if (manualEnd !== null && manualEnd <= limit) return { rotation, endDate: manualEnd, endReason: 'manual' };
    return { rotation, endDate: limit, endReason: limitReason };
  });
}

export function rotationCovers(resolved: ResolvedRotation, date: CivilDate): boolean {
  return date >= resolved.rotation.startDate && (resolved.endDate === null || date <= resolved.endDate);
}

export function rotationStatus(resolved: ResolvedRotation, today: CivilDate): RotationStatus {
  if (resolved.rotation.startDate > today) return 'upcoming';
  return rotationCovers(resolved, today) ? 'current' : 'past';
}

/**
 * Splits a rotation so a new version applies from `date` on. The new part keeps the
 * position the sequence would have had that day.
 */
export function continueFrom<T extends Pick<Rotation, 'startDate' | 'startOffset' | 'steps'>>(
  rotation: T,
  date: CivilDate,
): T {
  if (date <= rotation.startDate) return rotation;
  return { ...rotation, startDate: date, startOffset: cycleIndexOn(rotation, date) };
}

export function earliestStart(rotations: readonly Rotation[]): CivilDate | null {
  return rotations.reduce<CivilDate | null>(
    (first, { startDate }) => (first === null ? startDate : minDate(first, startDate)),
    null,
  );
}
