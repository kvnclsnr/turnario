import { useSyncExternalStore } from 'react';

import { onWake } from './onWake';

function subscribe(notify: () => void): () => void {
  const timer = window.setInterval(notify, 20_000);
  const stop = onWake(notify);
  return () => {
    window.clearInterval(timer);
    stop();
  };
}

/** Minutes since midnight. Components render again only when the minute changes. */
export function useNowMinutes(): number {
  return useSyncExternalStore(subscribe, () => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });
}
