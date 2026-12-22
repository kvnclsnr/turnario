import type { ReactNode } from 'react';

interface SettingsSectionProps {
  title: string;
  note?: string;
  children: ReactNode;
}

/** Every explanation in Settings, so they all have the same size and room between lines. */
export function SettingsText({ children }: { children: ReactNode }) {
  return <p className='px-2 py-1.5 leading-relaxed text-pretty text-muted'>{children}</p>;
}

export function SettingsSection({ title, note, children }: SettingsSectionProps) {
  return (
    <section className='mb-6'>
      <h2 className='mb-2 pl-1 text-lg font-bold'>{title}</h2>
      <div className='grid grid-cols-1 gap-1 rounded-panel bg-surface p-2'>
        {note ? <SettingsText>{note}</SettingsText> : null}
        {children}
      </div>
    </section>
  );
}
