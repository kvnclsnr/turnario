import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { SHIFT_COLORS } from '@/domain/types';

const read = (file: string) => readFileSync(`src/styles/${file}`, 'utf8');

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** What is seen when a color with opacity is over another one. */
function over(top: string, bottom: string, opacity: number): string {
  const channel = (hex: string, start: number) => Number.parseInt(hex.slice(start, start + 2), 16);
  const mixed = [1, 3, 5].map((start) => Math.round(channel(top, start) * opacity + channel(bottom, start) * (1 - opacity)));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

const SOFT = 0.12;

/** Every color is written once as a mix of its light and its dark value. */
const pair = (css: string, name: string, theme: string): string => {
  const found = new RegExp(`--${name}: color-mix\\(in srgb, (#[0-9a-f]{6}), (#[0-9a-f]{6}) var\\(--dark\\)\\);`).exec(css);
  return found?.[theme === 'light' ? 1 : 2] ?? '';
};

describe.each(['light', 'dark'])('%s theme', (theme) => {
  const palette = read('shift-palette.css');
  const tokens = read('tokens.css');
  const token = (name: string) => pair(tokens, name, theme);

  const shift = (color: string, name: string) => {
    const start = palette.indexOf(`[data-shift='${color}']`);
    return pair(palette.slice(start, palette.indexOf('}', start)), name, theme);
  };

  it.each([...SHIFT_COLORS])('%s reads well in every state of a day', (color) => {
    const [bg, fg, softBg, softFg] = ['shift-bg', 'shift-fg', 'soft-bg', 'soft-fg'].map((name) => shift(color, name));
    // Name, number and extras. The disc of today is the same pair the other way round.
    expect(contrast(bg!, fg!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(softBg!, softFg!)).toBeGreaterThanOrEqual(4.5);
    // The ring of the chosen day is drawn over the panel, never over the color.
    expect(contrast(token('ink'), token('surface'))).toBeGreaterThanOrEqual(7);
    // White or black, whichever is better. The arc and the marker of the dial are drawn with it.
    expect(['#ffffff', '#101218']).toContain(fg);
    expect(contrast(bg!, fg!)).toBe(Math.max(contrast(bg!, '#ffffff'), contrast(bg!, '#101218')));
  });

  it.each(['ink', 'muted', 'accent', 'danger'])('%s is readable on every background', (text) => {
    const backgrounds = [token('background'), token('surface'), over(token('muted'), token('surface'), SOFT)];
    if (text === 'ink' || text === 'accent') backgrounds.push(over(token('accent'), token('surface'), SOFT));
    if (text === 'danger') backgrounds.push(over(token('danger'), token('surface'), SOFT));
    for (const background of backgrounds) expect(contrast(token(text), background)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws a day with nothing on it with the base palette', () => {
    expect(contrast(token('ink'), over(token('muted'), token('surface'), SOFT))).toBeGreaterThanOrEqual(7);
    expect(contrast(token('muted'), over(token('muted'), token('surface'), 0.06))).toBeGreaterThanOrEqual(4.5);
  });

  it('draws controls with enough contrast', () => {
    expect(contrast(over(token('muted'), token('surface'), 0.65), token('surface'))).toBeGreaterThanOrEqual(3);
    expect(contrast(token('accent'), token('background'))).toBeGreaterThanOrEqual(3);
    expect(contrast(token('surface'), token('accent'))).toBeGreaterThanOrEqual(4.5);
  });

  it('has only the base colors and the one for errors', () => {
    expect([...tokens.matchAll(/--([a-z-]+): color-mix/g)].map((match) => match[1])).toEqual([
      'background', 'surface', 'accent', 'line', 'ink', 'muted', 'danger',
    ]);
  });
});

it('starts with the background of the app, before and after installing it', () => {
  const background = pair(read('tokens.css'), 'background', 'light');
  expect(readFileSync('index.html', 'utf8')).toContain(`name="theme-color" content="${background}"`);
  const config = readFileSync('vite.config.ts', 'utf8');
  expect(config).toContain(`theme_color: '${background}'`);
  expect(config).toContain(`background_color: '${background}'`);
});
