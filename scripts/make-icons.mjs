// Draws the app icon at the sizes iOS and Android need. Run: npm run icons
import { chromium } from '@playwright/test';

const INK = '#25143f';
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#ffd84d"/>
  <g stroke="${INK}" stroke-width="17">
    <circle cx="350" cy="372" r="58" fill="#62cef7"/>
    <circle cx="336" cy="206" r="84" fill="#bfa4ff"/>
    <circle cx="186" cy="282" r="118" fill="#ff8f70"/>
  </g>
  ${dot(130, 282, 19)}${dot(186, 282, 19)}${dot(242, 282, 19)}
  ${dot(346, 200, 23)}
</svg>`;

const browser = await chromium.launch();
for (const [file, size] of [['public/icon-512.png', 512], ['public/icon-192.png', 192], ['public/apple-touch-icon.png', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}</body>`);
  await page.screenshot({ path: file });
  await page.close();
}
await browser.close();
