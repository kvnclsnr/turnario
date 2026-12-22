import { useEffect, useMemo, useState } from 'react';

import type { CivilDate } from '@/domain/civilDate';
import { pickShift, shiftsOfToday } from '@/domain/todayShifts';
import { useSchedule } from '@/state/dataStore';

/**
 * The shift on show and how to choose another. A choice lasts while it is being looked at: it
 * is forgotten when the day changes or the app goes to the background.
 */
export function useShownShift(today: CivilDate, now: number) {
  const schedule = useSchedule();
  const shifts = useMemo(() => shiftsOfToday(schedule, today, now), [schedule, today, now]);
  const [choice, setChoice] = useState<{ today: CivilDate; key: string } | null>(null);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setChoice(null);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const automatic = pickShift(shifts);
  const chosen = choice?.today === today ? shifts.find(({ key }) => key === choice.key) : undefined;
  // Going back to the automatic one lets it follow the clock again.
  const choose = (key: string) => setChoice(key === automatic?.key ? null : { today, key });
  return { shifts, shown: chosen ?? automatic, choose };
}
