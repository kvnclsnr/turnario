/**
 * The logo, shared by the app and by scripts/generate-icons.mjs, over 512 units. A turn that
 * starts again where it ends: a ring with a round end, and a cut that follows that end.
 */
const CENTER = 256;
const OUTER = 191.5;
const INNER = 101.5;

const round = (value: number) => Number(value.toFixed(2));

/** `gap` is the space between the round end and the cut. */
function draw(gap: number): string {
  const end = (OUTER - INNER) / 2;
  /** From the center of the ring to the center of the round end. */
  const middle = (OUTER + INNER) / 2;
  const cut = end + gap;
  /** Where the cut meets a circle of the ring, below the round end. */
  const tip = (radius: number) => {
    const x = (radius ** 2 - cut ** 2 + middle ** 2) / (2 * middle);
    return `${round(CENTER + x)} ${round(CENTER + Math.sqrt(radius ** 2 - x ** 2))}`;
  };
  return (
    `M${CENTER + OUTER} ${CENTER}A${end} ${end} 0 0 1 ${CENTER + INNER} ${CENTER}` +
    `A${INNER} ${INNER} 0 1 0 ${tip(INNER)}A${cut} ${cut} 0 0 0 ${tip(OUTER)}` +
    `A${OUTER} ${OUTER} 0 1 1 ${CENTER + OUTER} ${CENTER}z`
  );
}

export const LOGO_PATH = draw(18.8);

/** For less than 48 pixels: the same drawing with a wider cut, so it does not close. */
export const LOGO_PATH_SMALL = draw(30);

/** How much the drawing grows, from its center, for each use. */
export const LOGO_SCALE = {
  regular: 1,
  /** Android can crop to a circle of 80%. This leaves the ring inside, with some air around. */
  maskable: 0.86,
};

export const logoTransform = (scale: number) =>
  scale === 1 ? undefined : `translate(${round(CENTER * (1 - scale))} ${round(CENTER * (1 - scale))}) scale(${scale})`;

/** The colors of the brand: the accent of the light theme and white. The logo is the same in both themes. */
export const LOGO_BACKGROUND = '#2149d1';
export const LOGO_COLOR = '#ffffff';
