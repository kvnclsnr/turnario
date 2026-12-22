import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '@/components/Button';
import { ErrorNote } from '@/components/Notes';
import { ShiftIconView } from '@/components/ShiftTag';
import { Logo } from '@/components/Logo';
import { describeError } from '@/data/errors';
import { updatePreferences } from '@/data/repository';
import { useBackLayer } from '@/lib/history';
import { transitionPage, type Direction } from '@/lib/pageTransition';
import { requestPersistence } from '@/lib/persistence';
import { syncThemeColor } from '@/lib/theme';
import { useAvailableTypes } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { EditableTypeList } from '../shiftTypes/EditableTypeList';

const SAMPLE_DAYS = 14;

/** Two weeks filling up with the person's own shifts: the whole idea in one look. */
function SampleWeeks() {
  const types = useAvailableTypes().slice(0, 3);
  return (
    <div className='grid grid-cols-7 gap-1.5' aria-hidden>
      {Array.from({ length: SAMPLE_DAYS }, (_, index) => {
        const type = types[Math.floor(index / 2) % types.length];
        if (!type) return null;
        return (
          <span
            key={index}
            data-shift={type.color}
            className='fill-in flex flex-col items-center gap-1 rounded-tile bg-shift py-2 text-on-shift'
            style={{ animationDelay: `${240 + index * 35}ms` }}
          >
            <span className='font-display font-semibold'>{index + 1}</span>
            <ShiftIconView type={type} className='size-4.5' />
          </span>
        );
      })}
    </div>
  );
}

type Step = 'intro' | 'types';

export function Welcome() {
  const [step, setStep] = useState<Step>('intro');
  const goTo = (next: Step, direction: Direction) => transitionPage(direction, () => flushSync(() => setStep(next)));
  const [error, setError] = useState<string | null>(null);
  const welcomeOpen = useUiStore((state) => state.welcomeOpen);
  const setWelcomeOpen = useUiStore((state) => state.setWelcomeOpen);

  useEffect(() => syncThemeColor(), [step]);
  useBackLayer(welcomeOpen, () => setWelcomeOpen(false));
  useBackLayer(step === 'types', () => goTo('intro', 'back'));

  const finish = async () => {
    try {
      await updatePreferences({ welcomeDone: true });
      setWelcomeOpen(false);
      void requestPersistence();
    } catch (problem) {
      setError(describeError(problem));
    }
  };

  return (
    <main className='mx-auto flex min-h-dvh w-full max-w-lg flex-col'>
      {step === 'intro' ? (
        <>
          <div
            data-shift='none'
            data-top-surface
            className='flex flex-1 flex-col justify-center gap-6 bg-shift px-6 pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] pb-12 text-on-shift'
          >
            <div className='flex items-center gap-3 font-display text-2xl font-bold tracking-tight'>
              <Logo animated className='size-14' />
              Turnario
            </div>
            <SampleWeeks />
          </div>
          <div className='-mt-6 rounded-t-sheet bg-surface px-6 pt-7'>
            <h1 className='text-[length:min(2.125rem,9vw)] leading-[1.08] font-bold tracking-tight'>Tus turnos, siempre a la vista</h1>
            <p className='mt-3 text-muted'>
              Di una vez cómo se repiten y el calendario se llena solo. Funciona sin internet y todo se queda en tu teléfono.
            </p>
          </div>
        </>
      ) : (
        <div className='flex-1 px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)]'>
          <h1 className='text-[length:min(2rem,8.4vw)] leading-tight font-bold tracking-tight'>¿Qué turnos haces?</h1>
          <p className='mt-2 mb-5 text-muted'>
            Estos son los más comunes. Cámbialos o agrega los tuyos. También puedes hacerlo después, en Ajustes.
          </p>
          <EditableTypeList />
        </div>
      )}
      <div
        className={`sticky bottom-0 grid gap-1 px-6 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] ${step === 'intro' ? 'bg-surface' : 'bg-background'}`}
      >
        <ErrorNote message={error} />
        {step === 'intro' ? (
          <>
            <Button variant='primary' wide onClick={() => goTo('types', 'forward')}>
              Elegir mis turnos
            </Button>
            <Button variant='quiet' wide onClick={() => void finish()}>
              Omitir y ver el calendario
            </Button>
          </>
        ) : (
          <Button variant='primary' wide onClick={() => void finish()}>
            Ir al calendario
          </Button>
        )}
      </div>
    </main>
  );
}
