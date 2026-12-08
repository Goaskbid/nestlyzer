/* r31 press screenshots, reproducible: serve the built site (node tests/serve.mjs _site 8791) and run
   node tools/make_press_shots.cjs [base]. Writes assets/press/nestlyzer-*.jpg, then run tools/make_press_kit.py. */
const { chromium } = require('playwright'), path = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:8791', OUT = path.join(__dirname, '..', 'assets', 'press');
const DESK = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, PHONE = { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SHOTS = [
  ['home', '/', DESK],
  ['app-map', '/#/explore?cc=CH&p=young_family', DESK, async (p) => { await p.waitForTimeout(8000); }],
  ['atlas-world', '/atlas/explorer/?country=WORLD', DESK, 'atlas'],
  ['atlas-switzerland', '/atlas/explorer/?country=CH', DESK, 'atlas'],
  ['place-page', '/switzerland/zurich/meilen/', DESK],
  ['ranking-page', '/rankings/households/', DESK],
  ['phone-place', '/switzerland/zurich/meilen/', PHONE],
  ['phone-atlas', '/atlas/explorer/?country=CH', PHONE, 'atlas'],
];
(async () => {
  const b = await chromium.launch();
  for (const [name, url, dev, wait] of SHOTS) {
    const ctx = await b.newContext(Object.assign({ colorScheme: 'light' }, dev));
    await ctx.addInitScript(() => { try { localStorage.setItem('nz:atlas-theme-n', '-1'); window.NZ_NO_TOUR = 1; localStorage.setItem('nz:consent2', JSON.stringify({ v: 2, a: false, d: false })); } catch (e) {} });
    const p = await ctx.newPage(); await p.goto(BASE + url, { waitUntil: 'load', timeout: 120000 });
    if (wait === 'atlas') await p.waitForFunction(() => window.NZAtlasExplorer && NZAtlasExplorer.ready, null, { timeout: 120000 }).then(() => p.waitForTimeout(2500));
    else if (typeof wait === 'function') await wait(p); else await p.waitForTimeout(2500);
    await p.screenshot({ path: path.join(OUT, 'nestlyzer-' + name + '.jpg'), type: 'jpeg', quality: 78 });
    console.log('shot', name); await ctx.close();
  }
  await b.close();
})();
