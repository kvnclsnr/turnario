import type { Transition } from 'motion/react';

/** The same language as styles/tokens.css, in seconds, for what is animated from code. */
export const TIME = { press: 0.12, state: 0.18, enter: 0.26, layout: 0.32, close: 0.22 } as const;

export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Room that opens or closes. */
export const EASE_LAYOUT: [number, number, number, number] = [0.35, 0.15, 0.2, 1];

/** Something arrives. */
export const ENTER: Transition = { duration: TIME.enter, ease: EASE_OUT };

/** Something leaves. Gone almost at once, so two texts are never read one over the other. */
export const LEAVE: Transition = { duration: TIME.press, ease: EASE_OUT };

/** How far something travels from the side it comes from. The same 1rem as `--slide` between sections. */
export const SLIDE = '1rem';

/** Settles where a finger or a change of place left it, without bouncing. */
export const SETTLE = { type: 'spring', duration: 0.38, bounce: 0 } as const;

/** Things that swap places in a list. */
export const REORDER = { type: 'spring', duration: TIME.layout, bounce: 0 } as const;

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
