import { IconX } from '@tabler/icons-react';
import {
  createContext, useCallback, useContext, useId, useLayoutEffect, useRef, useState,
  type PointerEvent, type ReactNode,
} from 'react';

import { useBackLayer } from '@/lib/history';
import { prefersReducedMotion, TIME } from '@/lib/motion';

import { AutoHeight } from './AutoHeight';
import { Button, IconButton } from './Button';

const CLOSE_MS = TIME.close * 1000;
const DISMISS_DISTANCE = 0.35;
const DISMISS_VELOCITY = 0.6;

const SheetCloseContext = createContext<(after?: () => void) => void>(() => {});

/** Closes the panel that contains the caller, with its exit motion. */
export const useSheetClose = () => useContext(SheetCloseContext);

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** With unsaved changes, closing asks first. */
  dirty?: boolean;
}

/** Bottom panel on phones, centered dialog on larger screens. Built on native <dialog>. */
export function Sheet({ title, onClose, children, footer, dirty = false }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ pressY: number; startY: number; lastY: number; lastTime: number; velocity: number } | null>(null);
  const closing = useRef(false);
  const latestClose = useRef(onClose);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const titleId = useId();

  useLayoutEffect(() => {
    latestClose.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const goBack = useRef<() => boolean>(() => true);
  const releaseBack = useBackLayer(true, () => goBack.current());

  const close = useCallback((after?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    // What comes next may be another panel that takes the same place in the history.
    if (!after) releaseBack();
    const element = dialog.current;
    if (element) {
      element.style.transform = '';
      element.dataset.closing = '';
    }
    window.setTimeout(() => {
      latestClose.current();
      after?.();
    }, prefersReducedMotion() ? 0 : CLOSE_MS);
  }, [releaseBack]);

  const requestClose = () => {
    if (dirty) setConfirmDiscard(true);
    else close();
  };

  useLayoutEffect(() => {
    goBack.current = () => {
      if (dirty && !closing.current) {
        setConfirmDiscard(true);
        return false;
      }
      close();
      return true;
    };
  }, [dirty, close]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const element = dialog.current;
    if (!element || closing.current || (event.target instanceof Element && event.target.closest('button'))) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // It may still be on its way up. It is held where it is.
    const { m42: offset } = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    drag.current = {
      pressY: event.clientY, startY: event.clientY - offset, lastY: event.clientY, lastTime: event.timeStamp, velocity: 0,
    };
    element.style.transform = `translateY(${offset}px)`;
    element.dataset.dragging = '';
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state || !dialog.current) return;
    const elapsed = Math.max(event.timeStamp - state.lastTime, 1);
    state.velocity = (event.clientY - state.lastY) / elapsed;
    state.lastY = event.clientY;
    state.lastTime = event.timeStamp;
    dialog.current.style.transform = `translateY(${Math.max(event.clientY - state.startY, 0)}px)`;
  };

  const onPointerEnd = () => {
    const state = drag.current;
    const element = dialog.current;
    drag.current = null;
    if (!state || !element) return;
    delete element.dataset.dragging;
    const distance = state.lastY - state.pressY;
    const dismissed =
      distance > element.offsetHeight * DISMISS_DISTANCE || (distance > 24 && state.velocity > DISMISS_VELOCITY);
    if (dismissed && !dirty) {
      close();
      return;
    }
    element.style.transform = '';
    if (dismissed) setConfirmDiscard(true);
  };

  return (
    <SheetCloseContext value={close}>
      <dialog
        ref={dialog}
        className='sheet'
        aria-labelledby={titleId}
        onCancel={(event) => {
          // Not cancelable means the browser closes it anyway. onClose takes care of that.
          if (event.target !== event.currentTarget || !event.cancelable) return;
          event.preventDefault();
          requestClose();
        }}
        onClose={(event) => {
          // The browser may close it by itself, for example with a second back gesture. The
          // event arrives late: if the dialog is open again (StrictMode mounts twice), it is
          // about a close that no longer counts.
          if (event.target === event.currentTarget && !event.currentTarget.open && !closing.current) {
            if (dirty) {
              // A second back gesture in a row skips the question, so it is asked here.
              event.currentTarget.showModal();
              setConfirmDiscard(true);
              return;
            }
            closing.current = true;
            latestClose.current();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) requestClose();
        }}
      >
        <header
          className='relative flex shrink-0 touch-none items-center gap-2 pt-4 pr-3 pb-2 pl-5'
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <span className='absolute top-2 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-muted/65 opacity-60 md:hidden' aria-hidden />
          <h1 id={titleId} tabIndex={-1} className='min-w-0 flex-1 text-xl font-bold outline-none'>
            {title}
          </h1>
          <IconButton icon={IconX} label='Cerrar' onClick={requestClose} />
        </header>
        <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]'>
          <AutoHeight>{children}</AutoHeight>
        </div>
        {footer ? (
          <footer className='shrink-0 border-t border-line px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]'>
            <AutoHeight>{footer}</AutoHeight>
          </footer>
        ) : null}
        {confirmDiscard ? (
          <Sheet title='¿Salir sin guardar?' onClose={() => setConfirmDiscard(false)}>
            <p className='text-muted'>Los cambios que hiciste aquí se van a perder.</p>
            <DiscardActions onDiscard={close} />
          </Sheet>
        ) : null}
      </dialog>
    </SheetCloseContext>
  );
}

function DiscardActions({ onDiscard }: { onDiscard: () => void }) {
  const closeConfirm = useSheetClose();
  return (
    <div className='mt-5 grid grid-cols-1 gap-2'>
      <Button variant='primary' onClick={() => closeConfirm()}>
        Seguir editando
      </Button>
      {/* One after the other: the form waits for its question to be gone. */}
      <Button variant='danger' onClick={() => closeConfirm(onDiscard)}>
        Salir sin guardar
      </Button>
    </div>
  );
}
