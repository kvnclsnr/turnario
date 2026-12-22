import {
  IconCalendarMonth, IconCalendarMonthFilled, IconSettings, IconSettingsFilled, IconStack2, IconStack2Filled,
  IconUmbrella, IconUmbrellaFilled, type Icon,
} from '@tabler/icons-react';

import { navigate, ROUTES, useRoute, type Route } from './router';

interface Destination {
  route: Route;
  label: string;
  outline: Icon;
  filled: Icon;
}

const DESTINATIONS: Destination[] = [
  { route: ROUTES.calendar, label: 'Calendario', outline: IconCalendarMonth, filled: IconCalendarMonthFilled },
  { route: ROUTES.rotations, label: 'Rotaciones', outline: IconStack2, filled: IconStack2Filled },
  { route: ROUTES.vacations, label: 'Vacaciones', outline: IconUmbrella, filled: IconUmbrellaFilled },
  { route: ROUTES.settings, label: 'Ajustes', outline: IconSettings, filled: IconSettingsFilled },
];

const LAST = DESTINATIONS.length - 1;
const SHARE = 100 / DESTINATIONS.length;

/** Shared by both rows, so they match to the pixel. */
const ITEM = 'flex h-full flex-col items-center justify-center';
const LABEL = 'max-w-full truncate px-1 text-[length:min(0.75rem,3.3vw)] font-semibold';

export function Navigation() {
  const current = useRoute();
  const activeIndex = DESTINATIONS.findIndex(({ route }) => (route === ROUTES.calendar ? current === route : current.startsWith(route)));
  return (
    <nav aria-label='Principal' className='relative h-full p-1'>
      <ul className='flex h-full items-stretch select-none'>
        {DESTINATIONS.map(({ route, label, outline: Outline }, index) => (
          <li key={route} className='min-w-0 flex-1'>
            <a
              href={route}
              aria-current={index === activeIndex ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                navigate(route);
              }}
              className={`press rounded-full text-ink ${ITEM}`}
            >
              <Outline className='size-6' stroke={1.75} aria-hidden />
              <span className={LABEL}>{label}</span>
            </a>
          </li>
        ))}
      </ul>
      {/* The same row, filled and in blue, seen only through a window that slides to the current section. */}
      <div
        aria-hidden
        data-nav-window
        className='nav-window'
        style={{ clipPath: `inset(0 ${(LAST - activeIndex) * SHARE}% 0 ${activeIndex * SHARE}% round 2rem)` }}
      >
        {DESTINATIONS.map(({ route, label, filled: Filled }) => (
          <span key={route} className={`min-w-0 flex-1 ${ITEM}`}>
            <Filled className='size-6' />
            {/* Drawn by the style sheet, so the name is not in the page twice. */}
            <span data-label={label} className={`${LABEL} before:content-[attr(data-label)]`} />
          </span>
        ))}
      </div>
    </nav>
  );
}
