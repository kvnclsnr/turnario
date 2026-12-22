import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

import { goTo, startHistory } from '@/lib/history';
import { transitionPage } from '@/lib/pageTransition';
import { useUiStore } from '@/state/uiStore';

export const ROUTES = {
  calendar: '/',
  rotations: '/rotaciones',
  vacations: '/vacaciones',
  settings: '/ajustes',
  shiftTypes: '/ajustes/turnos',
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

const DEPTHS: Record<Route, number> = {
  [ROUTES.calendar]: 0,
  [ROUTES.rotations]: 1,
  [ROUTES.vacations]: 1,
  [ROUTES.settings]: 1,
  [ROUTES.shiftTypes]: 2,
};

function routeFromPath(): Route {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return Object.values(ROUTES).find((route) => route === path) ?? ROUTES.calendar;
}

/** Their order from left to right. What is inside a section comes after it. */
const ORDER: Route[] = [ROUTES.calendar, ROUTES.rotations, ROUTES.vacations, ROUTES.settings, ROUTES.shiftTypes];

const listeners = new Set<() => void>();
const scrolls = new Map<Route, number>();
let current = routeFromPath();
/** What is drawn. It follows `current` within a frame, when the motion between both starts. */
let drawn = current;

/** Going back finds a section where it was left. Any other way it starts from the top. */
function show(route: Route, back: boolean): void {
  if (route === current) return;
  const direction = ORDER.indexOf(route) > ORDER.indexOf(current) ? 'forward' : 'back';
  current = route;
  // A chosen day belongs to the calendar and does not wait for the person to come back.
  if (route !== ROUTES.calendar) useUiStore.getState().leaveCalendar();
  notify();
  transitionPage(direction, () => {
    // A quicker change may have arrived first.
    if (drawn === current) return;
    scrolls.set(drawn, window.scrollY);
    drawn = current;
    flushSync(notify);
    window.scrollTo(0, (back && scrolls.get(drawn)) || 0);
  });
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

startHistory(() => show(routeFromPath(), true));

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => current);
}

/** The section on screen, for what draws it. */
export function useDrawnRoute(): Route {
  return useSyncExternalStore(subscribe, () => drawn);
}

/**
 * The calendar is home. Sections replace each other on top of it, so going back always
 * returns to the calendar and, from there, leaves the app. The screen changes at once and
 * the address follows.
 */
export function navigate(route: Route): void {
  if (route === current) return;
  show(route, DEPTHS[route] === DEPTHS[current] - 1 && DEPTHS[route] > 0);
  goTo({ path: route, depth: DEPTHS[route] });
}
