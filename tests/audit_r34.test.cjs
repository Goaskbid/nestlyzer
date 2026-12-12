// r34 (owner 8-12 Dec): compare countries with moving bubbles, region maps and the debt map, data depth and fair
// cross-country scores, partner programme with live widgets, observed-reality evidence, public e-mail address.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));
test('Public contact: info@nestlyzer.com only; the private address is gone from every source file', () => {
  for (const f of ['build/build_site.mjs', 'src/js/40-place.js', 'src/more/more.js', 'src/more/booklet.js', 'NOTICE.md']) { assert.doesNotMatch(src(f), /icloud\.com/, f); }
  assert.match(src('build/build_site.mjs'), /mailto:info@nestlyzer\.com/); assert.match(src('tests/site_integrity.py'), /no private e-mail address on public pages/);
  assert.match(src('ads.txt'), /pub-2870312071451207/, 'AdSense untouched');
});
test('Fair cross-country scores: the same tail for every country and a floor for thin data', () => {
  const g = src('build/build_global_rank.js'); assert.match(g, /FAIR_N = \+\(process\.env\.NZ_FAIRN \|\| 400\)/); assert.match(g, /DFLOOR = \+\(process\.env\.NZ_DFLOOR \|\| 0\.8\)/);
  assert.match(src('build/build_site.mjs'), /p: '\/data-depth\/'/);
  if (has('data/rank/global.json')) { const G = JSON.parse(src('data/rank/global.json')); let ch = 0, n = 0; for (const v of Object.values(G.scopes.world.profiles)) for (const t of v.top.slice(0, 20)) { n++; if (t[0].slice(0, 2) === 'CH') ch++; } assert.ok(ch / n < 0.16, 'Switzerland holds ' + ch + ' of ' + n + ' worldwide top-20 places'); }
});
test('Compare countries: side by side, moving bubbles, sortable table, from the World Bank file', () => {
  const c = src('src/compare/compare.js'); assert.match(c, /function bubbles\(\)/); assert.match(c, /function vs\(\)/); assert.match(c, /function table\(\)/); assert.match(c, /prefers-reduced-motion/);
  const d = JSON.parse(src('build/source/compare_countries.json')); assert.ok(d.c.length > 180 && d.ind.length >= 18 && d.y0 === 1990);
  assert.match(src('build/build_site.mjs'), /p: '\/compare\/'/); assert.match(src('build/world_page.mjs'), /href="\/compare\/"/);
});
test('Region maps: eight Europe maps, a world debt map, map of the day on the home page, maps on country pages', () => {
  const m = src('build/region_maps.mjs'), b = src('build/build_site.mjs'); assert.match(m, /export const MAPS = \[/); assert.match(m, /export function worldMap/); assert.match(m, /n_poverty_region/);
  assert.match(b, /id="mapday-h">Map of the day/); assert.match(b, /in maps<\/h2>/); assert.match(b, /p: '\/maps\/'/); assert.match(b, /Where governments owe the most/);
});
test('Partner programme: six widget kinds, live presets, five partner pages and install help', () => {
  const w = src('src/embed/widget.html'), e = src('src/embed/builder.js'), b = src('build/build_site.mjs');
  for (const k of ["w==='place'", "w==='climate'", "w==='compare'", "w==='search'", "w==='map'"]) assert.ok(w.includes(k), k);
  assert.match(e, /function pickDefault\(d, slot\)/); for (const s of ['municipalities', 'relocation', 'real-estate', 'business-location', 'media']) assert.ok(b.includes("['" + s + "'"), s);
  assert.match(b, /WordPress:<\/b>/); assert.match(b, /Squarespace:<\/b>/); assert.doesNotMatch(w, /https?:\/\/(?!nestlyzer\.com)[a-z]/i);
});
test('Evidence: observed reality for every profile, with independent checks marked', () => {
  assert.match(src('build/build_site.mjs'), /Observed reality, profile by profile/); assert.match(src('build/region_maps.mjs'), /near\(NODES\.datacentre/);
});

test('r34 compare: no figure older than ten years is shown as the latest (Germany debt showed 1990)', () => {
  const cj = src('src/compare/compare.js'), b = src('build/build_site.mjs');
  assert.match(cj, /i >= Math\.max\(0, s\.length - 11\)/);
  assert.match(b, /i >= Math\.max\(0, s\.length - 11\)/);
  assert.match(src('src/css/r31.css'), /\.cmp-tw\{max-width:100%;overflow-x:auto/);
});
test('r34 widgets: a fixed-height box drops rows instead of cutting off the credit line', () => {
  const w = src('src/embed/widget.html'); assert.match(w, /function fit\(\)/); assert.match(w, /function size\(\)\{if\(Q\.get\('fit'\)!=='grow'\)fit\(\);/);
  assert.match(src('src/top/top.js'), /compare\|maps\|across-borders\|data-depth\|partners\|evidence-lab\)/, 'no country place-search band on the new reference pages');
});
test('r34 layout: shared rules for the partner grid and the data-depth key live in the site stylesheet', () => {
  assert.match(src('src/css/r31.css'), /\.pt-grid\{display:grid/); assert.match(src('build/build_site.mjs'), /dd-key/);
});
test('r34 home: the Map of the day carries its own map styles (the home page loads app.css, not site.css)', () => {
  assert.match(src('build/build_site.mjs'), /filter\(\(l\) => \/rmap\/\.test\(l\)\)/);
  const r = src('build/region_maps.mjs'); assert.match(r, /unwrapped, not drawn as a stripe/); assert.match(r, /no empty classes/); assert.match(r, /height at most|W \* 0\.8/);
});
test('r34 gate findings: compare breadcrumb points at /world/, single-file copies do not fetch the day map', () => {
  assert.doesNotMatch(src('build/build_site.mjs'), /\/worldwide\//);
  assert.match(src('build/standalone.mjs'), /getElementById\\\('mapday'\\\)/);
});
test('r34 partners: widget preview inside a sketch of the partner page, in the builder and in the share band', () => {
  const b = src('src/embed/builder.js'), t = src('src/top/top.js'), c = src('src/css/r31.css');
  assert.match(b, /function onSite\(code, who, place\)/); assert.match(b, /On your website/); assert.match(b, /Widget only/);
  for (const k of ['town', 'agency', 'estate', 'school', 'press', 'operator', 'tourism']) assert.match(b, new RegExp(k + ': \\['), k);
  assert.match(t, /nz-share-v/); assert.match(t, /See it on a website/); assert.match(c, /\.eb-site\{/); assert.match(c, /\.nz-share-v\{/);
  assert.match(b + t, /your-website\.example/, 'a reserved example domain, never a real organisation');
});
