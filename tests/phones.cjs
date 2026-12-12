// r27: phone and tablet matrix. Real device profiles (size, pixel ratio, touch, mobile user agent) in Chromium.
// Checks the owner's standing UI rules on every key page: no horizontal scrolling, nothing overlapping among the
// fixed controls, opens at the top, a back-to-top button on long pages, the five-site line in the footer, no script errors.
// Usage: node tests/phones.cjs http://localhost:PORT
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8787';
const DEV = ['iPhone SE', 'iPhone 14 Pro Max', 'iPhone 14 Pro Max landscape', 'Pixel 7', 'Galaxy S9+', 'iPad Mini'];
const PAGES = [
  ['home', '/', { long: true, studio: true }],
  ['country', '/germany/', { long: true, studio: true, poster: true }],
  ['place', '/germany/brandenburg/cottbus-chosebuz/', { long: true, studio: true, poster: true }],
  ['ranking', '/rankings/households/de/budget/', { long: true, poster: true }],
  ['capabilities', '/capabilities/', { long: true, studio: true }],
  ['about', '/about/', { long: true, studio: true }],
  ['poster', '/poster/?u=' + encodeURIComponent('/germany/brandenburg/cottbus-chosebuz/'), { posterPage: true }],
  ['atlas', '/atlas/explorer/?country=DE', { atlas: true }],
  // r34: the new pages (data-depth and facts tables overflowed on phones before the shared .cmp-tw rule)
  ['compare', '/compare/', { long: true }],
  ['maps', '/maps/', { long: true }],
  ['data-depth', '/data-depth/', { long: true }],
  ['facts', '/facts/', { long: true }],
  ['partners', '/partners/', { long: true }],
  ['partners-municipalities', '/partners/municipalities/', { long: true }],
  ['embed', '/embed/', {}],
];
const ok = [], bad = [];
const t = (n, c, i) => (c ? ok : bad).push(n + (c ? '' : ' :: ' + JSON.stringify(i).slice(0, 300)));
const inter = (a, b) => !(a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1);
(async () => {
  const br = await chromium.launch();
  for (const dn of DEV) {
    const d = { ...devices[dn] }; delete d.defaultBrowserType;
    const ctx = await br.newContext(d);
    for (const [name, path, o] of PAGES) {
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      const tag = dn + ' ' + name;
      try {
        await p.goto(BASE + path, { waitUntil: 'load', timeout: 60000 });
        await p.waitForTimeout(o.atlas ? 6000 : o.posterPage ? 2500 : 900);
        // close a consent banner the same way a visitor would, so it does not count as an overlap
        const nec = p.locator('#consent button', { hasText: /Only necessary/i }); if (await nec.count() && await nec.first().isVisible()) { await nec.first().click(); await p.waitForTimeout(200); }
        const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, w: innerWidth, y: scrollY }));
        t(tag + ': no horizontal scroll', Math.max(m.sw, m.bw) <= m.w + 1, m);
        t(tag + ': opens at the top', m.y === 0, m.y);
        if (o.studio) t(tag + ': five-site line in the footer', await p.locator('.studio-line, .studio').count() > 0, null);
        if (o.poster) t(tag + ': poster link', await p.locator('.nz-poster-l a').count() === 1, null);
        if (o.posterPage) {
          const pr = await p.evaluate(() => { const a = document.querySelector('.pp'), q = document.querySelector('.pq-code'); if (!a || !q) return null; const r = a.getBoundingClientRect(), qr = q.getBoundingClientRect(); return { pw: r.width, w: innerWidth, q: qr.width, inside: qr.right <= r.right + 1 && qr.bottom <= r.bottom + 1 }; });
          t(tag + ': poster renders with its QR code inside', pr && pr.inside && pr.pw <= pr.w && pr.q > 60, pr);
        }
        if (o.atlas) {
          const a = await p.evaluate(() => { const g = (s) => { const e = document.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null; }; return { quick: g('#nx-quick'), zoom: g('.nx-zoom'), world: !!document.querySelector('#nx-world'), meta: g('.nx-map-meta') }; });
          t(tag + ': quick measures clear of the zoom buttons', a.quick && a.zoom && !inter(a.quick, a.zoom), a);
          t(tag + ': quick measures clear of the place count', a.quick && a.meta && !inter(a.quick, a.meta), a);
          t(tag + ': World button', a.world, a);
        }
        if (o.long) {
          await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(500);
          const top = await p.evaluate(() => { const b = document.querySelector('.nz-top'); return b ? getComputedStyle(b).opacity === '1' && b.classList.contains('on') : false; });
          t(tag + ': back-to-top button on a long page', top, null);
        }
        // overlap among visible fixed controls (header excluded: it spans the width by design)
        const ov = await p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); if (!(s.position === 'fixed' || s.position === 'sticky') || s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.width < innerWidth * .9; }).map((e) => { const r = e.getBoundingClientRect(); return { n: (e.className && e.className.baseVal === undefined ? e.className : e.tagName) + '', l: r.left, r: r.right, t: r.top, b: r.bottom, e }; });
          const hit = []; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], b = els[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue; if (!(a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1)) hit.push(a.n + ' x ' + b.n); } return hit; });
        t(tag + ': no overlapping fixed controls', ov.length === 0, ov);
        t(tag + ': no script errors', errs.length === 0, errs);
      } catch (e) { t(tag + ': loads', false, e.message); }
      await p.close();
    }
    await ctx.close();
  }
  await br.close();
  ok.forEach((x) => console.log('  ok  ' + x)); bad.forEach((x) => console.log('  FAIL ' + x));
  console.log(`PHONES: ${ok.length} passed, ${bad.length} failed (${DEV.length} devices x ${PAGES.length} pages)`);
  process.exit(bad.length ? 1 : 0);
})();
