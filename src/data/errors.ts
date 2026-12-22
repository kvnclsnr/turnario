import { RuleError, type RuleCode } from '@/domain/validation';
import { formatShortDate } from '@/lib/format';

const RULE_MESSAGES: Record<RuleCode, string> = {
  nameRequired: 'Escribe un nombre para este turno.',
  nameTaken: 'Ya tienes un turno con ese nombre. Usa otro para no confundirlos.',
  timesIncomplete: 'Completa la hora de inicio y la de fin, o quita el horario.',
  restUsedAsExtra: 'Este turno está puesto como adicional en algunos días, así que no puede pasar a descanso.',
  stepsRequired: 'Agrega al menos un turno a la rotación.',
  stepDaysInvalid: 'Revisa los días de cada turno. Pueden ser de 1 a 60.',
  endBeforeStart: 'La fecha final no puede ser anterior a la inicial.',
  rotationSameStart: 'Ya hay una rotación que empieza ese día. Edita esa o elige otra fecha.',
  vacationOverlap: 'Esas fechas se cruzan con otras vacaciones. Cambia el rango o edita las que ya tienes.',
  extraMustBeWork: 'Un turno adicional tiene que ser de trabajo.',
  extraRepeatsPrimary: 'Ese ya es tu turno principal de este día. Elige otro como adicional.',
  extraRepeatsExtra: 'Ese turno ya es un adicional de este día. Elige otro.',
  manualRepeatsRotation: 'Ese turno ya te toca por tu rotación. Elige otro.',
  lastType: 'Necesitas al menos un tipo de turno.',
  notFound: 'Ese registro ya no existe. Puede que lo hayas borrado en otra ventana.',
};

/** A problem already explained in words the person can act on. */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}

function errorNames(error: unknown): string[] {
  const names: string[] = [];
  let current: unknown = error;
  while (current instanceof Error && names.length < 5) {
    names.push(current.name);
    current = 'inner' in current ? current.inner : current.cause;
  }
  return names;
}

export function describeError(error: unknown): string {
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof RuleError) {
    if (error.code === 'vacationOverlap' && error.date) {
      return `Se cruzan con las vacaciones que empiezan el ${formatShortDate(error.date)}. Cambia el rango.`;
    }
    return RULE_MESSAGES[error.code];
  }
  if (errorNames(error).includes('QuotaExceededError')) {
    return 'No queda espacio en el dispositivo y el cambio no se guardó. Libera espacio e inténtalo otra vez.';
  }
  return 'No se pudo guardar el cambio. Tus datos siguen como estaban. Inténtalo otra vez.';
}
