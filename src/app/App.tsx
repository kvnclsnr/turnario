import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useLayoutEffect, type ComponentType } from 'react';

import { CalendarScreen } from '@/features/calendar/CalendarScreen';
import { RotationsScreen } from '@/features/rotations/RotationsScreen';
import { ShiftTypesScreen } from '@/features/shiftTypes/ShiftTypesScreen';
import { VacationsScreen } from '@/features/vacations/VacationsScreen';
import { Welcome } from '@/features/welcome/Welcome';
import { applyTheme, syncThemeColor } from '@/lib/theme';
import { useDataStore } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { BottomBar } from './BottomBar';
import { DatabaseError } from './ErrorScreens';
import { RepeatQuestion } from './RepeatQuestion';
import { ROUTES, useDrawnRoute, type Route } from './router';
import { SheetHost } from './SheetHost';
import { Toast } from './Toast';
import { UpdateNotice } from './UpdateNotice';

/** Settings brings the backup validation with it, so it loads apart. It is precached too. */
const loadSettings = () => import('@/features/settings/SettingsScreen');
const SettingsScreen = lazy(async () => ({ default: (await loadSettings()).SettingsScreen }));

const SCREENS: Record<Route, ComponentType> = {
  [ROUTES.calendar]: CalendarScreen,
  [ROUTES.rotations]: RotationsScreen,
  [ROUTES.vacations]: VacationsScreen,
  [ROUTES.settings]: SettingsScreen,
  [ROUTES.shiftTypes]: ShiftTypesScreen,
};

export function App() {
  const status = useDataStore((state) => state.status);
  const start = useDataStore((state) => state.start);
  const theme = useDataStore((state) => state.preferences.theme);
  const ready = status === 'ready';

  useEffect(() => start(), [start]);
  // Before painting, so the colors start together with the control that changed them.
  useLayoutEffect(() => (ready ? applyTheme(theme) : undefined), [ready, theme]);

  if (status === 'error') return <DatabaseError />;
  // Opening the database takes a few milliseconds. A spinner would only flicker.
  if (!ready) return null;
  return (
    <MotionConfig reducedMotion='user'>
      <Shell />
      <SheetHost />
      <RepeatQuestion />
      <Toast />
      <UpdateNotice />
    </MotionConfig>
  );
}

function Shell() {
  const route = useDrawnRoute();
  const welcomeDone = useDataStore((state) => state.preferences.welcomeDone);
  const welcomeOpen = useUiStore((state) => state.welcomeOpen);
  const pickingVacation = useUiStore((state) => state.vacationPick !== null);
  const showWelcome = !welcomeDone || welcomeOpen;
  const Screen = SCREENS[route];

  useEffect(() => syncThemeColor(), [route, showWelcome]);

  // Warm it up when idle, so opening it later is immediate.
  useEffect(() => {
    const timer = window.setTimeout(() => void loadSettings().catch(() => undefined), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  if (showWelcome) return <Welcome />;
  return (
    <>
      <Suspense fallback={<div className='min-h-dvh' />}>
        <Screen key={route} />
      </Suspense>
      <BottomBar picking={pickingVacation && route === ROUTES.calendar} />
    </>
  );
}
