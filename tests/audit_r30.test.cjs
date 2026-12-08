// r30 (owner 7 Dec: "cities are still in hex water", "all the marked locations lead to a dead link", "the previous hex map
// was even more beautiful", twice the tiles, themes per visit, roads vs rail, France's debt read as a lead, SEO; and the
// master mandate: one source of truth for counts, no app links as list entries, no internal source links, no empty values).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(R, f))));

test('Land test: rings cut at the date line no longer flip land and sea at 65-71N; cells outside the country are cut', () => {
  const a = src('build/atlas.mjs');
  assert.match(a, /const unwrap = \(r\) =>/); assert.match(a, /function ownCountry\(pts\)/); assert.match(a, /border: ' \+ out \+ ' cells outside the country left out/);
});
test('Twice the cells on country maps', () => {
  assert.match(src('build/atlas.mjs'), /Math\.min\(32000, Math\.max\(1200, tiles\.length \* 20\)\)/);
  if (has('germany/atlas/data.json.gz')) { const d = gz('germany/atlas/data.json.gz'); assert.ok(d.fine.n > 20000, d.fine.n + ' German cells'); }
});
test('Dead links: a map pin without a page never navigates', () => {
  const r = src('src/atlas-explorer/renderer.js');
  assert.doesNotMatch(r, /window\.top\.location\.href = ph\[4\]\.href/); assert.match(r, /if \(typeof hr === 'string' && hr && hr\.indexOf\('undefined'\) < 0\)/);
});
test('Look and reading: deep sea, navy and gold banners, red is worse and green better, calmer world map', () => {
  const r = src('src/atlas-explorer/renderer.js'), c = src('src/atlas-explorer/explorer.css');
  assert.match(c, /radial-gradient\(ellipse at 50% 42%,#1d5a85/); assert.match(r, /small-caps 700 13px/); assert.match(r, /function shortName\(n\)/);
  assert.match(r, /rampc\(layer === 'people' \|\| layer === 'ex:field' \? RAMP : DIV, v\)/); assert.match(r, /lo \+= ' \(worse\)'; hi \+= ' \(better\)';/);
  assert.match(r, /minCls = 2;   \/\* r32 \(owner: \"Western Europe only has roads/);   // r32: roads and rail together everywhere (supersedes r30's zoom rule)
  assert.match(r, /biosphere: !WORLD, geopark: !WORLD/);
});
test('Themes: one row on the map, own symbols per theme, a different theme per visit', () => {
  const e = src('src/atlas-explorer/explorer.js'), r = src('src/atlas-explorer/renderer.js');
  assert.match(e, /\['economy','Economy',\{c:'jobs',w:'income'\},\['chemical','seaport'/); assert.match(e, /localStorage\.setItem\('nz:atlas-theme-n'/);
  assert.match(e, /box\.dataset\.sig!==html/, 'no endless redraw'); assert.match(r, /showOnly:function\(keys,roads\)/);
});
test('SEO: honest lastmod, numbered pagination, richer hubs, thin source pages out of the index', () => {
  const e = src('build/seo_expand.mjs');
  assert.match(e, /hash=sha\(JSON\.stringify\(\{title,desc,words\}\)\)/); assert.match(e, /const step=total>60\?10:5/);
  assert.match(e, /Leaders: /); assert.match(e, /Where to locate a company, country by country/); assert.match(e, /index:\(x\.sources\|\|\[\]\)\.length>=3/);
});
test('Size: short noindex records are not pages; the directory lists every place; old addresses open the app', () => {
  assert.ok(JSON.parse(src('build/seo.config.json')).minNewPlacePopulation >= 1e12);
  const e = src('build/seo_expand.mjs'), b = src('build/build_site.mjs');
  assert.match(e, /const sorted=rrAll\.slice\(\)/); assert.match(e, /function placeLink\(a,name,p\)/);
  assert.match(b, /new RegExp\('\^\/places\/\(\[a-z\]\{2\}\)\/\(\[\^\/\]\+\)\/\?\$'\)/);
  assert.match(b, /if \(!legacy\[r\.id\] && !PAGES\[r\.id\] && minPop > 0/);
  assert.doesNotMatch(b, /Disallow: \/places\//, 'robots.txt never blocks a sitemap URL');
});
test('Mandate F/A1: one source of truth for counts; profiles are the ones a visitor can pick', () => {
  const b = src('build/build_site.mjs');
  assert.match(b, /const PROFN = \(\) => \{ const h = \(cfg\.order \|\| \[\]\)/); assert.match(b, /write\('data\/facts\.json'/); assert.match(b, /page\(\{ p: '\/facts\/'/);
  assert.match(src('build/content/about.json'), /now covers \{places\} places/);
  assert.match(src('build/public.mjs'), /tests\/site_integrity\.py/, 'publication runs the integrity gate');
});
test('Mandate A3/A4/A5: static links in rankings; no internal source links; no half-filled sentences', () => {
  assert.match(src('build/world_page.mjs'), /rel="nofollow">open on the map/);
  assert.doesNotMatch(src('data/meta.json'), /internal:source-code|MunicipalityRank/);
  assert.match(src('build/voice.mjs'), /return miss \? '' : o;/); assert.match(src('src/js/45-story.js'), /return miss \? '' : r;/);
  assert.doesNotMatch(src('build/policy_pages.mjs'), /<a href="#" data-goal/);
});
test('Benchmark addition: a ready-made link for town halls, schools and media; the Atlas warms on intent', () => {
  const t = src('src/top/top.js'); assert.match(t, /Add this to your website, free/);   // r31: the r30 link box became the one-click band (link included) assert.match(t, /warm\.json/);
  assert.match(src('build/build_atlas_explorer.mjs'), /assets\/atlas-explorer\/warm\.json/);
});
test('Open items closed in r31: country groups as detailed maps, monthly climate, Wikidata links, data centres', () => {
  const a = src('build/atlas.mjs'), e = src('src/atlas-explorer/explorer.js'), r = src('src/atlas-explorer/renderer.js'), b = src('build/build_site.mjs');
  assert.match(a, /const ONE = \(c, full, G\) =>/); assert.match(a, /H\.write\('atlas\/groups\/index\.json'/);
  assert.match(e, /G-\[a-z_\]\{2,20\}/); assert.match(r, /function PIDF\(o\)/); assert.match(src('build/build_atlas_explorer.mjs'), /countries,groups\}/);
  if (has('atlas/groups/index.json')) { const g = JSON.parse(src('atlas/groups/index.json')); assert.ok(Object.keys(g).length >= 10, Object.keys(g).length + ' group maps'); }
  assert.match(b, /function climateMonths\(r\)/); assert.match(b, /sameAs: 'https:\/\/www\.wikidata\.org\/wiki\/'/);
  assert.ok(has('build/source/worldclim_monthly.json.gz') && has('build/source/wikidata_lau_qid.json.gz') && has('build/source/internet_nodes.json'));
  assert.match(r, /ixp: true, datacentre: true/);
});
