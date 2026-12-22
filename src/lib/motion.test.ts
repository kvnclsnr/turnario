import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { EASE_LAYOUT, EASE_OUT, TIME } from './motion';

it('moves the same from code and from the styles', () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  for (const [name, seconds] of Object.entries(TIME)) expect(tokens).toContain(`--time-${name}: ${Math.round(seconds * 1000)}ms;`);
  expect(tokens).toContain(`--ease-out: cubic-bezier(${EASE_OUT.join(', ')});`);
  expect(tokens).toContain(`--ease-layout: cubic-bezier(${EASE_LAYOUT.join(', ')});`);
});
