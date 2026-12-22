import { useMemo, useState } from 'react';

import type { CivilDate } from '@/domain/civilDate';
import { cycleLength } from '@/domain/rotation';
import type { Rotation, RotationDraft } from '@/domain/types';

/** A step with its own key, so rows keep their identity while they are reordered. */
export interface StepRow {
  key: string;
  typeId: string;
  days: number;
}

export interface RotationForm {
  startDate: CivilDate;
  rows: StepRow[];
  startOffset: number;
  manualEnd: CivilDate | null;
}

let rowCount = 0;
export const createRow = (typeId: string, days: number): StepRow => ({ key: `row-${(rowCount += 1)}`, typeId, days });

function toDraft(form: RotationForm): RotationDraft {
  const steps = form.rows.map(({ typeId, days }) => ({ typeId, days }));
  const length = cycleLength(steps);
  return {
    startDate: form.startDate,
    steps,
    startOffset: length > 0 ? form.startOffset % length : 0,
    manualEnd: form.manualEnd,
  };
}

export function useRotationForm(rotation: Rotation | null, startDate: CivilDate) {
  const [form, setForm] = useState<RotationForm>(() => ({
    startDate: rotation?.startDate ?? startDate,
    rows: rotation?.steps.map((step) => createRow(step.typeId, step.days)) ?? [],
    startOffset: rotation?.startOffset ?? 0,
    manualEnd: rotation?.manualEnd ?? null,
  }));
  const draft = useMemo(() => toDraft(form), [form]);
  const [initial] = useState(() => JSON.stringify(draft));

  return {
    form,
    draft,
    dirty: JSON.stringify(draft) !== initial,
    update: (changes: Partial<RotationForm>) => setForm((current) => ({ ...current, ...changes })),
    /** A different sequence starts again from its first shift. */
    setRows: (rows: StepRow[]) => setForm((current) => ({ ...current, rows, startOffset: 0 })),
  };
}
