import { IconDeviceMobile, IconInfoCircle, IconMoon, IconPalette, IconSunHigh } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

import { navigate, ROUTES } from '@/app/router';
import { ActionRow } from '@/components/ActionRow';
import { Logo } from '@/components/Logo';
import { Page } from '@/components/Page';
import { Segmented } from '@/components/Segmented';
import { updatePreferences } from '@/data/repository';
import type { Preferences } from '@/data/appData';
import { isPersisted } from '@/lib/persistence';
import { usePreferences } from '@/state/dataStore';
import { performWithToast } from '@/state/perform';
import { useUiStore } from '@/state/uiStore';

import { BackupSection } from './BackupSection';
import { InstallSection } from './InstallSection';
import { RepeatedExtrasSection } from './RepeatedExtrasSection';
import { SettingsSection, SettingsText } from './SettingsSection';

const THEME_OPTIONS = [
  { value: 'system', label: 'Auto', icon: IconDeviceMobile },
  { value: 'light', label: 'Claro', icon: IconSunHigh },
  { value: 'dark', label: 'Oscuro', icon: IconMoon },
] as const;
const WEEK_OPTIONS = [
  { value: '1', label: 'Lunes' },
  { value: '0', label: 'Domingo' },
] as const;
const HOUR_OPTIONS = [
  { value: '12', label: '6:00\u00A0p.\u00A0m.' },
  { value: '24', label: '18:00' },
] as const;

export function SettingsScreen() {
  const { theme, weekStart, hourFormat } = usePreferences();
  const setWelcomeOpen = useUiStore((state) => state.setWelcomeOpen);
  const save = (changes: Partial<Preferences>) =>
    void performWithToast(() => updatePreferences(changes), 'Ajuste guardado');

  return (
    <Page title='Ajustes'>
      <RepeatedExtrasSection />
      <SettingsSection title='Personalizar'>
        <ActionRow
          icon={IconPalette}
          label='Turnos y vacaciones'
          detail='Personaliza nombres, horarios, colores e iconos'
          onClick={() => navigate(ROUTES.shiftTypes)}
        />
      </SettingsSection>

      <SettingsSection title='Apariencia'>
        <div className='grid grid-cols-1 gap-4 p-2'>
          <Segmented
            label='Tema'
            hint='Auto sigue el tema de tu teléfono.'
            value={theme}
            options={THEME_OPTIONS}
            onChange={(value) => save({ theme: value })}
          />
          <Segmented
            label='La semana empieza el'
            value={weekStart === 1 ? '1' : '0'}
            options={WEEK_OPTIONS}
            onChange={(value) => save({ weekStart: value === '1' ? 1 : 0 })}
          />
          <Segmented label='Formato de hora' value={hourFormat} options={HOUR_OPTIONS} onChange={(value) => save({ hourFormat: value })} />
        </div>
      </SettingsSection>

      <BackupSection />
      <InstallSection />
      <AboutData />

      <SettingsSection title='Ayuda'>
        <p className='flex items-center gap-3 px-2 py-1.5 text-sm text-muted'>
          <Logo small className='size-6 shrink-0' />
          Turnario {__APP_VERSION__}
        </p>
        <ActionRow icon={IconInfoCircle} label='Ver la bienvenida otra vez' onClick={() => setWelcomeOpen(true)} />
      </SettingsSection>
    </Page>
  );
}

function AboutData() {
  const [persisted, setPersisted] = useState(false);
  useEffect(() => {
    void isPersisted().then(setPersisted);
  }, []);
  return (
    <SettingsSection title='Dónde están tus datos'>
      <SettingsText>
        Tus turnos se guardan en este dispositivo. Para no perderlos si cambias de teléfono o borras los datos de la
        aplicación, guarda una copia de seguridad de vez en cuando.
      </SettingsText>
      <SettingsText>
        {persisted
          ? 'Tu navegador aceptó conservarlos aunque quede poco espacio.'
          : 'El navegador también podría eliminarlos si queda poco espacio en el dispositivo.'}
      </SettingsText>
    </SettingsSection>
  );
}
