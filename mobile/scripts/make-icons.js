// Renders the app icon, adaptive icon layers, splash mark and favicon from the Tierbridge mark.
// Run: node scripts/make-icons.js
const { chromium } = require('playwright');
const path = require('path');
const BRAND = '#176475';
const mark = (color, sw = 2) => `<path d="M8 21V12m7 9V9m7 12v-6M7 21h16" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
// The mark spans x 7..23, y 9..21 in a 30-unit box; centre it in a 30x30 box.
const centred = (color, sw) => `<g transform="translate(0,0.0)">${mark(color, sw)}</g>`;
const svgs = {
  'icon.png': [1024, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="${BRAND}"/><g transform="translate(15 15) scale(1.0) translate(-15 -15)">${centred("#fff", 1.9)}</g></svg>`],
  'android-icon-foreground.png': [1024, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><g transform="translate(15 15) scale(0.82) translate(-15 -15)">${centred('#fff', 2)}</g></svg>`],
  'android-icon-monochrome.png': [432, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><g transform="translate(15 15) scale(0.82) translate(-15 -15)">${centred('#fff', 2)}</g></svg>`],
  'splash-icon.png': [1024, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect x="1" y="1" width="28" height="28" rx="8" fill="#fff"/>${centred(BRAND, 2)}</svg>`],
  'favicon.png': [48, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect x="1" y="1" width="28" height="28" rx="8" fill="${BRAND}"/>${centred('#fff', 2)}</svg>`],
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [file, [size, svg]] of Object.entries(svgs)) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: path.join(__dirname, '..', 'assets', file), omitBackground: true });
  }
  await b.close();
})();
