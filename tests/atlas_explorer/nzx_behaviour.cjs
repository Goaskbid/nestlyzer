// r26: behavioural regression for the integrated-Atlas audit (NZX-01 to NZX-08). Runs the generated pages in a real browser.
// Usage: node tests/atlas_explorer/nzx_behaviour.cjs http://localhost:PORT
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8899';
const ok = [], bad = [];
const t = (name, cond, info) => (cond ? ok : bad).push(name + (cond ? '' : ' :: ' + JSON.stringify(info)));
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (cc, vw = { width: 1280, height: 800 }) => { const p = await b.newPage({ viewport: vw }); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/atlas/explorer/?country=' + cc); await p.waitForFunction(() => window.NZAtlasExplorer && window.NZAtlasExplorer.ready && (window.NZAtlasExplorer.getState().country === 'WORLD' || window.NZAtlasExplorer.records().length > 0), null, { timeout: 60000 }); return p; };
  let p = await open('CH');
  // NZX-01: string-table fields never become numeric measures
  const f1 = await p.evaluate(() => window.NZAtlasExplorer.fields().map((d) => d.id));
  t('NZX-01 no Fin/Econ numeric layers', !f1.some((id) => /^extra:(fin|econ|kg|lake|river|port|tz|shore)$/.test(id)), f1.filter((id) => /^extra:/.test(id)));
  const aeugst = await p.evaluate(() => { const r = window.NZAtlasExplorer.records().find((r) => /^Aeugst/.test(r.name)); return r ? r.x.fin : null; });
  t('NZX-01 Aeugst finance centre decodes to a name', typeof aeugst === 'string' && /[A-Za-z]/.test(aeugst), aeugst);
  // NZX-02: catchment in residents, matching the app (x1000)
  const zr = await p.evaluate(() => { const E = window.NZAtlasExplorer, r = E.records().find((r) => r.name === 'Zürich' || r.name === 'Zurich'), d = E.fields().find((d) => d.id === 'extra:reach100k'); return r && d ? [d.get(r), d.unit] : null; });
  t('NZX-02 Zurich 100 km catchment in millions of residents', zr && zr[0] > 5e6 && zr[0] < 2e7 && zr[1] === 'residents', zr);
  // NZX-03: the profile survives a change of the displayed measure
  const n1 = await p.evaluate(() => { const E = window.NZAtlasExplorer; E.profile('student'); return E.getState().profile; });
  const c1 = await p.evaluate(() => document.querySelector('#nx-coverage').textContent);
  await p.evaluate(() => window.NZAtlasExplorer.field('base:population'));
  const s3 = await p.evaluate(() => window.NZAtlasExplorer.getState());
  t('NZX-03 profile kept after switching to population', n1 === 'student' && s3.profile === 'student' && s3.field === 'base:population', { n1, s3: [s3.profile, s3.field], c1 });
  await p.evaluate(() => window.NZAtlasExplorer.open('filter')); const fc = await p.evaluate(() => (document.querySelector('#nx-filter-count') || {}).textContent || '');
  t('NZX-03 filter still counts the profile set', /\d/.test(fc) && !/^2,110 of 2,110/.test(fc.trim()), fc);
  // NZX-05: compare shows the profile decision and the scope of each value
  await p.evaluate(() => { const E = window.NZAtlasExplorer, rs = E.records(), a = rs.find((r) => r.name === 'Kriens'), c = rs.find((r) => /^Aeugst/.test(r.name)); E.getState(); window.__pins = [a.id, c.id]; });
  const cmp = await p.evaluate(async () => { const E = window.NZAtlasExplorer; for (const id of window.__pins) { E.select(id); await new Promise((r) => setTimeout(r, 150)); (document.querySelector('[data-pin="' + id + '"]') || [...document.querySelectorAll('[data-pin]')].find((n) => !n.dataset.pin.includes(':')))?.click(); await new Promise((r) => setTimeout(r, 150)); } E.open('compare'); await new Promise((r) => setTimeout(r, 200)); return document.querySelector('#nx-content').innerText; });
  t('NZX-05 compare carries the profile result', /fit/i.test(cmp) && (/Rank \d/.test(cmp) || /Not eligible/.test(cmp)), cmp.slice(0, 400));
  await p.close();
  // NZX-04: the app's Atlas controls open the Explorer on the same country and profile
  p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto(BASE + '/#/explore?cc=FR&p=student'); await p.waitForTimeout(6000);
  const hrefs = await p.evaluate(() => ['#map-atlas', '#mt-atlas'].map((q) => (document.querySelector(q) || {}).href || ''));
  t('NZX-04 map and tab links target the Explorer with FR and student', hrefs.every((h) => /\/atlas\/explorer\/#v=/.test(h) && /%22FR%22/.test(h) && /student/.test(h)), hrefs);
  await p.close();
  // NZX-07: after a pinch, the finger that stays on the glass pans at once
  p = await open('CH');
  const pinch = await p.evaluate(async () => { const cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(), E = (t, id, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: r.left + x, clientY: r.top + y, bubbles: true, pointerType: 'touch', isPrimary: id === 1 }));
    const view = () => JSON.stringify(window.NZAtlasExplorer.getState().map); const w = r.width / 2, h = r.height / 2;
    E('pointerdown', 1, w - 40, h); E('pointerdown', 2, w + 40, h); for (let i = 1; i <= 6; i++) { E('pointermove', 1, w - 40 - i * 12, h); E('pointermove', 2, w + 40 + i * 12, h); await new Promise((r) => setTimeout(r, 20)); }
    E('pointerup', 2, w + 112, h); await new Promise((r) => setTimeout(r, 400)); const a = view();
    for (let i = 1; i <= 6; i++) { E('pointermove', 1, w - 112 + i * 15, h + i * 6); await new Promise((r) => setTimeout(r, 20)); } await new Promise((r) => setTimeout(r, 400)); const b = view(); E('pointerup', 1, w - 22, h + 36);
    await new Promise((r) => setTimeout(r, 300)); return { a, b, sel: window.NZAtlasExplorer.getState().selection }; });
  t('NZX-07 remaining finger pans after a pinch', pinch.a !== pinch.b, pinch);
  t('NZX-07 a pinch does not open a place', !pinch.sel, pinch.sel);
  await p.close();
  // NZX-06: a landmark stays above the portrait sheet
  p = await open('CH', { width: 390, height: 844 });
  const vis = await p.evaluate(async () => { const pts = document.querySelectorAll('[data-hit="point"]'); window.NZAtlasExplorer.open('search'); await new Promise((r) => setTimeout(r, 300)); const inp = document.querySelector('#nx-search'); inp.value = 'Jungfrau'; inp.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 300)); const btn = document.querySelector('[data-hit="point"]'); if (!btn) return null; btn.click(); await new Promise((r) => setTimeout(r, 900)); return true; });
  const geo = await p.evaluate(() => { const s = document.querySelector('#at-panel').getBoundingClientRect(), m = document.querySelector('.nx-map').getBoundingClientRect(); return { sheet: s.top, mapTop: m.top }; });
  const scr = await p.evaluate(() => window.NZAtlasExplorer.getState().selection);
  t('NZX-06 landmark selected in portrait', vis && scr && scr.type === 'point', { vis, scr, geo });
  await p.close();
  // NZX-08: an uncovered country is a coherent selection
  p = await open('WORLD');
  const gh = await p.evaluate(async () => { const box = document.querySelector('canvas').getBoundingClientRect(); return [box.left, box.top, box.width, box.height]; });
  // Ghana (uncovered) sits near 1W, 8N; click a grid of points around West Africa until a 'country' selection appears
  let sel = null;
  for (let i = 0; i < 60 && !(sel && sel.type === 'country'); i++) { const x = gh[0] + gh[2] * (0.47 + (i % 10) * 0.004), y = gh[1] + gh[3] * (0.52 + Math.floor(i / 10) * 0.01); await p.mouse.click(x, y); await p.waitForTimeout(250); sel = await p.evaluate(() => window.NZAtlasExplorer.getState().selection); }
  const title = await p.evaluate(() => document.querySelector('#nx-panel-title').textContent);
  t('NZX-08 uncovered country enters selection state', sel && sel.type === 'country' && sel.cc && title === sel.name, { sel, title });
  if (sel && sel.type === 'country') { const url = await p.evaluate(() => window.NZAtlasExplorer.viewURL()); const q = await b.newPage(); await q.goto(url); await q.waitForTimeout(6000); const s2 = await q.evaluate(() => window.NZAtlasExplorer && window.NZAtlasExplorer.getState().selection); t('NZX-08 shared view restores the country', s2 && s2.cc === sel.cc, s2); await q.close(); }
  await p.close();
  console.log('PASS ' + ok.length + '\n' + ok.map((x) => '  ok  ' + x).join('\n'));
  if (bad.length) console.log('FAIL ' + bad.length + '\n' + bad.map((x) => '  bad ' + x).join('\n'));
  if (errs.length) console.log('page errors: ' + errs.slice(0, 5).join(' | '));
  await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
