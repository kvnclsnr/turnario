import type { CivilDate } from './civilDate';
import type { DayState, ExtraEntry, Schedule } from './schedule';
import type { ShiftType } from './types';

/** An extra of the same type as the main shift of its day, or as another extra of that day. */
export interface RepeatedExtra {
  extraId: string;
  date: CivilDate;
  typeName: string;
}

type TypesById = ReadonlyMap<string, ShiftType>;

/**
 * Editing a type "from a date on" creates a new record that replaces the old one. For the
 * person both are the same shift, so they share this identity. Names and colors do not count.
 */
function identityOf(type: ShiftType, typesById: TypesById): string {
  const seen = new Set<string>();
  let current = type;
  while (current.replacedById !== null && !seen.has(current.id)) {
    seen.add(current.id);
    const next = typesById.get(current.replacedById);
    if (!next) break;
    current = next;
  }
  return current.id;
}

/** On vacation, or with no shift, there is nothing to repeat and any work shift can be added. */
export function repeatsPrimary(day: DayState, type: ShiftType, typesById: TypesById): boolean {
  const { primary } = day;
  if (primary.kind === 'vacation' || primary.kind === 'none') return false;
  return identityOf(primary.type, typesById) === identityOf(type, typesById);
}

/**
 * Whether the day has another extra of this type. `ownId` is the extra being edited, which is
 * not a copy of itself.
 */
export function repeatsExtra(day: DayState, type: ShiftType, typesById: TypesById, ownId: string | null = null): boolean {
  const identity = identityOf(type, typesById);
  return day.extras.some((entry) => entry.extra.id !== ownId && identityOf(entry.type, typesById) === identity);
}

/** The same, looking only at the extras that come before one. The first of them is not the repeated one. */
export function repeatsEarlierExtra(day: DayState, { extra, type }: ExtraEntry, typesById: TypesById): boolean {
  const earlier = day.extras.slice(0, day.extras.findIndex((entry) => entry.extra.id === extra.id));
  return repeatsExtra({ ...day, extras: earlier }, type, typesById);
}

/**
 * Whether a shift set by hand would say the same as the rotation. An exception that already
 * exists can be saved again: it is not a new one.
 */
export function repeatsRotation(day: DayState, type: ShiftType, typesById: TypesById): boolean {
  if (!day.rotationShift) return false;
  const identity = identityOf(type, typesById);
  if (day.manualType && identityOf(day.manualType, typesById) === identity) return false;
  return identityOf(day.rotationShift.type, typesById) === identity;
}

function collect({ data, typesById, dayAt }: Schedule, isRepeated: (day: DayState, entry: ExtraEntry) => boolean): RepeatedExtra[] {
  return data.extraShifts
    .flatMap((extra) => {
      const type = typesById.get(extra.typeId);
      return type && isRepeated(dayAt(extra.date), { extra, type })
        ? [{ extraId: extra.id, date: extra.date, typeName: type.name }]
        : [];
    })
    .toSorted((a, b) => (a.date < b.date ? -1 : 1));
}

const repeatsOfPrimary = (schedule: Schedule) =>
  collect(schedule, (day, { type }) => repeatsPrimary(day, type, schedule.typesById));

const repeatsOfExtras = (schedule: Schedule) =>
  collect(schedule, (day, entry) => repeatsEarlierExtra(day, entry, schedule.typesById));

/** Everything stored that breaks a rule, for the person to review. */
export function findRepeatedExtras(schedule: Schedule): RepeatedExtra[] {
  return collect(
    schedule,
    (day, entry) =>
      repeatsPrimary(day, entry.type, schedule.typesById) || repeatsEarlierExtra(day, entry, schedule.typesById),
  );
}

function onlyNew(before: RepeatedExtra[], after: RepeatedExtra[]): RepeatedExtra[] {
  const known = new Set(before.map((item) => item.extraId));
  return after.filter((item) => !known.has(item.extraId));
}

/** Only what a change causes. Repeats that were already stored never block anything. */
export function findNewRepeats(before: Schedule, after: Schedule): { primary: RepeatedExtra[]; extras: RepeatedExtra[] } {
  return {
    primary: onlyNew(repeatsOfPrimary(before), repeatsOfPrimary(after)),
    extras: onlyNew(repeatsOfExtras(before), repeatsOfExtras(after)),
  };
}
