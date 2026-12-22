import { Component, type ErrorInfo, type ReactNode } from 'react';

import { Button } from '@/components/Button';
import { retryDatabase } from '@/state/dataStore';

function Problem({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <main className='mx-auto grid min-h-dvh max-w-md content-center gap-3 px-6'>
      <h1 className='text-2xl font-bold'>{title}</h1>
      <p className='text-muted'>{children}</p>
      <div className='mt-3'>{action}</div>
    </main>
  );
}

export function DatabaseError() {
  return (
    <Problem
      title='No pudimos abrir tus turnos'
      action={
        <Button variant='primary' onClick={retryDatabase}>
          Intentar otra vez
        </Button>
      }
    >
      No se borró nada. Cierra otras ventanas de Turnario y revisa que el teléfono tenga espacio libre. En una ventana de
      incógnito el navegador puede bloquear el guardado.
    </Problem>
  );
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Problem
        title='Algo falló al mostrar la pantalla'
        action={
          <Button variant='primary' onClick={() => window.location.reload()}>
            Volver a abrir
          </Button>
        }
      >
        Lo que ya habías guardado sigue en tu dispositivo.
      </Problem>
    );
  }
}
