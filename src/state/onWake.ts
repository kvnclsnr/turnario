const WAKE_EVENTS = ['focus', 'pageshow'] as const;

/** Phones pause timers in the background, so anything that follows the clock also looks at it on return. */
export function onWake(check: () => void): () => void {
  for (const event of WAKE_EVENTS) window.addEventListener(event, check);
  document.addEventListener('visibilitychange', check);
  return () => {
    for (const event of WAKE_EVENTS) window.removeEventListener(event, check);
    document.removeEventListener('visibilitychange', check);
  };
}
