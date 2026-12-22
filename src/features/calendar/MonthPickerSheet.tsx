import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';

import { IconButton } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Sheet, useSheetClose } from '@/components/Sheet';
import { SlidingPages } from '@/components/Slides';
import { FIRST_YEAR, firstDayOfMonth, LAST_YEAR, monthIndexOf, yearOf, type MonthIndex } from '@/domain/monthGrid';
import { formatMonthName, formatShortMonth } from '@/lib/format';
import { useUiStore } from '@/state/uiStore';
import { useToday } from '@/state/useToday';

const MONTHS = Array.from({ length: 12 }, (_, index) => index);

export function MonthPickerSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title='Ir a otro mes' onClose={onClose}>
      <MonthPicker />
    </Sheet>
  );
}

function MonthPicker() {
  const close = useSheetClose();
  const month = useUiStore((state) => state.month);
  const setMonth = useUiStore((state) => state.setMonth);
  const selectDate = useUiStore((state) => state.selectDate);
  const currentMonth = monthIndexOf(useToday());
  const [year, setYear] = useState(yearOf(month));

  const go = (target: MonthIndex) => {
    setMonth(target);
    close();
  };

  return (
    <div className='grid grid-cols-1 gap-5'>
      <div>
        <div className='mb-2 flex items-center justify-between'>
          <IconButton icon={IconChevronLeft} label='Año anterior' disabled={year <= FIRST_YEAR} onClick={() => setYear(year - 1)} />
          <output className='text-lg font-bold tabular-nums' aria-label='Año'>
            {year}
          </output>
          <IconButton icon={IconChevronRight} label='Año siguiente' disabled={year >= LAST_YEAR} onClick={() => setYear(year + 1)} />
        </div>
        <SlidingPages page={year}>
          {(shown) => (
            <div className='grid grid-cols-3 gap-2'>
              {MONTHS.map((index) => {
                const target = shown * 12 + index;
                const active = target === month;
                return (
                  <button
                    key={index}
                    type='button'
                    aria-label={`${formatMonthName(target)} ${shown}`}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => go(target)}
                    className={`press min-h-12 rounded-control font-semibold ${active ? 'bg-accent text-surface' : target === currentMonth ? 'bg-accent/12 text-accent' : 'bg-muted/12 text-ink'}`}
                  >
                    {formatShortMonth(target)}
                  </button>
                );
              })}
            </div>
          )}
        </SlidingPages>
      </div>
      <DateField
        label='O elige una fecha exacta'
        value={firstDayOfMonth(month)}
        onChange={(date) => {
          selectDate(date);
          setMonth(monthIndexOf(date));
          setYear(yearOf(monthIndexOf(date)));
        }}
      />
    </div>
  );
}
