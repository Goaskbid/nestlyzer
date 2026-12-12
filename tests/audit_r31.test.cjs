// r31 (owner 7 Dec: "we still look very homemade and 2005 in the design ... more modern and less AI generated";
// "add a full press kit: facts, ready-made descriptions, logos and screenshots"; the citation boxes must be readable).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));

test('Design: one editorial system for static pages, in the shared stylesheet', () => {
  assert.match(src('build/build_site.mjs'), /read\('src\/css\/r31\.css'\)/);
  const c = src('src/css/r31.css');
  assert.match(c, /main\.page>\.facts \.fact\{background:none/); assert.match(c, /main\.page>\.card,main\.page>details\.card\{background:none/);
  assert.match(src('src/rk/rk.js'), /rk-more/);
});

test('Press kit: logos, screenshots and one reproducible download are in the published assets', () => {
  for (const f of ['nestlyzer-logo', 'nestlyzer-logo-white', 'nestlyzer-logo-on-navy', 'nestlyzer-mark']) for (const x of ['svg', 'png']) assert.ok(has('assets/press/' + f + '.' + x), f + '.' + x);
  for (const f of ['home', 'app-map', 'atlas-world', 'atlas-switzerland', 'place-page', 'ranking-page', 'phone-place', 'phone-atlas']) {
    const p = 'assets/press/nestlyzer-' + f + '.jpg'; assert.ok(has(p), p); const b = fs.readFileSync(path.join(R, p));
    assert.ok(b[0] === 0xff && b[1] === 0xd8, p + ' is a JPEG'); assert.ok(b.length < 400 * 1024, p + ' stays small');
  }
  assert.ok(has('assets/press/nestlyzer-press-kit.zip')); assert.match(src('tools/make_press_kit.py'), /\(2026, 12, 7, 0, 0, 0\)/);
  for (const f of fs.readdirSync(path.join(R, 'assets/press')).filter((f) => f.endsWith('.svg'))) assert.doesNotMatch(src('assets/press/' + f), /<text/, f + ': the wordmark is outlined, no font needed');
});

test('Press kit page: facts, ready-made descriptions with copy buttons, logos, screenshots, citations', () => {
  const b = src('build/build_site.mjs');
  assert.match(b, /title: 'Press kit: facts, logos and screenshots \| Nestlyzer'/); assert.match(b, /href="\/press\/">Press kit</);
  assert.match(src('src/top/top.js'), /closest\('\[data-copy\]'\)/);
  if (!has('press/index.html')) return;
  const p = src('press/index.html');
  for (const id of ['descriptions', 'logos', 'screenshots', 'cite', 'reuse', 'contact']) assert.match(p, new RegExp('id="' + id + '"'), id);
  assert.equal((p.match(/class="pk-copy" data-copy=/g) || []).length, 7, 'four descriptions and three citations can be copied');
  assert.match(p, /href="\/assets\/press\/nestlyzer-press-kit\.zip" download/);
  for (const m of p.matchAll(/(?:src|href)="(\/assets\/press\/[^"]+)"/g)) assert.ok(has(m[1].slice(1)), m[1] + ' exists');
  assert.equal((p.match(/<figure class="pk-shot/g) || []).length, 8); assert.equal((p.match(/<figure class="pk-logo"/g) || []).length, 4);
  assert.doesNotMatch(p, /<code>/, 'citations are boxes with their own colours, not bare code');
});

test('Citation boxes set their own ink and paper (readable in light and dark)', () => {
  const c = src('src/css/r31.css');
  assert.match(c, /\.pk-cite\{[^}]*background:var\(--surface-2\)/); assert.match(c, /\.pk-cite p\{color:var\(--ink\)/);
});

// owner 7 Dec: "atlas and site take forever to load", "atlas is unusable this way", "i instructed to always load some in
// the back", "chart of the day needs really strong explanations; a nice non AI sounding text for all charts".
test('Atlas speed: hexes are filled in short paths (one 100,000-cell path took Chrome 19 s on the world map)', () => {
  const r = src('src/atlas-explorer/renderer.js');
  assert.match(r, /q0 \+= 160/); assert.doesNotMatch(r, /byC\[c\]\.forEach\(function \(j\) \{ hexPath/);
});
test('Atlas: shard files are read as published (gzipped); r31 asked for the plain copy, which the site does not publish (Benelux broke)', () => {
  const e = src('src/atlas-explorer/explorer.js');
  assert.doesNotMatch(e, /\/data\/[cx]\/'\+(cc|state\.country)\+'\.json',\{plain:true\}/); assert.match(e, /'\/data\/c\/'\+cc\+'\.json\.gz'/);
});
test('Background loading: every page warms the Atlas when the browser is idle, except on data saver or 2G', () => {
  const t = src('src/top/top.js'); assert.match(t, /requestIdleCallback/); assert.match(t, /saveData/);
});
test('Charts explain themselves: a plain reading on bars, before-and-after and small multiples; the chart of the day carries it', () => {
  const c = src('build/insights_charts.mjs');
  for (const f of ['barsRead', 'arrowsRead', 'multiplesRead']) assert.match(c, new RegExp('function ' + f));
  assert.match(c, /<b>What it shows\.<\/b>/);
  assert.match(src('build/insights.mjs'), /ins-today-why/); assert.match(src('build/build_site.mjs'), /Why it matters\./); assert.match(src('src/today/today.js'), /What the chart shows\./);
  assert.doesNotMatch(src('build/insights.mjs'), / — \$\{/, 'no dash-joined captions');
  if (has('insights/cost-of-living/index.html')) assert.match(src('insights/cost-of-living/index.html'), /class="ins-read"/);
});
test('Widgets for other websites: place card, best places and place search, with a visible credit link (owner: "we need backlinks")', () => {
  const b = src('build/build_site.mjs'), w = src('src/embed/widget.html'), e = src('src/embed/builder.js');
  assert.match(b, /write\('data\/embed\/' \+ cc \+ '\.json'/); assert.match(b, /page\(\{ p: '\/embed\/'/); assert.match(b, /href="\/partners\/">Partners and widgets/);   // r34: the footer points to the partner hub
  for (const k of ["w==='place'", "w==='search'"]) assert.ok(w.includes(k), k);
  assert.match(w, /noindex/); assert.match(w, /credentials:'omit'/); assert.doesNotMatch(w, /https?:\/\/(?!nestlyzer\.com)[a-z]/i, 'nothing loaded from other hosts');
  assert.match(e, /<p style="font:13px\/1\.4 system-ui,sans-serif;margin:6px 0 0"><a href="/, 'the code carries a plain link back');
  for (const k of ['town', 'agency', 'estate', 'school', 'press', 'operator']) assert.match(e, new RegExp(k + ': \\['));
  assert.match(src('cloudflare/_headers'), /\/embed\/w\/\*\n  ! X-Frame-Options/);
  assert.match(src('src/top/top.js'), /nz-share-b/); assert.match(src('src/top/top.js'), /embed\/w\/?/);
});
