import { useSyncExternalStore } from 'react';

import { todayFrom, type CivilDate } from '@/domain/civilDate';

import { onWake } from './onWake';

function subscribe(notify: () => void): () => void {
  let timer: number | undefined;
  const schedule = () => {
    window.clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
  };
  function refresh() {
    notify();
    schedule();
  }
  schedule();
  const stop = onWake(refresh);
  return () => {
    window.clearTimeout(timer);
    stop();
  };
}

const currentDate = () => todayFrom(new Date());

export function useToday(): CivilDate {
  return useSyncExternalStore(subscribe, currentDate);
}
