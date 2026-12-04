// Regenerates the brand images from their sources, with system Chrome:
//   public/og-image.png          from scripts/brand/og.html   (1200x630)
//   public/favicon-16.png, -32   from public/favicon.svg
//   public/apple-touch-icon.png  180, opaque, the mark inset so rounded corners do not touch it
//   public/icon-192.png, -512    full-bleed colour, the mark inside the maskable safe zone
// Run: node scripts/brand/render.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public');
const browser = await chromium.launch({ channel: 'chrome' });

const og = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await og.goto(pathToFileURL(join(here, 'og.html')).href);
await og.waitForSelector('body[data-ready]');
await og.screenshot({ path: join(pub, 'og-image.png'), clip: { x: 0, y: 0, width: 1200, height: 630 } });

const svg = readFileSync(join(pub, 'favicon.svg'), 'utf8');
// `inset` shrinks the mark on its own colour, for icons that get masked or rounded by the system
const icon = async (file, size, inset = 1) => {
  const page = await (await browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })).newPage();
  const art = Math.round((size * inset) / 16) * 16;
  await page.setContent(`<style>html,body{margin:0;height:100%;background:#2431E8}body{display:grid;place-items:center}svg{display:block;width:${art}px;height:${art}px}</style>${svg}`);
  await page.screenshot({ path: join(pub, file), omitBackground: false });
  await page.close();
};
await icon('favicon-16.png', 16);
await icon('favicon-32.png', 32);
await icon('apple-touch-icon.png', 180, 0.8);
await icon('icon-192.png', 192, 0.68);
await icon('icon-512.png', 512, 0.68);
await browser.close();
console.log('brand images written to public/');
