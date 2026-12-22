import type { ReactNode } from 'react';

interface PageProps {
  title: string;
  action?: ReactNode;
  leading?: ReactNode;
  children: ReactNode;
}

export function Page({ title, action, leading, children }: PageProps) {
  return (
    <main className='page-enter mx-auto w-full max-w-2xl px-4 pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] pb-(--nav-space)'>
      <header className='mb-5 flex min-h-12 items-center gap-1 pl-1'>
        {leading}
        <h1 className='min-w-0 flex-1 text-[length:min(2rem,8.4vw)] leading-tight font-bold tracking-tight'>{title}</h1>
        {action}
      </header>
      {children}
    </main>
  );
}

interface EmptyStateProps {
  title: string;
  /** Something real from the app that explains the idea better than a drawing. */
  example?: ReactNode;
  children: ReactNode;
  action: ReactNode;
}

export function EmptyState({ title, example, children, action }: EmptyStateProps) {
  return (
    <section className='rounded-sheet bg-surface p-5'>
      {example ? <div className='mb-5'>{example}</div> : null}
      <h2 className='text-xl font-bold'>{title}</h2>
      <p className='mt-1 max-w-prose text-muted'>{children}</p>
      <div className='mt-5'>{action}</div>
    </section>
  );
}
