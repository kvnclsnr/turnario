import type { Preferences } from '@/data/appData';

const STORAGE_KEY = 'turnario-theme';
const darkQuery = '(prefers-color-scheme: dark)';

/** Longer than any change of color at the top of the screen. */
const FOLLOW_MS = 400;

function toRgb(color: string): string {
  const mixed = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(color);
  if (!mixed) return color;
  return `rgb(${mixed.slice(1, 4).map((channel) => Math.round(Number(channel) * 255)).join(', ')})`;
}

let stopFollowing = () => {};

/**
 * Matches the phone's status bar to whatever color is at the top of the screen, and follows
 * it while it changes.
 */
export function syncThemeColor(): void {
  stopFollowing();
  let last = '';
  let frame = 0;
  const copy = () => {
    const top = document.querySelector('[data-top-surface]') ?? document.documentElement;
    const color = toRgb(getComputedStyle(top).backgroundColor);
    if (!color || color === last) return;
    last = color;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  };
  const step = () => {
    copy();
    frame = requestAnimationFrame(step);
  };
  const timer = window.setTimeout(() => {
    cancelAnimationFrame(frame);
    copy();
  }, FOLLOW_MS);
  stopFollowing = () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
  };
  step();
}

let started = false;
let change = 0;

/** The first time is immediate. Later all the colors move together, see styles/tokens.css. */
function showTheme(name: 'dark' | 'light'): void {
  const root = document.documentElement;
  const moves = started && root.dataset.theme !== name;
  started = true;
  if (moves) root.dataset.themeChanging = '';
  root.dataset.theme = name;
  syncThemeColor();
  if (moves) void releaseColors(root);
}

/** Lets each element animate its own colors again, once the last frame has been painted. */
async function releaseColors(root: HTMLElement): Promise<void> {
  const own = (change += 1);
  await Promise.allSettled((root.getAnimations?.() ?? []).map((animation) => animation.finished));
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (own === change) delete root.dataset.themeChanging;
    }),
  );
}

/** Applies a theme and follows the system while it is chosen. Returns the cleanup. */
export function applyTheme(theme: Preferences['theme']): () => void {
  const query = window.matchMedia(darkQuery);
  const apply = () => showTheme(theme === 'dark' || (theme === 'system' && query.matches) ? 'dark' : 'light');
  apply();
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Only used to avoid a flash on the next start. The preference itself is in IndexedDB.
  }
  query.addEventListener('change', apply);
  return () => query.removeEventListener('change', apply);
}
