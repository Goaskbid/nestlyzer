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
