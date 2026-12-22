import { IconAlertTriangle } from '@tabler/icons-react';
import { useMemo } from 'react';

import { navigate, ROUTES } from '@/app/router';
import { ActionRow } from '@/components/ActionRow';
import type { CivilDate } from '@/domain/civilDate';
import { monthIndexOf } from '@/domain/monthGrid';
import { findRepeatedExtras } from '@/domain/repeats';
import { capitalize, formatFullDate } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { SettingsSection, SettingsText } from './SettingsSection';

const LISTED = 5;

/** Days saved before repeats were avoided. They are kept, and this is how to find them. */
export function RepeatedExtrasSection() {
  const schedule = useSchedule();
  const repeated = useMemo(() => findRepeatedExtras(schedule), [schedule]);
  if (repeated.length === 0) return null;

  const open = (date: CivilDate) => {
    navigate(ROUTES.calendar);
    const ui = useUiStore.getState();
    ui.setMonth(monthIndexOf(date));
    ui.selectDate(date);
    ui.openSheet({ type: 'day', date });
  };

  return (
    <SettingsSection title='Adicionales por revisar'>
      <SettingsText>
        Estos días tienen un adicional igual al turno principal o a otro adicional. Siguen guardados: ábrelos para cambiarlo o quitarlo.
      </SettingsText>
      {repeated.slice(0, LISTED).map((extra) => (
        <ActionRow
          key={extra.extraId}
          icon={IconAlertTriangle}
          label={capitalize(formatFullDate(extra.date))}
          detail={`${extra.typeName} está repetido`}
          onClick={() => open(extra.date)}
        />
      ))}
      {repeated.length > LISTED ? (
        <SettingsText>Hay {repeated.length - LISTED} más. Aparecerán aquí al resolver estos.</SettingsText>
      ) : null}
    </SettingsSection>
  );
}
