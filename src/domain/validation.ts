import type { CivilDate } from './civilDate';
import { cycleLength } from './rotation';
import type { RepeatedExtra } from './repeats';
import type { Rotation, RotationDraft, ScheduleData, ShiftTypeDraft, Vacation } from './types';

export const MAX_STEP_DAYS = 60;
export const MAX_STEPS = 30;
export const MAX_NAME_LENGTH = 24;
export const MAX_SHORT_NAME_LENGTH = 7;

export type RuleCode =
  | 'nameRequired'
  | 'nameTaken'
  | 'timesIncomplete'
  | 'restUsedAsExtra'
  | 'stepsRequired'
  | 'stepDaysInvalid'
  | 'endBeforeStart'
  | 'rotationSameStart'
  | 'vacationOverlap'
  | 'extraMustBeWork'
  | 'extraRepeatsPrimary'
  | 'extraRepeatsExtra'
  | 'manualRepeatsRotation'
  | 'lastType'
  | 'notFound';

/** A rule of the product was not met. The interface turns the code into a message. */
export class RuleError extends Error {
  readonly code: RuleCode;
  readonly date: CivilDate | null;

  constructor(code: RuleCode, date: CivilDate | null = null) {
    super(code);
    this.name = 'RuleError';
    this.code = code;
    this.date = date;
  }
}

/** A change would leave extras equal to the main shift. The person decides before it is saved. */
export class RepeatedExtrasError extends RuleError {
  readonly extras: RepeatedExtra[];

  constructor(extras: RepeatedExtra[]) {
    super('extraRepeatsPrimary', extras[0]?.date ?? null);
    this.name = 'RepeatedExtrasError';
    this.extras = extras;
  }
}

export function assertShiftType(draft: ShiftTypeDraft, data: ScheduleData, id: string | null): void {
  const name = draft.name.trim();
  if (!name) throw new RuleError('nameRequired');
  const sameName = (other: string) => other.localeCompare(name, 'es', { sensitivity: 'accent' }) === 0;
  if (data.shiftTypes.some((type) => type.id !== id && !type.retired && sameName(type.name))) {
    throw new RuleError('nameTaken');
  }
  if ((draft.startTime === null) !== (draft.endTime === null)) throw new RuleError('timesIncomplete');
}

export function assertRotation(draft: RotationDraft, rotations: readonly Rotation[], id: string | null): void {
  if (draft.steps.length === 0) throw new RuleError('stepsRequired');
  const validDays = (days: number) => Number.isInteger(days) && days >= 1 && days <= MAX_STEP_DAYS;
  if (draft.steps.length > MAX_STEPS || !draft.steps.every((step) => validDays(step.days))) {
    throw new RuleError('stepDaysInvalid');
  }
  if (draft.startOffset < 0 || draft.startOffset >= cycleLength(draft.steps)) {
    throw new RuleError('stepDaysInvalid');
  }
  if (draft.manualEnd !== null && draft.manualEnd < draft.startDate) throw new RuleError('endBeforeStart');
  if (rotations.some((rotation) => rotation.id !== id && rotation.startDate === draft.startDate)) {
    throw new RuleError('rotationSameStart', draft.startDate);
  }
}

export function assertVacation(
  draft: Omit<Vacation, 'id'>,
  vacations: readonly Vacation[],
  id: string | null,
): void {
  if (draft.endDate < draft.startDate) throw new RuleError('endBeforeStart');
  const clash = vacations.find(
    (item) => item.id !== id && item.startDate <= draft.endDate && item.endDate >= draft.startDate,
  );
  if (clash) throw new RuleError('vacationOverlap', clash.startDate);
}
