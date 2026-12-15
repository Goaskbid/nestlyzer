/* r41 (owner 14 Dec: "caucasus hex map cant be clicked and who knows what else isnt working"): opens EVERY Atlas map of the
   published site (world, every country, every country group and focus area) and taps the map on a grid of points.
   A map passes only if at least one tap on land opens a place, region or country card with its content (a place card
   that opens empty fails: the r40 group maps opened empty cards because the place id carried the group code),
   no page error happens and no request fails. atlas_published.cjs only proved that each map opens.
     node tests/atlas_clicks.cjs [_site] [CC,CC,...] */
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const SITE = path.resolve(process.argv[2] || '_site'), PORT = 8794, B = 'http://127.0.0.1:' + PORT;
const man = JSON.parse(fs.readFileSync(path.join(SITE, 'assets/atlas-explorer/manifest.json'), 'utf8'));
// every group and focus area (they share one code path that broke twice), the world and a spread of single countries
// (one code path; NZ_CLICK_ALL=1 taps all of them, about 3 hours); phone taps on a sample of each kind
let views = process.env.NZ_CLICK_ALL ? ['WORLD'].concat(man.countries.map((c) => c.cc), (man.groups || []).map((g) => 'G-' + g.id))
  : ['WORLD', 'CH', 'DE', 'FR', 'US', 'BR', 'JP', 'IN', 'AM', 'ZA'].concat((man.groups || []).map((g) => 'G-' + g.id));
const PHONE = new Set(['WORLD', 'CH', 'US', 'G-caucasus_central_asia', 'G-dach', 'G-new_england', 'G-bos_wash', 'G-london']);
if (process.argv[3]) views = process.argv[3].split(',');
(async () => {
  const srv = spawn('node', [path.join(__dirname, 'serve.mjs'), SITE, String(PORT)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch(); let fails = 0;
  for (const v of views) {
    for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844, isMobile: true, hasTouch: true }].filter((x) => !x.isMobile || process.env.NZ_CLICK_ALL || PHONE.has(v) || process.argv[3])) {
      const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch }), p = await ctx.newPage(), bad = [];
      p.on('pageerror', (e) => bad.push('error ' + e.message.slice(0, 90))); p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(B)) bad.push(r.status() + ' ' + r.url().slice(B.length)); });
      let hits = 0, tried = 0, empty = 0;
      try {
        await p.goto(B + '/atlas/explorer/?country=' + v, { timeout: 60000 }); await p.waitForFunction(() => window.NZAtlasExplorer && NZAtlasExplorer.ready, null, { timeout: 120000 });
        const opened = await p.evaluate(() => NZAtlasExplorer.debug().country); if (opened !== v) bad.push('opened ' + opened + ' instead of ' + v);   // r41: the Caucasus group silently fell back to the world map
        await p.evaluate(() => { window.__sel = 0; window.__empty = 0; document.addEventListener('nz-explorer:select', (e) => { const t = e.detail && e.detail.type; setTimeout(() => { const ins = document.querySelector('#nx-inspector'); if (t === 'place' && !(ins && ins.textContent.trim().length > 20)) window.__empty++; else window.__sel++; }, 60); }); });
        const cv = await p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].filter((c) => c.getBoundingClientRect().width > 200).sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0]; if (!c) return null; const r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
        if (!cv) bad.push('no map canvas');
        else for (const fy of [0.3, 0.45, 0.6]) for (const fx of [0.3, 0.45, 0.6, 0.75]) {
          const x = cv[0] + cv[2] * fx, y = cv[1] + cv[3] * fy;
          const top = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.tagName; }, [x, y]);
          if (top !== 'CANVAS') continue; tried++;
          if (vp.hasTouch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
          await p.waitForTimeout(150); hits = await p.evaluate(() => window.__sel); empty = await p.evaluate(() => window.__empty); if (hits) break;
        }
      } catch (e) { bad.push('timeout ' + e.message.slice(0, 60)); }
      if (empty) bad.push(empty + ' taps opened an empty place card');
      const pass = hits > 0 && !bad.length; if (!pass) fails++;
      console.log((pass ? 'ok   ' : 'FAIL ') + v + ' ' + (vp.isMobile ? 'phone' : 'desktop') + ' taps ' + tried + ' cards ' + hits + (bad.length ? ' :: ' + bad.slice(0, 3).join(' | ') : ''));
      await ctx.close();
    }
  }
  await b.close(); srv.kill();
  console.log('ATLAS CLICK TEST: ' + (fails ? 'FAIL' : 'PASS') + ' (' + views.length + ' maps, desktop and phone)'); process.exit(fails ? 1 : 0);
})();
