import { describeError } from '@/data/errors';
import type { ChangeOptions, Undo } from '@/data/repository';
import type { RepeatedExtra } from '@/domain/repeats';
import { RepeatedExtrasError } from '@/domain/validation';

import { useUiStore } from './uiStore';

type Action = (options?: ChangeOptions) => Promise<Undo | void>;

/** The person said no. Nothing changed and there is nothing to complain about. */
const CANCELLED = '';

function askAboutRepeats(extras: RepeatedExtra[]): Promise<boolean> {
  return new Promise((resolve) => {
    const { setRepeatQuestion } = useUiStore.getState();
    setRepeatQuestion({ extras, answer: resolve });
  });
}

/**
 * Runs a change and reports success only once it is stored. Returns the message to show
 * next to the control when it fails, or null when everything went well. It is empty when the
 * person cancelled: the form stays open and shows no error.
 */
export async function perform(action: Action, success: string, options?: ChangeOptions): Promise<string | null> {
  try {
    const undo = await action(options);
    useUiStore.getState().showToast({
      text: success,
      tone: 'success',
      undo: undo
        ? async () => {
            await performWithToast(undo, 'Cambio deshecho');
          }
        : null,
    });
    return null;
  } catch (error) {
    if (error instanceof RepeatedExtrasError) {
      const removeThem = await askAboutRepeats(error.extras);
      return removeThem ? perform(action, success, { removeRepeatedExtras: true }) : CANCELLED;
    }
    console.error(error);
    return describeError(error);
  }
}

/** For controls with no room for an inline message. */
export async function performWithToast(action: Action, success: string): Promise<boolean> {
  const error = await perform(action, success);
  if (error) useUiStore.getState().showToast({ text: error, tone: 'error', undo: null });
  return error === null;
}
