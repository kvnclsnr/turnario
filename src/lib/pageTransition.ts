export type Direction = 'forward' | 'back';

let current: ViewTransition | null = null;

/**
 * Changes what is on screen with the motion described in styles/index.css. `update` has to
 * leave the page finished before it returns. Another change can arrive at any time: the one
 * under way ends at once and the new one starts from there. Without support, or with the app
 * in the background, the change is immediate.
 */
export function transitionPage(direction: Direction, update: () => void): void {
  if (typeof document.startViewTransition !== 'function' || document.visibilityState === 'hidden') {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.slide = direction;
  const transition = document.startViewTransition(update);
  current = transition;
  // Being interrupted is normal.
  transition.ready.catch(() => undefined);
  const end = () => {
    if (current !== transition) return;
    current = null;
    delete root.dataset.slide;
  };
  transition.finished.then(end, end);
}
