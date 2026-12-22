import { IconArrowBackUp, IconDownload, IconUpload } from '@tabler/icons-react';
import { liveQuery } from 'dexie';
import { useEffect, useRef, useState } from 'react';

import { ActionRow } from '@/components/ActionRow';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { ErrorNote } from '@/components/Notes';
import { Reveal } from '@/components/Reveal';
import { createBackup, latestSafetyCopy, readBackupFile, restoreData, type Backup } from '@/data/backup';
import type { SafetyCopy } from '@/data/db';
import { describeError, UserFacingError } from '@/data/errors';
import { updatePreferences } from '@/data/repository';
import type { AppData } from '@/data/appData';
import { todayFrom } from '@/domain/civilDate';
import { saveFile } from '@/lib/files';
import { formatDateTime, plural } from '@/lib/format';
import { usePreferences } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useUiStore } from '@/state/uiStore';

import { SettingsSection } from './SettingsSection';

function summarize(data: AppData): string {
  return [
    plural(data.shiftTypes.filter((type) => !type.retired).length, 'tipo de turno', 'tipos de turno'),
    plural(data.rotations.length, 'rotación', 'rotaciones'),
    plural(data.vacations.length, 'periodo de vacaciones', 'periodos de vacaciones'),
    plural(data.manualShifts.length, 'turno puesto a mano', 'turnos puestos a mano'),
    plural(data.extraShifts.length, 'adicional', 'adicionales'),
  ].join(', ');
}

/** Undefined until it is known, so a copy that was already there does not look like a new one. */
function useSafetyCopy(): SafetyCopy | null | undefined {
  const [copy, setCopy] = useState<SafetyCopy | null>();
  useEffect(() => {
    const subscription = liveQuery(latestSafetyCopy).subscribe({ next: setCopy, error: () => setCopy(null) });
    return () => subscription.unsubscribe();
  }, []);
  return copy;
}

interface PendingRestore {
  title: string;
  createdAt: string;
  data: AppData;
}

export function BackupSection() {
  const { lastBackupAt } = usePreferences();
  const showToast = useUiStore((state) => state.showToast);
  const safetyCopy = useSafetyCopy();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingRestore | null>(null);

  const exportBackup = async () => {
    setBusy(true);
    setError(null);
    try {
      const backup = await createBackup();
      const result = await saveFile(`turnario-${todayFrom(new Date())}.json`, JSON.stringify(backup, null, 2));
      if (result !== 'cancelled') {
        // The file is already safe. Not being able to write down its date must not look like a failure.
        await updatePreferences({ lastBackupAt: backup.exportedAt }).catch(console.error);
        showToast({
          text: result === 'shared' ? 'Copia compartida' : 'Copia lista. Búscala en tus descargas',
          tone: 'success',
          undo: null,
        });
      }
    } catch (problem) {
      console.error(problem);
      setError('No se pudo crear la copia. Tus datos siguen intactos. Inténtalo otra vez.');
    }
    setBusy(false);
  };

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const backup: Backup = await readBackupFile(file);
      setPending({ title: '¿Restaurar esta copia?', createdAt: backup.exportedAt, data: backup.data });
    } catch (problem) {
      setError(problem instanceof UserFacingError ? problem.message : describeError(problem));
    }
  };

  return (
    <SettingsSection
      title='Copias de seguridad'
      note={
        lastBackupAt
          ? `Última copia: ${formatDateTime(lastBackupAt)}.`
          : 'Todavía no has guardado ninguna copia.'
      }
    >
      <ErrorNote message={error} />
      <ActionRow
        icon={IconDownload}
        label='Guardar una copia'
        detail='Crea un archivo con todos tus turnos'
        disabled={busy}
        onClick={() => void exportBackup()}
      />
      <div>
        <ActionRow
          icon={IconUpload}
          label='Restaurar una copia'
          detail='Elige un archivo que guardaste antes'
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        />
        <Reveal key={String(safetyCopy === undefined)}>
          {safetyCopy ? (
            <div className='pt-1'>
              <ActionRow
                icon={IconArrowBackUp}
                label='Volver a lo que tenías antes'
                detail={`Tus datos antes de restaurar, ${formatDateTime(safetyCopy.createdAt)}`}
                onClick={() =>
                  setPending({ title: '¿Volver a tus datos anteriores?', createdAt: safetyCopy.createdAt, data: safetyCopy.data })
                }
              />
            </div>
          ) : null}
        </Reveal>
      </div>
      <input
        ref={fileInput}
        type='file'
        accept='.json,application/json'
        hidden
        aria-label='Archivo de copia'
        onChange={(event) => {
          void chooseFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {pending ? (
        <ConfirmSheet
          title={pending.title}
          onClose={() => setPending(null)}
          actions={[
            {
              label: 'Reemplazar mis datos',
              variant: 'danger',
              run: () => perform(() => restoreData(pending.data), 'Datos restaurados'),
            },
          ]}
        >
          <p>
            Esta copia es del {formatDateTime(pending.createdAt)}. Tiene {summarize(pending.data)}.
          </p>
          <p>
            Va a reemplazar todo lo que tienes ahora en Turnario. Antes guardaremos lo actual en este dispositivo, por si
            quieres volver.
          </p>
        </ConfirmSheet>
      ) : null}
    </SettingsSection>
  );
}
