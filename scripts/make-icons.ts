/** Genera los PNG del icono a partir de public/icons/icon.svg con el Chromium preinstalado. */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/paths.ts';

const svg = fs.readFileSync(path.join(ROOT, 'public/icons/icon.svg'), 'utf8');
const maskable = svg
  .replace('rx="96"', 'rx="0"')
  .replace('r="188"', 'r="150"')
  .replace('font-size="230"', 'font-size="184"')
  .replace('y="338"', 'y="321"');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, src, size] of [
  ['icon-192.png', svg, 192],
  ['icon-512.png', svg, 512],
  ['icon-maskable-512.png', maskable, 512],
] as const) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  await page.screenshot({ path: path.join(ROOT, 'public/icons', name), omitBackground: true });
}
await browser.close();
console.log('Iconos generados.');
