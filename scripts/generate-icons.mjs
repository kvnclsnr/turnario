// Builds every icon from the drawing in src/components/logoShape.ts. Run with `pnpm icons`.
import { mkdir, writeFile } from 'node:fs/promises';

import sharp from 'sharp';

import {
  LOGO_BACKGROUND, LOGO_COLOR, LOGO_PATH, LOGO_PATH_SMALL, LOGO_SCALE, logoTransform,
} from '../src/components/logoShape.ts';

const drawing = (path, scale = LOGO_SCALE.regular) => {
  const transform = logoTransform(scale);
  return `  <path fill="${LOGO_COLOR}"${transform ? ` transform="${transform}"` : ''} d="${path}"/>\n`;
};
const background = (radius) => `  <rect width="512" height="512"${radius ? ` rx="${radius}"` : ''} fill="${LOGO_BACKGROUND}"/>\n`;
const svg = (content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">\n${content}</svg>\n`;

const logo = svg(background(116) + drawing(LOGO_PATH));
const favicon = svg(background(116) + drawing(LOGO_PATH_SMALL));
// iPhones round the corners themselves.
const square = svg(background(0) + drawing(LOGO_PATH));
const maskable = svg(background(0) + drawing(LOGO_PATH, LOGO_SCALE.maskable));
const monochrome = svg(drawing(LOGO_PATH, LOGO_SCALE.maskable));

const render = (source, size, file) =>
  sharp(Buffer.from(source), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);

await mkdir('public/icons', { recursive: true });
await Promise.all([
  writeFile('public/favicon.svg', favicon),
  writeFile('public/icons/logo.svg', logo),
  render(logo, 192, 'public/icons/icon-192.png'),
  render(logo, 512, 'public/icons/icon-512.png'),
  render(maskable, 192, 'public/icons/maskable-192.png'),
  render(maskable, 512, 'public/icons/maskable-512.png'),
  render(monochrome, 512, 'public/icons/monochrome-512.png'),
  render(square, 180, 'public/apple-touch-icon.png'),
]);
