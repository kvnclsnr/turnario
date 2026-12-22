import { existsSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { LOGO_BACKGROUND, LOGO_COLOR, LOGO_PATH, LOGO_PATH_SMALL, LOGO_SCALE } from './logoShape';

describe('logo', () => {
  it('is one closed shape', () => {
    for (const path of [LOGO_PATH, LOGO_PATH_SMALL]) {
      expect(path).not.toContain('NaN');
      expect(path.match(/[Mz]/g)).toEqual(['M', 'z']);
    }
  });

  it('keeps the ring inside the circle that Android can crop to', () => {
    expect(191.5 * LOGO_SCALE.maskable).toBeLessThan(512 * 0.4);
  });

  it('uses the accent of the app, in one color, and the icons are up to date', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    expect(tokens).toContain(`--accent: color-mix(in srgb, ${LOGO_BACKGROUND},`);
    for (const [file, path] of [['public/icons/logo.svg', LOGO_PATH], ['public/favicon.svg', LOGO_PATH_SMALL]] as const) {
      const svg = readFileSync(file, 'utf8');
      expect([...new Set(svg.match(/#[0-9a-f]{6}/g))]).toEqual([LOGO_BACKGROUND, LOGO_COLOR]);
      expect(svg).toContain(path);
    }
  });

  it('comes with every file of the manifest, and the notice of Tabler Icons stays', () => {
    const icons = [...readFileSync('vite.config.ts', 'utf8').matchAll(/src: '(\/icons\/[^']+)'/g)].map((match) => match[1]);
    expect(icons).toHaveLength(5);
    for (const icon of icons) expect(existsSync(`public${icon}`), icon).toBe(true);
    expect(readFileSync('public/third-party-notices.txt', 'utf8')).toMatch(/MIT License\s+Copyright \(c\) .*Paweł Kuna/);
  });
});
