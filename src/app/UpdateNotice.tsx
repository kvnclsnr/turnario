import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { Button } from '@/components/Button';
import { ENTER, LEAVE } from '@/lib/motion';
import { useDataStore } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

const CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * A new version waits until the person accepts it. The notice stays out of the way while
 * a panel or a date selection is open, so nothing in progress is lost.
 */
export function UpdateNotice() {
  const busy = useUiStore((state) => state.sheet !== null || state.vacationPick !== null);
  const showToast = useUiStore((state) => state.showToast);
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, current) => {
      registration.current = current;
    },
    onOfflineReady: () => {
      // The welcome already says it works offline, and the message would cover its buttons.
      if (useDataStore.getState().preferences.welcomeDone) {
        showToast({ text: 'Listo para usar sin internet', tone: 'success', undo: null });
      }
    },
    onRegisterError: (error) => console.error('Could not register the service worker', error),
  });

  useEffect(() => {
    let lastCheck = Date.now();
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
      lastCheck = Date.now();
      // Fails without a connection, which is fine: it is checked again later.
      registration.current?.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  const update = () => {
    const waiting = registration.current?.waiting;
    if (!waiting) {
      // On a first visit nothing holds the new worker back, so it is already active.
      window.location.reload();
      return;
    }
    // Workbox reloads only when the page was controlled at registration. This always does.
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') window.location.reload();
    });
    void updateServiceWorker(true);
  };

  return (
    <AnimatePresence>
      {needRefresh && !busy ? (
        <motion.aside
          aria-label='Actualización'
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: ENTER }}
          exit={{ opacity: 0, y: 8, transition: LEAVE }}
          className='fixed inset-x-3 bottom-[calc(var(--nav-space)+0.25rem)] z-20 mx-auto max-w-md rounded-panel bg-surface p-4 shadow-float'
        >
          <p className='font-semibold'>Hay una versión nueva de Turnario</p>
          <p className='text-sm text-muted'>La aplicación se recargará un momento. Tus turnos no cambian.</p>
          <div className='mt-3 flex gap-2'>
            <Button variant='primary' onClick={update}>
              Actualizar
            </Button>
            <Button variant='quiet' onClick={() => setNeedRefresh(false)}>
              Más tarde
            </Button>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
