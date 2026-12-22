import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { EASE_LAYOUT, prefersReducedMotion, TIME } from '@/lib/motion';

import { AutoHeight } from './AutoHeight';

export interface Slide {
  id: string;
  content: ReactNode;
}

interface SlidesProps {
  /** `y` is for two slides, one above the other. */
  axis: 'x' | 'y';
  selected: string;
  /** From left to right, or from top to bottom. */
  slides: readonly Slide[];
  onRest?: () => void;
}

/** Where a slide waits, measured from the one on show. */
function placeOf(axis: 'x' | 'y', steps: number): CSSProperties {
  if (axis === 'x') return { top: 0, left: `calc(${steps} * (100% + var(--slides-gap)))` };
  return { left: 0, [steps < 0 ? 'bottom' : 'top']: 'calc(100% + var(--slides-gap))' };
}

/**
 * Contents that lie next to each other, seen through a window with room for one. Choosing
 * another one moves them all as a single piece while the window takes its height, with the same
 * time and curve. Nothing fades. A new choice starts from wherever they are.
 */
export function Slides({ axis, selected, slides, onRest }: SlidesProps) {
  const track = useRef<HTMLDivElement>(null);
  const shown = useRef(selected);
  const motion = useRef<Animation | null>(null);
  const rest = useRef(onRest);
  // At rest only the chosen one exists.
  const [moving, setMoving] = useState(false);
  const [last, setLast] = useState(selected);
  if (last !== selected) {
    setLast(selected);
    setMoving(true);
  }

  useLayoutEffect(() => {
    rest.current = onRest;
  }, [onRest]);

  useLayoutEffect(() => {
    const element = track.current;
    if (!element || shown.current === selected) return;
    const previous = element.querySelector<HTMLElement>(`:scope > [data-slide-id='${shown.current}']`);
    shown.current = selected;
    // Places are counted from the chosen one, so they have just changed. This is where it all was.
    const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    const x = axis === 'x' ? m41 - (previous?.offsetLeft ?? 0) : 0;
    const y = axis === 'y' ? m42 - (previous?.offsetTop ?? 0) : 0;
    motion.current?.cancel();
    const animation = element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
      duration: prefersReducedMotion() ? 1 : TIME.layout * 1000,
      easing: `cubic-bezier(${EASE_LAYOUT.join(', ')})`,
    });
    motion.current = animation;
    animation.onfinish = () => {
      motion.current = null;
      setMoving(false);
      rest.current?.();
    };
  }, [axis, selected]);

  const current = slides.findIndex((slide) => slide.id === selected);
  return (
    <div className='slides'>
      <AutoHeight>
        <div ref={track} className='relative'>
          {slides.map(({ id, content }, index) =>
            id === selected || moving ? (
              <div
                key={id}
                data-slide-id={id}
                className={id === selected ? 'relative' : 'absolute w-full'}
                style={id === selected ? undefined : placeOf(axis, index - current)}
                inert={id !== selected}
                aria-hidden={id === selected ? undefined : true}
              >
                {content}
              </div>
            ) : null,
          )}
        </div>
      </AutoHeight>
    </div>
  );
}

/** How many pages stay on each side when they are passed very quickly. */
const KEPT_PAGES = 2;

interface SlidingPagesProps {
  /** Its place in time, like a month or a year. */
  page: number;
  children: (page: number) => ReactNode;
}

/**
 * Pages of a calendar. The next one comes from the right and the previous one from the left,
 * right beside the one that was there, however far apart they are.
 */
export function SlidingPages({ page, children }: SlidingPagesProps) {
  const [pages, setPages] = useState([page]);
  if (!pages.includes(page)) {
    const sorted = [...pages, page].toSorted((a, b) => a - b);
    const index = sorted.indexOf(page);
    setPages(sorted.slice(Math.max(0, index - KEPT_PAGES), index + KEPT_PAGES + 1));
  }
  return (
    <Slides
      axis='x'
      selected={String(page)}
      slides={pages.map((item) => ({ id: String(item), content: children(item) }))}
      onRest={() => setPages([page])}
    />
  );
}
