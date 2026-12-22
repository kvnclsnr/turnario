import { useState } from 'react';

import { Button } from '@/components/Button';
import { ConfirmSheet, type ConfirmAction } from '@/components/ConfirmSheet';
import { TextField } from '@/components/Fields';
import { ErrorNote } from '@/components/Notes';
import { Reveal } from '@/components/Reveal';
import { Segmented } from '@/components/Segmented';
import { Sheet, useSheetClose } from '@/components/Sheet';
import { describeError } from '@/data/errors';
import { addShiftType, updateShiftType } from '@/data/repository';
import type { CivilDate } from '@/domain/civilDate';
import { changesMeaning, shiftTypeUsage } from '@/domain/changes';
import type { ShiftType, ShiftTypeDraft } from '@/domain/types';
import { assertShiftType, MAX_NAME_LENGTH, MAX_SHORT_NAME_LENGTH } from '@/domain/validation';
import { useAvailableTypes, useSchedule, useVacationLook } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useToday } from '@/state/useToday';

import { VACATION_LABEL } from '../calendar/dayDescription';
import { ColorPicker, IconPicker } from './AppearancePickers';
import { HoursField } from './HoursField';
import { RemoveTypeSheet } from './RemoveTypeSheet';
import { TypePreview } from './TypePreview';

const KIND_OPTIONS = [
  { value: 'work', label: 'Trabajo' },
  { value: 'rest', label: 'Descanso' },
] as const;

const EMPTY_DRAFT: ShiftTypeDraft = {
  name: '', shortName: null, color: 'coral', icon: 'clock', kind: 'work', startTime: null, endTime: null,
};

function draftFrom(type: ShiftType): ShiftTypeDraft {
  const { name, shortName, color, icon, kind, startTime, endTime } = type;
  return { name, shortName, color, icon, kind, startTime, endTime };
}

export function ShiftTypeSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { typesById } = useSchedule();
  const available = useAvailableTypes();
  const [current] = useState(() => (id === null ? null : (typesById.get(id) ?? null)));
  const [initial] = useState<ShiftTypeDraft>(() => (current ? draftFrom(current) : EMPTY_DRAFT));
  const [draft, setDraft] = useState(initial);
  const update = (changes: Partial<ShiftTypeDraft>) => setDraft((previous) => ({ ...previous, ...changes }));
  const { color: vacationColor } = useVacationLook();
  const others = [...available.filter((type) => type.id !== id), { name: VACATION_LABEL, color: vacationColor }];

  return (
    <Sheet
      title={current ? 'Editar turno' : 'Nuevo turno'}
      onClose={onClose}
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      footer={<SaveType draft={draft} current={current} />}
    >
      <div className='grid grid-cols-1 gap-6'>
        <TypePreview draft={draft} />
        <div>
          <TextField
            label='Nombre'
            value={draft.name}
            maxLength={MAX_NAME_LENGTH}
            placeholder='Por ejemplo, Tarde'
            autoComplete='off'
            enterKeyHint='done'
            onChange={(event) => update({ name: event.target.value })}
          />
          <Reveal>
            {draft.name.trim().length > MAX_SHORT_NAME_LENGTH || draft.shortName !== null ? (
              <div className='pt-6'>
                <TextField
                  label='Nombre corto para el calendario'
                  hint='Opcional. Úsalo si el nombre completo no cabe en la casilla.'
                  value={draft.shortName ?? ''}
                  maxLength={MAX_SHORT_NAME_LENGTH}
                  autoComplete='off'
                  onChange={(event) => update({ shortName: event.target.value || null })}
                />
              </div>
            ) : null}
          </Reveal>
        </div>
        <Segmented label='Este turno es de' value={draft.kind} options={KIND_OPTIONS} onChange={(kind) => update({ kind })} />
        <HoursField startTime={draft.startTime} endTime={draft.endTime} onChange={update} />
        <ColorPicker value={draft.color} others={others} onChange={(color) => update({ color })} />
        <IconPicker value={draft.icon} onChange={(icon) => update({ icon })} />
      </div>
    </Sheet>
  );
}

function SaveType({ draft, current }: { draft: ShiftTypeDraft; current: ShiftType | null }) {
  const close = useSheetClose();
  const { data } = useSchedule();
  const today = useToday();
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);

  const store = async (from: CivilDate | null) => {
    setBusy(true);
    const problem = await perform(
      () => (current ? updateShiftType(current.id, draft, from) : addShiftType(draft)),
      'Turno guardado',
    );
    setBusy(false);
    return problem;
  };

  const submit = async () => {
    try {
      assertShiftType(draft, data, current?.id ?? null);
    } catch (problem) {
      setError(describeError(problem));
      return;
    }
    if (current && changesMeaning(current, draft) && shiftTypeUsage(data, current.id, today).inPast) {
      setAsking(true);
      return;
    }
    const problem = await store(null);
    setError(problem);
    if (problem === null) close();
  };

  const actions: ConfirmAction[] = [
    { label: 'Solo desde hoy', variant: 'primary', run: () => store(today) },
    { label: 'En todos los días, también los pasados', variant: 'secondary', run: () => store(null) },
  ];

  return (
    <div className='grid grid-cols-1 gap-2'>
      <ErrorNote message={error} />
      <Button variant='primary' wide disabled={busy} onClick={() => void submit()}>
        Guardar turno
      </Button>
      {current && !current.retired ? (
        <Button variant='quiet' wide disabled={busy} onClick={() => setRemoving(true)}>
          Quitar este turno
        </Button>
      ) : null}
      {asking ? (
        <ConfirmSheet
          title='¿Desde cuándo aplica el cambio?'
          actions={actions}
          onClose={() => setAsking(false)}
          onDone={() => close()}
        >
          <p>
            Ya tienes días pasados con este turno. Si lo cambias solo desde hoy, tu historial se queda como estaba, con el
            nombre y el horario anteriores.
          </p>
        </ConfirmSheet>
      ) : null}
      {removing && current ? (
        <RemoveTypeSheet type={current} onClose={() => setRemoving(false)} onDone={() => close()} />
      ) : null}
    </div>
  );
}
