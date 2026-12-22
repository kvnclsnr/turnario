import type { CivilDate } from './civilDate';
import {
  cycleIndexOn, positionAt, resolveRotations, rotationCovers,
  type ResolvedRotation, type SequencePosition,
} from './rotation';
import type { ExtraShift, ScheduleData, ShiftType, Vacation } from './types';

export interface RotationShift {
  resolved: ResolvedRotation;
  position: SequencePosition;
  type: ShiftType;
}

/** Main state of a day, in priority order. */
export type PrimaryState =
  | { kind: 'vacation'; vacation: Vacation }
  | { kind: 'manual'; type: ShiftType }
  | { kind: 'rotation'; type: ShiftType }
  | { kind: 'none' };

export interface ExtraEntry {
  extra: ExtraShift;
  type: ShiftType;
}

export interface DayState {
  date: CivilDate;
  primary: PrimaryState;
  /** Kept even when a vacation hides it, so nothing looks lost. */
  manualType: ShiftType | null;
  /** What the rotation says for this day, even when something hides it. */
  rotationShift: RotationShift | null;
  extras: ExtraEntry[];
  rotationStarts: boolean;
  rotationEnds: boolean;
}

export interface Schedule {
  data: ScheduleData;
  rotations: ResolvedRotation[];
  typesById: ReadonlyMap<string, ShiftType>;
  dayAt(date: CivilDate): DayState;
}

/** Indexes the data once. Each day is then calculated on demand, for any date. */
export function createSchedule(data: ScheduleData): Schedule {
  const typesById = new Map(data.shiftTypes.map((type) => [type.id, type]));
  const manualByDate = new Map(data.manualShifts.map((manual) => [manual.date, manual.typeId]));
  const rotations = resolveRotations(data.rotations, data.vacations);
  const extrasByDate = new Map<CivilDate, ExtraEntry[]>();

  for (const extra of data.extraShifts.toSorted((a, b) => a.order - b.order)) {
    const type = typesById.get(extra.typeId);
    if (!type) continue;
    const entries = extrasByDate.get(extra.date);
    if (entries) entries.push({ extra, type });
    else extrasByDate.set(extra.date, [{ extra, type }]);
  }

  function rotationShiftAt(date: CivilDate): RotationShift | null {
    const resolved = rotations.findLast((item) => item.rotation.startDate <= date);
    if (!resolved || !rotationCovers(resolved, date)) return null;
    const { rotation } = resolved;
    const position = positionAt(rotation.steps, cycleIndexOn(rotation, date));
    const type = typesById.get(position.typeId);
    return type ? { resolved, position, type } : null;
  }

  function dayAt(date: CivilDate): DayState {
    const rotationShift = rotationShiftAt(date);
    const manualTypeId = manualByDate.get(date);
    const manualType = (manualTypeId !== undefined && typesById.get(manualTypeId)) || null;
    const vacation = data.vacations.find((item) => date >= item.startDate && date <= item.endDate);

    let primary: PrimaryState = { kind: 'none' };
    if (vacation) primary = { kind: 'vacation', vacation };
    else if (manualType) primary = { kind: 'manual', type: manualType };
    else if (rotationShift) primary = { kind: 'rotation', type: rotationShift.type };

    return {
      date,
      primary,
      manualType,
      rotationShift,
      extras: extrasByDate.get(date) ?? [],
      rotationStarts: rotationShift?.resolved.rotation.startDate === date,
      rotationEnds: rotationShift?.resolved.endDate === date,
    };
  }

  return { data, rotations, typesById, dayAt };
}
