// r32 (owner 8 Dec: "work down open items and make the site faster and better"; "more and better written content
// anywhere. non ai but varied human like language").
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));
test('Speed: the display font keeps only what the site uses (smaller file on every first visit)', () => {
  const f = fs.statSync(path.join(R, 'assets/fonts/bricolage-grotesque-latin-standard-normal.woff2')).size;
  assert.ok(f < 90 * 1024, f + ' bytes'); assert.ok(has('build/source/fonts/bricolage-grotesque-latin-standard-normal.woff2'), 'the original stays for rebuilding');
  assert.match(src('tools/make_fonts.py'), /opsz=32, wght=\(400, 800\)/);
});
test('Speed: the map outlines are fetched once, shared by the map and the postcards', () => {
  assert.match(src('src/js/35-art.js'), /var G = typeof geo === 'function' \? geo : getJSONz;/);
});
test('Writing: every region page has its own portrait in the house voice; no repeated sentences on ranking pages', () => {
  const v = src('build/voice.mjs'); assert.match(v, /export function regionStory\(v\)/); assert.match(src('build/build_site.mjs'), /return regionStory\(\{ cc, code/);
  assert.doesNotMatch(src('build/seo_expand.mjs'), /locations satisfy the existing profile rules/);
  assert.match(src('build/voice_place.mjs'), /Road and rail are equally close/);
});
test('Writing: the region portrait reads like a person wrote it and never uses the banned machine words', async () => {
  const m = await import(path.join(R, 'build/voice.mjs'));
  const base = { cc: 'CH', name: 'Zurich', cname: 'Switzerland', n: 160, pop: 1579945, share: 17.9, big: { name: 'Zürich', pop: 427721 }, median: 5200, small: { name: 'Volken', pop: 330 }, grow: { name: 'Opfikon', g: 18.2 }, shrink: { name: 'Bauma', g: -3.1 }, upShare: 82, alt: { lo: 340, hi: 1010, hiName: 'Fischenthal' }, lake: { name: 'Zürichsee', n: 12 }, lead: { young_family: 'Winterthur', pensioner: 'Winterthur', remote: 'Zürich', commuter: 'Dietikon' }, top100: 9, fair: 7.6 };
  const seen = new Set();
  for (const code of ['ZH', 'BE', 'LU', 'AG', 'SG', 'TI', 'VD', 'GE']) { const h = m.regionStory({ ...base, code }); assert.doesNotMatch(h, m.BANNED); assert.doesNotMatch(h, /undefined|NaN|\{\w+\}/); assert.doesNotMatch(h, /Winterthur[^.]*\. Winterthur/, 'one place is named once for several households'); seen.add(h); }
  assert.ok(seen.size >= 4, 'regions do not all read alike: ' + seen.size + ' versions of 8');
});
test('Open item closed: internet exchange points in the Atlas (one point per city, every exchange there named)', () => {
  const d = JSON.parse(src('build/source/internet_nodes.json'));
  assert.ok(d.ixp.length >= 100, d.ixp.length + ' cities'); assert.match(d.source, /List of Internet exchange points by size/);
  const fra = d.ixp.find((o) => o.city === 'Frankfurt'); assert.ok(fra && fra.cc === 'DE' && fra.ixs.includes('DE-CIX'));
  for (const o of d.ixp) assert.ok(Number.isFinite(o.lat) && Number.isFinite(o.lon) && /^[A-Z]{2}$/.test(o.cc) && o.at === 'town', o.city);
  assert.match(src('build/atlas.mjs'), /internet exchanges' : 'Internet exchange'/);
});
test('The app place card has the one-click "Add to your website" box (owner: "no embed button?")', () => {
  assert.match(src('src/js/40-place.js'), /data-embed="' \+ esc\(r\.id\)/); assert.match(src('src/js/90-boot.js'), /embed\/w\/\?w=place&cc=/); assert.match(src('src/css/v3.css'), /\.app-share\{/);
});
test('Atlas: everything on the map at the start, objects on every theme, all road and rail classes, relief on every view', () => {
  const e = src('src/atlas-explorer/explorer.js'), r = src('src/atlas-explorer/renderer.js');
  assert.match(e, /\['all','Everything'/); assert.match(e, /applyTheme\('all'\);\}/); assert.match(e, /const BASEP=\['wc','wn','wm','airport','seaport','rail'\]/);
  assert.equal((r.match(/minCls = 2;/g) || []).length, 2); assert.match(r, /if \(main && rad0 >= 2\.6\) bevel\(ok, rad0\);/); assert.match(r, /if \(main\) beach\(ok, rad0\);/);
});
test('Release gate opens every Atlas map from the published files', () => {
  assert.match(src('tests/release_gate.sh'), /step atlas_published node tests\/atlas_published\.cjs _site/);
});
test('Chart of the day: the script inside the Insights page keeps its regular expressions (r31 lost every "s" in the explanation)', () => {
  const s = src('build/insights.mjs'), i = s.indexOf('var cut=function(t,n){'); assert.ok(i > 0);
  const seg = s.slice(i, i + 900); assert.ok(seg.includes("replace(/\\\\s+/g,' ')"), 'backslashes doubled inside the template literal');
  if (has('insights/index.html')) { const h = src('insights/index.html'); assert.ok(h.includes("replace(/\\s+/g,' ')") && !h.includes("replace(/s+/g,' ')"), 'the published script matches whitespace, not the letter s'); }
});
test('Atlas: neighbouring land, every place drawn, London banner, up-one-level button, group members keep their land', () => {
  const a = src('build/atlas.mjs'), r = src('src/atlas-explorer/renderer.js'), e = src('src/atlas-explorer/explorer.js');
  assert.match(a, /const ghost = \(\(\) =>/); assert.match(a, /small places given their own cell/); assert.match(a, /metroBan/); assert.match(a, /G\.members\.map\(\(m\) => ownCountry/);
  assert.match(r, /D\.fine\.ghost/); assert.match(e, /id="nx-up"/);
});
