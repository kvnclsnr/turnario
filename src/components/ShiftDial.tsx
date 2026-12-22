import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useState, type ReactNode } from 'react';

import { MINUTES_PER_DAY, type ShiftSpan } from '@/domain/shiftClock';
import { ENTER, LEAVE } from '@/lib/motion';

const CENTER = 50;
const RADIUS = 43;

/** 00:00 is at the top, 06:00 on the right, 12:00 at the bottom and 18:00 on the left. */
export const dialAngle = (minutes: number) => (minutes / MINUTES_PER_DAY) * 360;

/** The same direction as `angle`, counted so that getting there from `from` is the short way round. */
export const nearestTurn = (from: number, angle: number) => angle + 360 * Math.round((from - angle) / 360);

/** A dash as long as the shift, turned to where it starts. */
export const arcOf = ({ start, end }: ShiftSpan) => ({ turn: dialAngle(start), length: end - start });

interface ShiftDialProps {
  span: ShiftSpan | null;
  /** Minutes since midnight. Leave it out for days other than today. */
  now?: number;
  /** A shift whose hours are not known: the ring is dotted instead of showing a made up stretch. */
  untimed?: boolean;
  className?: string;
  children: ReactNode;
}

/** The 24 hours of a day as a ring, with the shift filled in. The same facts are written next to it. */
export function ShiftDial({ span, now, untimed = false, className = 'size-24', children }: ShiftDialProps) {
  return (
    <div data-dial className={`relative grid shrink-0 place-items-center ${className}`} aria-hidden>
      <svg viewBox='0 0 100 100' className='absolute inset-0 size-full overflow-visible'>
        <g fill='none' stroke='currentColor'>
          <circle className='dial-fade' cx={CENTER} cy={CENTER} r={RADIUS} strokeWidth='7' opacity={untimed ? 0 : 0.22} />
          <circle
            data-dial-untimed={untimed || undefined}
            className='dial-fade'
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            strokeWidth='5'
            strokeLinecap='round'
            pathLength={24}
            strokeDasharray='0 1'
            opacity={untimed ? 0.6 : 0}
          />
          <AnimatePresence initial={false}>
            {span ? <Arc key={`${span.start}-${span.end}`} span={span} /> : null}
          </AnimatePresence>
        </g>
        {now === undefined ? null : <NowMarker now={now} />}
      </svg>
      {children}
    </div>
  );
}

/** One shift gives way to another by fading. Moving the arc would show hours that nobody has. */
function Arc({ span }: { span: ShiftSpan }) {
  const present = useIsPresent();
  const { turn, length } = arcOf(span);
  return (
    <motion.circle
      data-dial-arc={present ? '' : undefined}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: ENTER }}
      exit={{ opacity: 0, transition: LEAVE }}
      transform={`rotate(${turn - 90} ${CENTER} ${CENTER})`}
      strokeDasharray={`${length} ${MINUTES_PER_DAY}`}
      cx={CENTER}
      cy={CENTER}
      r={RADIUS}
      strokeWidth='7'
      strokeLinecap='round'
      pathLength={MINUTES_PER_DAY}
    />
  );
}

function NowMarker({ now }: { now: number }) {
  // At midnight it goes on to the next minute instead of going all the way back.
  const [angle, setAngle] = useState(() => dialAngle(now));
  const next = nearestTurn(angle, dialAngle(now));
  if (next !== angle) setAngle(next);
  return (
    <g data-dial-now={now} className='dial-now' style={{ transform: `rotate(${next}deg)` }}>
      {/* The wider circle opens a gap in the ring, so the marker also stands out over the arc. */}
      <circle cx={CENTER} cy={CENTER - RADIUS} r='9.5' className='dial-gap' />
      <circle cx={CENTER} cy={CENTER - RADIUS} r='5' fill='none' stroke='currentColor' strokeWidth='3.5' />
    </g>
  );
}
