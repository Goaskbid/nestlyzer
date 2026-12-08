// r24: the atlas on brand, its overlays on every map, the world page's map, full screen, saved views and the data intake fix
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), A = fs.readFileSync(path.join(R, 'src/atlas/atlas.js'), 'utf8'), B = fs.readFileSync(path.join(R, 'build/atlas.mjs'), 'utf8'), WP = fs.readFileSync(path.join(R, 'build/world_page.mjs'), 'utf8');
test('r24 atlas: overlays are separate layers on the world map and in every country atlas', () => {
  for (const k of ["['wc', 'Cultural heritage'", "['wn', 'Natural heritage'", "['wm', 'Cultural and natural'", "['airport',", "['rail', 'Railways'", "['learning', 'UNESCO Learning Cities'"]) assert.ok(A.includes(k), 'layer ' + k);
  assert.match(A, /drawPoi\(rad0\); drawRank\(\);/, 'points of interest are drawn on country maps too (no WORLD-only guard)');
  assert.match(B, /const inC = \(x\) => G \? G\.members\.some\(\(m\) => ccIs\(x, m\)\) : ccIs\(x, c\.cc\);/, 'r31: one country, or each member of a group'); assert.match(B, /const whs = PS\.whs\.filter\(\(w\) => \(!PS\.wcc\[w\.id\][^\n]*inC\(x\)\)\) && inCells/, 'country atlases carry their own World Heritage sites on their own mainland cells');
  assert.match(A, /one dot per cluster/, 'small points are clustered instead of piling up');
});
test('r24 atlas: on brand, measures apart from overlays, legend with scope', () => {
  assert.match(B, /\.at-ui\{--ui:var\(--surface\)/, 'the frame uses the site tokens and follows light and dark');
  assert.match(B, /\.at-l\[aria-pressed="true"\]\{background:var\(--brand-ink\)/, 'the selected measure is navy, not yellow');
  assert.match(A, /compared within ' \+ esc\(D\.name\) \+ ' only \(not across countries\)/, 'the legend states the comparison scope');
  assert.match(A, /function crumb\(/, 'breadcrumb for the selected object');
});
test('r24 atlas: full screen, saved view, shortlist, nearby places', () => {
  assert.match(A, /requestFullscreen/); assert.match(B, /\.at-ui\.at-full\{position:fixed;inset:0/);
  assert.match(A, /function readView\(\)/); assert.match(A, /Copy link to this view/);
  assert.match(A, /localStorage\.setItem\('nz:saved'/, 'places join the same Nestlyzer shortlist');
  assert.match(B, /String\(r\.oid\)[\],]/, 'every roster row carries the place id');
  assert.match(A, /No place Nestlyzer covers has its reference point within 60 km of this point/, 'no invented local figures where there is no coverage');
});
test('r24 world page: the strategy map with the list on it', () => {
  assert.match(WP, /<iframe id="wx-atlas" src="\/atlas\/\?embed=1" allow="fullscreen"/);
  assert.match(A, /window\.NZAtlas = \{/); assert.ok(!/class="wx-land" d="\$\{dots\}"\/><g class="wx-fac"/.test(WP), 'the dot-matrix map is gone');
});
test('r24 intake: wheels only and the UNESCO layer sources', () => {
  const RD = fs.readFileSync(path.join(R, 'build/collect/reduce_r20.py'), 'utf8'), P = JSON.parse(fs.readFileSync(path.join(R, 'build/collect/acquisition_plan.json'), 'utf8'));
  assert.match(RD, /--only-binary=:all:/); assert.match(RD, /five minutes spent on package installs/);
  for (const id of ['unesco_biosphere', 'unesco_geoparks', 'whc_tentative_wd']) assert.ok(P.tasks.some((t) => t.id === id && t.order === 0), id);
});
test('r24 atlas SEO: crawlable heritage, infrastructure, regions and sources with structured data', () => {
  assert.match(B, /<h2>UNESCO World Heritage in \$\{esc\(c\.name\)\}<\/h2>/); assert.match(B, /<h2>Sources of this map<\/h2>/); assert.match(B, /<h2>Regions of \$\{esc\(c\.name\)\} in figures<\/h2>/);
  assert.match(B, /isBasedOn: \[\{ '@type': 'Dataset', name: 'UNESCO World Heritage List'/); assert.match(B, /<h2>UNESCO World Heritage on the map<\/h2>/);
  const W = JSON.parse(fs.readFileSync(path.join(R, 'build/source/whs_countries.json'), 'utf8')); assert.ok(Object.keys(W.sites).length >= 1260, 'every heritage site has its states parties');
});
test('r24 titles: atlas titles fit 60 characters without a cut, and a cut title never ends on a connector word', () => {
  assert.match(B, /\]\.find\(\(t\) => t\.length <= 60\)/, 'country atlas title picks the longest wording that fits');
  const S = fs.readFileSync(path.join(R, 'build/build_site.mjs'), 'utf8'), m = S.match(/const cutTitle = (\(t\) => \{.*?\};)/); assert.ok(m, 'cutTitle found');
  const cut = eval(m[1]); assert.strictEqual(cut('France atlas: map of 34,999 places, World Heritage and infrastructure'), 'France atlas: map of 34,999 places, World Heritage');
});
test('r24 phones: atlas tables wrap their number headings so a four-column table fits 390 px', () => {
  assert.match(B, /@media \(max-width:560px\)\{\.at-tab th,\.at-tab td\{padding:6px 5px\}\.at-tab th\.num\{white-space:normal/);
});
test('r24 phones: long words, codes and the privacy banner never push a page wider than the phone', () => {
  const C = fs.readFileSync(path.join(R, 'src/css/base.css'), 'utf8');
  assert.match(C, /h1,h2,h3,h4,p,li,dt,dd,td,th,figcaption,blockquote,summary,label,legend,caption\{overflow-wrap:break-word\}/);
  assert.match(C, /pre,code\{white-space:pre-wrap;overflow-wrap:anywhere\}/); assert.match(C, /\.consent-actions \.btn\{min-width:0;flex:1 1 auto;white-space:normal\}/);
});
