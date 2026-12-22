import { useState } from 'react';

import { Button } from '@/components/Button';
import { ErrorNote } from '@/components/Notes';
import { Sheet, useSheetClose } from '@/components/Sheet';
import { updatePreferences } from '@/data/repository';
import type { VacationLook } from '@/domain/types';
import { useAvailableTypes, useVacationLook } from '@/state/dataStore';
import { perform } from '@/state/perform';

import { VACATION_LABEL, VACATION_SHORT_LABEL } from '../calendar/dayDescription';
import { ColorPicker, IconPicker } from './AppearancePickers';
import { LookPreview } from './TypePreview';

export function VacationLookSheet({ onClose }: { onClose: () => void }) {
  const [initial] = useState(useVacationLook());
  const [look, setLook] = useState(initial);
  const types = useAvailableTypes();
  return (
    <Sheet
      title='Apariencia de vacaciones'
      onClose={onClose}
      dirty={look.color !== initial.color || look.icon !== initial.icon}
      footer={<SaveLook look={look} />}
    >
      <div className='grid grid-cols-1 gap-6'>
        <LookPreview {...look} name={VACATION_LABEL} cellName={VACATION_SHORT_LABEL} detail='Así se verán en el calendario' />
        <ColorPicker value={look.color} others={types} onChange={(color) => setLook({ ...look, color })} />
        <IconPicker value={look.icon} onChange={(icon) => setLook({ ...look, icon })} />
      </div>
    </Sheet>
  );
}

function SaveLook({ look }: { look: VacationLook }) {
  const close = useSheetClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const problem = await perform(
      () => updatePreferences({ vacationColor: look.color, vacationIcon: look.icon }),
      'Apariencia guardada',
    );
    setBusy(false);
    setError(problem);
    if (problem === null) close();
  };
  return (
    <div className='grid grid-cols-1 gap-2'>
      <ErrorNote message={error} />
      <Button variant='primary' wide disabled={busy} onClick={() => void save()}>
        Guardar apariencia
      </Button>
    </div>
  );
}
