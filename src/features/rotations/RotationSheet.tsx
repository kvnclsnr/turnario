import { useState } from 'react';

import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { FieldGroup } from '@/components/Fields';
import { ErrorNote, InfoNote } from '@/components/Notes';
import { Reveal } from '@/components/Reveal';
import { Segmented } from '@/components/Segmented';
import { SelectField } from '@/components/SelectField';
import { Sheet, useSheetClose } from '@/components/Sheet';
import { describeError } from '@/data/errors';
import { addRotation, updateRotation } from '@/data/repository';
import { addDays, type CivilDate } from '@/domain/civilDate';
import { countChangedPastDays, withRotation } from '@/domain/changes';
import { cycleLength, positionAt, resolveRotations } from '@/domain/rotation';
import type { RotationDraft, ScheduleData, ShiftType } from '@/domain/types';
import { assertRotation } from '@/domain/validation';
import { formatShortDate } from '@/lib/format';
import { useAvailableTypes, useSchedule } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useUiStore } from '@/state/uiStore';
import { useToday } from '@/state/useToday';

import { PastChangeSheet } from './PastChangeSheet';
import { RotationPreview } from './RotationPreview';
import { StepsEditor } from './StepsEditor';
import { useRotationForm } from './useRotationForm';

const DRAFT_ID = 'draft';
const END_OPTIONS = [
  { value: 'never', label: 'Sin fecha de fin' },
  { value: 'date', label: 'En una fecha' },
] as const;

interface RotationSheetProps {
  id: string | null;
  startDate: CivilDate;
  onClose: () => void;
}

export function RotationSheet({ id, startDate, onClose }: RotationSheetProps) {
  const { rotations, typesById, data } = useSchedule();
  const types = useAvailableTypes();
  const [editing] = useState(() => rotations.find((item) => item.rotation.id === id) ?? null);
  const { form, draft, dirty, update, setRows } = useRotationForm(editing?.rotation ?? null, startDate);
  const hasSteps = draft.steps.length > 0;

  return (
    <Sheet
      title={editing ? 'Editar rotación' : 'Nueva rotación'}
      onClose={onClose}
      dirty={dirty}
      footer={<SaveRotation draft={draft} id={id} />}
    >
      <div className='grid grid-cols-1 gap-6'>
        <DateField label='Empieza el' value={form.startDate} onChange={(date) => update({ startDate: date })} />

        <div>
          <FieldGroup title='Orden de los turnos'>
            <StepsEditor rows={form.rows} types={types} typesById={typesById} onChange={setRows} />
          </FieldGroup>
          <Reveal>
            {hasSteps ? (
              <div className='pt-6'>
                <FieldGroup title='Así quedará' hint='Tus primeras dos semanas'>
                  <div>
                    <RotationPreview draft={draft} typesById={typesById} />
                    <Reveal>
                      {cycleLength(draft.steps) > 1 ? (
                        <div className='pt-2'>
                          <OffsetField draft={draft} typesById={typesById} onChange={(startOffset) => update({ startOffset })} />
                        </div>
                      ) : null}
                    </Reveal>
                  </div>
                </FieldGroup>
              </div>
            ) : null}
          </Reveal>
        </div>

        <div>
          <Segmented
            label='¿Cuándo termina?'
            value={form.manualEnd === null ? 'never' : 'date'}
            options={END_OPTIONS}
            onChange={(value) => update({ manualEnd: value === 'never' ? null : addDays(form.startDate, 30) })}
          />
          <Reveal>
            {form.manualEnd !== null ? (
              <div className='pt-3'>
                <DateField
                  label='Último día'
                  value={form.manualEnd}
                  min={form.startDate}
                  onChange={(date) => update({ manualEnd: date })}
                />
              </div>
            ) : null}
          </Reveal>
          <Reveal>
            {hasSteps ? (
              <div className='pt-6'>
                <NeighborNotes draft={draft} id={id} data={data} />
              </div>
            ) : null}
          </Reveal>
        </div>
      </div>
    </Sheet>
  );
}

interface OffsetFieldProps {
  draft: RotationDraft;
  typesById: ReadonlyMap<string, ShiftType>;
  onChange: (offset: number) => void;
}

/** For people who join a sequence that is already under way. */
function OffsetField({ draft, typesById, onChange }: OffsetFieldProps) {
  const options = Array.from({ length: cycleLength(draft.steps) }, (_, index) => {
    const position = positionAt(draft.steps, index);
    const name = typesById.get(position.typeId)?.name ?? '';
    return position.stepDays > 1 ? `${name}, día ${position.dayInStep} de ${position.stepDays}` : name;
  });
  return (
    <SelectField
      label={`El ${formatShortDate(draft.startDate)} te toca`}
      options={options}
      value={draft.startOffset}
      onChange={onChange}
    />
  );
}

/** Tells in advance how this rotation meets the ones around it. */
function NeighborNotes({ draft, id, data }: { draft: RotationDraft; id: string | null; data: ScheduleData }) {
  const { rotations: all } = withRotation(data, { ...draft, id: id ?? DRAFT_ID });
  const resolved = resolveRotations(all, data.vacations);
  const index = resolved.findIndex((item) => item.rotation.id === (id ?? DRAFT_ID));
  const current = resolved[index];
  const previous = resolved[index - 1];
  const before = resolveRotations(data.rotations, data.vacations).find(
    (item) => item.rotation.id === previous?.rotation.id,
  );
  const previousChanges = previous?.endDate && previous.endDate !== before?.endDate;

  return (
    <div>
      <Reveal>
        {previousChanges ? (
          <InfoNote>
            La rotación anterior terminará el {formatShortDate(previous.endDate ?? '')}. Sus días se conservan.
          </InfoNote>
        ) : null}
      </Reveal>
      <Reveal>
        {current?.endDate && current.endReason !== 'manual' ? (
          <div className={previousChanges ? 'pt-2' : ''}>
            <InfoNote>Esta rotación llegará hasta el {formatShortDate(current.endDate)}, porque después empieza otra.</InfoNote>
          </div>
        ) : null}
      </Reveal>
    </div>
  );
}

function SaveRotation({ draft, id }: { draft: RotationDraft; id: string | null }) {
  const close = useSheetClose();
  const { data, rotations } = useSchedule();
  const today = useToday();
  const [error, setError] = useState<string | null>(null);
  const [changedDays, setChangedDays] = useState(0);
  const [busy, setBusy] = useState(false);
  const selectDate = useUiStore((state) => state.selectDate);

  const store = async (from: CivilDate | null) => {
    setBusy(true);
    const problem = await perform(
      (options) => (id === null ? addRotation(draft, options) : updateRotation(id, draft, from, options)),
      id === null ? 'Rotación creada' : 'Rotación guardada',
    );
    setBusy(false);
    return problem;
  };

  const finish = () => {
    selectDate(null);
    close();
  };

  const submit = async () => {
    try {
      assertRotation(draft, data.rotations, id);
    } catch (problem) {
      setError(describeError(problem));
      return;
    }
    const changed = countChangedPastDays(data, withRotation(data, { ...draft, id: id ?? DRAFT_ID }), today);
    if (changed > 0) {
      setChangedDays(changed);
      return;
    }
    const problem = await store(null);
    setError(problem);
    if (problem === null) finish();
  };

  return (
    <div className='grid grid-cols-1 gap-2'>
      <ErrorNote message={error} />
      <Button variant='primary' wide disabled={busy} onClick={() => void submit()}>
        Guardar rotación
      </Button>
      {changedDays > 0 ? (
        <PastChangeSheet
          changedDays={changedDays}
          draft={draft}
          editing={rotations.find((item) => item.rotation.id === id) ?? null}
          onSave={store}
          onClose={() => setChangedDays(0)}
          onDone={finish}
        />
      ) : null}
    </div>
  );
}
