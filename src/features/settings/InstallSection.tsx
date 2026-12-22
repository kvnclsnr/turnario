import { IconDeviceMobileDown } from '@tabler/icons-react';

import { ActionRow } from '@/components/ActionRow';
import { useInstallStore } from '@/state/installStore';

import { SettingsSection, SettingsText } from './SettingsSection';

export function InstallSection() {
  const { installed, promptEvent, install } = useInstallStore();
  if (installed) {
    return (
      <SettingsSection title='Aplicación instalada'>
        <SettingsText>Ya puedes abrir Turnario desde tu pantalla de inicio y consultar tus turnos sin conexión.</SettingsText>
      </SettingsSection>
    );
  }
  return (
    <SettingsSection title='Instalar en el teléfono'>
      <SettingsText>
        Abre Turnario desde tu pantalla de inicio y consulta tus turnos sin conexión después de la primera carga.
      </SettingsText>
      {promptEvent ? (
        <ActionRow icon={IconDeviceMobileDown} label='Instalar Turnario' onClick={() => void install()} />
      ) : (
        <SettingsText>
          En Android, abre el menú del navegador y elige la opción para instalar la aplicación. En iPhone, abre el menú
          Compartir de Safari y elige «Agregar a inicio».
        </SettingsText>
      )}
    </SettingsSection>
  );
}
