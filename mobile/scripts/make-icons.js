// Draws every Tierbridge icon from one mark: a building at night with lit gold windows
// (lit windows are paid flats, as on the app's Home screen).
// Writes the phone app's assets and the website's icons. Run: node mobile/scripts/make-icons.js (needs Playwright).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const TEAL = '#176475', DEEP = '#0E4552', GOLD = '#F2C14E';
const WIN = [[11.5, 8.5, 1], [15.5, 8.5, 1], [11.5, 12, 1], [15.5, 12, 0], [11.5, 15.5, 0], [15.5, 15.5, 1]];

// The building in a 30-unit box. `mono` draws a single-colour silhouette with window cut-outs.
function building({ body = DEEP, lit = GOLD, dark = 'rgba(255,255,255,0.14)', door = 'rgba(0,0,0,0.28)', mono = null } = {}) {
  if (mono) {
    const holes = WIN.map(([x, y]) => `M${x} ${y}h3v2.6h-3z`).join('') + 'M13.5 20.5h3V25h-3z';
    return `<path fill-rule="evenodd" fill="${mono}" d="M11.5 6h7a2 2 0 0 1 2 2v17h-11V8a2 2 0 0 1 2-2z${holes}"/>`;
  }
  return `<rect x="9.5" y="6" width="11" height="19" rx="2" fill="${body}"/>`
    + WIN.map(([x, y, on]) => `<rect x="${x}" y="${y}" width="3" height="2.6" rx="0.6" fill="${on ? lit : dark}"/>`).join('')
    + `<rect x="13.5" y="20.5" width="3" height="4.5" rx="0.8" fill="${door}"/>`;
}
// Centre the mark (x 9.5..20.5, y 6..25) in the box, scaled by k.
const place = (k, inner) => `<g transform="translate(15 15.5) scale(${k}) translate(-15 -15.5)">${inner}</g>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30">${body}</svg>`;
const tile = (inner) => svg(`<rect x="1" y="1" width="28" height="28" rx="8" fill="${TEAL}"/>${inner}`);

const ROOT = path.join(__dirname, '..', '..');
const out = {
  // Phone app
  'mobile/assets/icon.png': [1024, svg(`<rect width="30" height="30" fill="${TEAL}"/>${place(1.05, building())}`)],
  'mobile/assets/android-icon-foreground.png': [1024, svg(place(0.92, building()))],
  'mobile/assets/android-icon-monochrome.png': [432, svg(place(0.92, building({ mono: '#FFFFFF' })))],
  'mobile/assets/splash-icon.png': [1024, svg(`<rect x="1" y="1" width="28" height="28" rx="8" fill="#FFFFFF"/>${place(1, building({ body: TEAL, dark: 'rgba(255,255,255,0.18)', door: DEEP }))}`)],
  'mobile/assets/favicon.png': [48, tile(building())],
  // Website (home-screen app and notifications)
  'public/icons/icon-192.png': [192, tile(building())],
  'public/icons/icon-512.png': [512, tile(building())],
  'public/icons/apple-touch-icon.png': [180, svg(`<rect width="30" height="30" fill="${TEAL}"/>${place(1.05, building())}`)],
  'public/icons/maskable-512.png': [512, svg(`<rect width="30" height="30" fill="${TEAL}"/>${place(0.92, building())}`)],
};

(async () => {
  fs.writeFileSync(path.join(ROOT, 'app/icon.svg'), tile(building()) + '\n');
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [file, [size, s]] of Object.entries(out)) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${s.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: path.join(ROOT, file), omitBackground: true });
  }
  await b.close();
  console.log('icons written');
})();
