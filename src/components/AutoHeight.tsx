import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** The height each box is going to. */
const targets = new WeakMap<Element, number>();

/** How each box looks at its content again. */
const updates = new WeakMap<Element, () => void>();

const heightOf = (element: Element) => element.getBoundingClientRect().height;

interface AutoHeightProps {
  /** The height has finished changing. */
  onRest?: () => void;
  children: ReactNode;
}

/**
 * Follows the height of its content with a transition, so what is below moves along instead
 * of jumping. It is a CSS transition: a new change continues from wherever it was. One can be
 * inside another: the outer one starts in the same frame and goes straight to the final height.
 */
export function AutoHeight({ onRest, children }: AutoHeightProps) {
  const rest = useRef(onRest);
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    rest.current = onRest;
  }, [onRest]);

  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content || typeof ResizeObserver === 'undefined') return undefined;
    let width = 0;
    const nestedIn = box.parentElement?.closest('.auto-height');
    const update = () => {
      // Not on screen. Empty is different: it closes.
      if (content.offsetWidth === 0) return;
      let target = heightOf(content);
      for (const nested of content.querySelectorAll('.auto-height')) {
        const goal = targets.get(nested);
        // What is leaving no longer takes up room.
        if (content.contains(nested.closest('[inert]'))) continue;
        if (goal !== undefined && nested.parentElement?.closest('.auto-height') === box) target += goal - heightOf(nested);
      }
      // Whole pixels, except inside another one, where rounding would move what is next to it.
      if (!nestedIn) target = Math.round(target);
      // Turning the phone rearranges everything at once. Only changes of content are animated.
      const instant = content.offsetWidth !== width;
      if (!instant && Math.abs(target - (targets.get(box) ?? 0)) < 0.1) return;
      width = content.offsetWidth;
      targets.set(box, target);
      if (instant) {
        box.style.transition = 'none';
        delete box.dataset.moving;
      } else {
        box.dataset.moving = '';
      }
      box.style.height = `${target}px`;
      if (instant) {
        void box.offsetHeight;
        box.style.transition = '';
      }
      if (nestedIn) updates.get(nestedIn)?.();
    };
    const observer = new ResizeObserver(update);
    updates.set(box, update);
    const onEnd = (event: TransitionEvent) => {
      if (event.target !== box || event.propertyName !== 'height') return;
      delete box.dataset.moving;
      rest.current?.();
    };
    observer.observe(content);
    box.addEventListener('transitionend', onEnd);
    return () => {
      observer.disconnect();
      box.removeEventListener('transitionend', onEnd);
    };
  }, []);

  return (
    <div ref={outer} className='auto-height'>
      <div ref={inner} className='flow-root'>
        {children}
      </div>
    </div>
  );
}
