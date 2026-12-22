import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * The only place that touches the browser history.
 *
 * Whatever is temporary (a chosen day, a step of the vacations, each open panel) is a layer
 * with one entry of its own, so going back undoes the layer on top. When a layer ends any
 * other way its entry is removed too, so nobody has to go back twice to leave.
 */
interface Mark {
  /** App screens underneath this one. */
  page: number;
  /** Whether the first of them is the calendar. */
  home: boolean;
  layer: number;
}

interface Layer {
  /** Returns false when it has to stay, for example to ask about unsaved changes. */
  dismiss: () => boolean | void;
}

interface Destination {
  path: string;
  /** 0 for the calendar, 1 for the other sections, 2 for what is inside them. */
  depth: number;
}

const TRAVEL_TIMEOUT_MS = 1000;
const HOME = '/';

const layers: Layer[] = [];
let destination: Destination | null = null;
let arrive: (() => void) | null = null;
let travelTimer = 0;
let queued = false;
let onPathChange: () => void = () => {};

function readMark(): Mark {
  const stored = window.history.state as Partial<Mark> | null;
  return { page: stored?.page ?? 0, home: stored?.home ?? window.location.pathname === HOME, layer: stored?.layer ?? 0 };
}

function travel(delta: number, then: () => void = () => {}): void {
  arrive = then;
  travelTimer = window.setTimeout(finishTravel, TRAVEL_TIMEOUT_MS);
  window.history.go(delta);
}

function finishTravel(): void {
  const then = arrive;
  arrive = null;
  window.clearTimeout(travelTimer);
  then?.();
  settleSoon();
}

function settleSoon(): void {
  if (queued) return;
  queued = true;
  // After React has finished, so a panel replaced by another one leaves the history alone.
  window.setTimeout(() => {
    queued = false;
    settle();
  }, 0);
}

function openDestination({ path, depth }: Destination): void {
  const mark = readMark();
  const page = mark.home ? depth : Math.max(depth - 1, 0);
  const next: Mark = { page, home: mark.home || path === HOME, layer: 0 };
  const index = mark.page + mark.layer;
  const replace = () => {
    if (window.location.pathname !== path || readMark().layer > 0) window.history.replaceState(next, '', path);
  };
  if (index < page) window.history.pushState(next, '', path);
  else if (index === page) replace();
  else travel(page - index, replace);
}

/** Leaves the history with exactly one entry per active layer. */
function settle(): void {
  if (arrive) return;
  if (destination) {
    const next = destination;
    destination = null;
    openDestination(next);
    settleSoon();
    return;
  }
  const mark = readMark();
  if (mark.layer > layers.length) travel(layers.length - mark.layer);
  for (let layer = mark.layer + 1; layer <= layers.length; layer += 1) {
    window.history.pushState({ ...mark, layer }, '');
  }
}

function dismissTop(): void {
  const layer = layers.pop();
  if (!layer) return;
  const index = layers.length;
  if (layer.dismiss() === false) layers.splice(index, 0, layer);
}

function onPopState(): void {
  if (arrive) {
    finishTravel();
    return;
  }
  const before = layers.length;
  if (readMark().layer < before) dismissTop();
  onPathChange();
  settleSoon();
}

/** Called once by the router. */
export function startHistory(pathChanged: () => void): void {
  onPathChange = pathChanged;
  // Closing a panel also moves through the history, and that must not scroll the page.
  window.history.scrollRestoration = 'manual';
  window.addEventListener('popstate', onPopState);
  // A reload in the middle of something leaves entries of layers that no longer exist.
  settleSoon();
}

export function goTo(next: Destination): void {
  destination = next;
  settle();
}

function remove(layer: Layer): void {
  const index = layers.indexOf(layer);
  if (index === -1) return;
  layers.splice(index, 1);
  settleSoon();
}

/**
 * While active, going back calls `dismiss` instead of leaving. Returns how to end the layer
 * early, for things that take a moment to disappear.
 */
export function useBackLayer(active: boolean, dismiss: () => boolean | void): () => void {
  const latest = useRef(dismiss);
  const current = useRef<Layer | null>(null);
  useLayoutEffect(() => {
    latest.current = dismiss;
  }, [dismiss]);
  useLayoutEffect(() => {
    if (!active) return undefined;
    const layer: Layer = { dismiss: () => latest.current() };
    current.current = layer;
    layers.push(layer);
    settleSoon();
    return () => remove(layer);
  }, [active]);
  return useCallback(() => {
    if (current.current) remove(current.current);
  }, []);
}
