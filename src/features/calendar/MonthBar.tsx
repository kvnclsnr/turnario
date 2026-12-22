import { IconChevronDown, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';

import { IconButton } from '@/components/Button';
import { yearOf, type MonthIndex } from '@/domain/monthGrid';
import { formatMonthName } from '@/lib/format';

interface MonthBarProps {
  month: MonthIndex;
  isCurrent: boolean;
  onMonthChange: (month: MonthIndex) => void;
  onToday: () => void;
  onOpenPicker: () => void;
}

export function MonthBar({ month, isCurrent, onMonthChange, onToday, onOpenPicker }: MonthBarProps) {
  return (
    <div className='flex flex-wrap items-center'>
      {/* A fixed basis, so whether the controls wrap never depends on the name of the month. */}
      <h2 className='min-w-0 flex-[1_1_8.25rem]'>
        <button
          type='button'
          onClick={onOpenPicker}
          aria-haspopup='dialog'
          className='press -ml-1.5 flex min-h-12 max-w-full items-center gap-1 rounded-control px-1.5 text-left text-[length:min(1.5rem,calc(13.5vw-27px))] leading-tight tracking-tight hover:bg-muted/12'
        >
          <span data-month-title className='min-w-0' aria-live='polite'>
            <strong className='font-bold'>{formatMonthName(month)}</strong>{' '}
            <span className='font-normal text-muted tabular-nums'>{yearOf(month)}</span>
          </span>
          <IconChevronDown className='size-4 shrink-0 text-muted max-[24rem]:hidden' stroke={2.5} aria-hidden />
        </button>
      </h2>
      <div className='ml-auto flex items-center'>
        <button
          type='button'
          onClick={onToday}
          className={`press min-h-11 shrink-0 rounded-full px-3.5 font-semibold ${isCurrent ? 'text-accent' : 'bg-accent/12 text-accent'}`}
        >
          Hoy
        </button>
        <IconButton icon={IconChevronLeft} label='Mes anterior' onClick={() => onMonthChange(month - 1)} />
        <IconButton icon={IconChevronRight} label='Mes siguiente' className='-mr-2' onClick={() => onMonthChange(month + 1)} />
      </div>
    </div>
  );
}
