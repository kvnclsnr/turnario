import type { Rotation, ScheduleData, ShiftType } from './types';

export function shiftType(id: string, changes: Partial<ShiftType> = {}): ShiftType {
  return {
    id, name: id, shortName: null, color: 'amber', icon: 'sun', kind: 'work', startTime: null, endTime: null,
    order: 0, retired: false, replacedById: null, ...changes,
  };
}

export function rotation(id: string, startDate: string, pattern: [string, number][], changes: Partial<Rotation> = {}): Rotation {
  return {
    id, startDate, steps: pattern.map(([typeId, days]) => ({ typeId, days })), startOffset: 0, manualEnd: null, ...changes,
  };
}

export const DAY_NIGHT_REST: [string, number][] = [['Día', 1], ['Noche', 1], ['Libre', 1]];

export function scheduleData(changes: Partial<ScheduleData> = {}): ScheduleData {
  return {
    shiftTypes: [
      shiftType('Día'),
      shiftType('Noche'),
      shiftType('Libre', { kind: 'rest' }),
      shiftType('Mañana'),
      shiftType('Tarde'),
    ],
    rotations: [], vacations: [], manualShifts: [], extraShifts: [], ...changes,
  };
}
