import { z } from 'zod';

import { isCivilDate } from '@/domain/civilDate';
import { cycleLength, resolveRotations } from '@/domain/rotation';
import { SHIFT_COLORS, SHIFT_ICONS } from '@/domain/types';
import { MAX_NAME_LENGTH, MAX_SHORT_NAME_LENGTH, MAX_STEP_DAYS, MAX_STEPS } from '@/domain/validation';

import { DEFAULT_PREFERENCES, type AppData, type Preferences } from './appData';

const id = z.string().min(1).max(64);
const civilDate = z.string().refine(isCivilDate, 'Fecha no válida');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const order = z.number().int().nonnegative();

const shiftTypeSchema = z
  .strictObject({
    id,
    name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
    shortName: z.string().trim().min(1).max(MAX_SHORT_NAME_LENGTH).nullable(),
    color: z.enum(SHIFT_COLORS),
    icon: z.enum(SHIFT_ICONS),
    kind: z.enum(['work', 'rest']),
    startTime: time.nullable(),
    endTime: time.nullable(),
    order,
    retired: z.boolean(),
    replacedById: id.nullable(),
  })
  .refine((type) => (type.startTime === null) === (type.endTime === null), 'Horario incompleto');

const rotationSchema = z
  .strictObject({
    id,
    startDate: civilDate,
    steps: z
      .array(z.strictObject({ typeId: id, days: z.number().int().min(1).max(MAX_STEP_DAYS) }))
      .min(1)
      .max(MAX_STEPS),
    startOffset: z.number().int().nonnegative(),
    manualEnd: civilDate.nullable(),
  })
  .refine((rotation) => rotation.startOffset < cycleLength(rotation.steps), 'Inicio fuera de la secuencia')
  .refine((rotation) => rotation.manualEnd === null || rotation.manualEnd >= rotation.startDate, 'Fin antes del inicio');

const vacationSchema = z
  .strictObject({ id, startDate: civilDate, endDate: civilDate })
  .refine((vacation) => vacation.endDate >= vacation.startDate, 'Fin antes del inicio');

const manualShiftSchema = z.strictObject({ date: civilDate, typeId: id });
const extraShiftSchema = z.strictObject({ id, date: civilDate, typeId: id, order });

const preferencesSchema: z.ZodType<Preferences> = z.strictObject({
  theme: z.enum(['system', 'light', 'dark']),
  weekStart: z.union([z.literal(0), z.literal(1)]),
  hourFormat: z.enum(['12', '24']),
  welcomeDone: z.boolean(),
  lastBackupAt: z.iso.datetime().nullable(),
  // Copies made before these existed do not carry them.
  vacationColor: z.enum(SHIFT_COLORS).default(DEFAULT_PREFERENCES.vacationColor),
  vacationIcon: z.enum(SHIFT_ICONS).default(DEFAULT_PREFERENCES.vacationIcon),
});

function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

/** The whole set of data, including the rules that relate one record to another. */
export const appDataSchema: z.ZodType<AppData> = z
  .strictObject({
    shiftTypes: z.array(shiftTypeSchema).min(1).max(500),
    rotations: z.array(rotationSchema).max(5000),
    vacations: z.array(vacationSchema).max(5000),
    manualShifts: z.array(manualShiftSchema).max(50_000),
    extraShifts: z.array(extraShiftSchema).max(50_000),
    preferences: preferencesSchema,
  })
  .superRefine((data, context) => {
    const fail = (message: string) => context.addIssue({ code: 'custom', message });
    const types = new Map(data.shiftTypes.map((type) => [type.id, type]));

    for (const list of [data.shiftTypes, data.rotations, data.vacations, data.extraShifts]) {
      if (hasDuplicates(list.map((item) => item.id))) fail('Hay registros repetidos');
    }
    if (hasDuplicates(data.manualShifts.map((item) => item.date))) fail('Hay dos turnos manuales el mismo día');
    if (hasDuplicates(data.rotations.map((item) => item.startDate))) fail('Dos rotaciones empiezan el mismo día');

    const usedTypes = [
      ...data.rotations.flatMap((rotation) => rotation.steps.map((step) => step.typeId)),
      ...data.manualShifts.map((item) => item.typeId),
      ...data.extraShifts.map((item) => item.typeId),
      ...data.shiftTypes.flatMap((type) => type.replacedById ?? []),
    ];
    if (usedTypes.some((typeId) => !types.has(typeId))) fail('Hay turnos con un tipo que no existe');
    if (data.extraShifts.some((item) => types.get(item.typeId)?.kind === 'rest')) {
      fail('Hay un descanso guardado como adicional');
    }

    // Extras equal to the main shift or to each other are not an error here: older data can have them, and they
    // are kept and shown to the person instead of rejecting the whole copy.

    const vacations = data.vacations.toSorted((a, b) => (a.startDate < b.startDate ? -1 : 1));
    if (vacations.some((item, index) => index > 0 && item.startDate <= (vacations[index - 1]?.endDate ?? ''))) {
      fail('Hay vacaciones que se cruzan');
    }

    const resolved = resolveRotations(data.rotations, data.vacations);
    const overlaps = resolved.some(({ endDate }, index) => {
      const next = resolved[index + 1];
      return next !== undefined && (endDate === null || endDate >= next.rotation.startDate);
    });
    if (overlaps) fail('Hay rotaciones que se cruzan');
  });
