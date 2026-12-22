import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useEffect, type Ref } from 'react';

import { ENTER, LEAVE } from '@/lib/motion';
import { useUiStore, type ToastMessage } from '@/state/uiStore';

const VISIBLE_MS = 3500;
/** Longer when it carries an action, so there is time to read and reach it. */
const VISIBLE_WITH_UNDO_MS = 8000;

export function Toast() {
  const toast = useUiStore((state) => state.toast);
  const dismissToast = useUiStore((state) => state.dismissToast);

  useEffect(() => {
    if (!toast) return undefined;
    const time = toast.undo || toast.tone === 'error' ? VISIBLE_WITH_UNDO_MS : VISIBLE_MS;
    const timer = window.setTimeout(dismissToast, time);
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  return (
    <div
      role='status'
      data-messages
      className='pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav-space)+0.25rem)] z-20 flex justify-center px-4'
    >
      <AnimatePresence mode='popLayout'>
        {toast ? <Message key={toast.id} toast={toast} /> : null}
      </AnimatePresence>
    </div>
  );
}

function Message({ toast, ref }: { toast: ToastMessage; ref?: Ref<HTMLDivElement> }) {
  const present = useIsPresent();
  return (
    <motion.div
      ref={ref}
      // One at a time: two undo buttons within reach could revert the wrong change.
      inert={!present}
      aria-hidden={present ? undefined : true}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0, transition: ENTER }}
      exit={{ opacity: 0, y: 8, transition: LEAVE }}
      className={`flex min-h-12 max-w-md items-center gap-2 rounded-control py-1 pl-4 shadow-float ${present ? 'pointer-events-auto' : ''} ${toast.undo ? 'pr-1' : 'pr-4'} ${toast.tone === 'error' ? 'danger-surface text-danger' : 'bg-ink text-background'}`}
    >
      <span className='py-2 font-medium'>{toast.text}</span>
      {toast.undo ? (
        <button
          type='button'
          className='press min-h-11 rounded-control-inner px-3 font-bold underline underline-offset-4'
          onClick={() => void toast.undo?.()}
        >
          Deshacer
        </button>
      ) : null}
    </motion.div>
  );
}
