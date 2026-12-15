// r41 (owner, 14 Dec 2026, before the Cloudflare move): black tab icons on phones, the tour invite covering the place panel, speed.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (p) => fs.readFileSync(path.join(R, p), 'utf8');
test('mobile tab icons carry the brand colour and the Atlas tab lines up', () => {
  const b = src('src/css/brand.css'); assert.match(b, /\.mobile-tabs button svg,\.mt-atlas svg\{width:20px!important;height:20px!important;color:#21868f/); assert.match(b, /\.mobile-tabs button\[aria-selected="true"\]\{box-shadow:inset 0 -3px 0 var\(--sun/);
});
test('the first-visit tour invite sits in the ranking column and never floats over the map or the place panel', () => {
  assert.match(src('src/js/65-tools.js'), /var host = document\.querySelector\('aside\.rail \.scroll'\);/); assert.match(src('src/css/brand.css'), /\.tour-invite\.in-flow\{position:static!important/);
});
test('the home page warms the visitor\'s country data with the map\'s own loader, idle only and never on Save-Data', () => {
  const s = src('src/js/90-boot.js'); assert.match(s, /navigator\.connection && navigator\.connection\.saveData\) return;/); assert.match(s, /if \(S\.view === 'landing'\) loadCountry\(S\.cc\)\.catch/);
});
// r41b (owner 14 Dec, 22:57 and 23:02): "caucasus hex map cant be clicked", "the hex maps are boring", "import all the new crawled info"
test('a tap on a group map opens the member place, not an empty card (the id already carries the member country)', () => {
  assert.match(src('src/atlas-explorer/explorer.js'), /id=raw&&\(isGroup\(\)&&raw\.indexOf\(':'\)>0\?raw:state\.country\+':'\+raw\)/);
  assert.match(src('tests/release_gate.sh'), /step atlas_clicks node tests\/atlas_clicks\.cjs _site/);
});
test('Atlas tiles have eight variants per landscape class, the second four mirrored with an accent', () => {
  const a = src('src/atlas-explorer/atlas-art.js'); assert.match(a, /var v=Math\.floor\(seed\*4096\)%8/); assert.match(a, /function accent\(c,type,R,v\)/); assert.match(a, /c\.scale\(v>=4\?-s:s,s\);motif\(c,type,R,v%4\)/);
});
test('the Evidence Lab records are map layers on country and group maps, never on the world map', () => {
  const m = src('build/atlas.mjs'); assert.match(m, /'evplant', 'evcompany', 'evschool', 'evcowork', 'evhospital', 'evluxury', 'evembassy'\]/); assert.match(m, /x\.lat > -56 && !x\.ev &&/);
  const r = src('src/atlas-explorer/renderer.js'); for (const k of ['evplant', 'evcompany', 'evschool', 'evcowork']) { assert.ok(r.includes(k + ': function ()'), k + ' icon'); assert.ok(r.includes("['" + k + "', "), k + ' legend'); }
});
test('only working industrial sites count as plants: heritage buildings, old mints and closed works are left out', () => {
  const e = src('build/build_evidence.py'); assert.match(e, /if not working_plant\(r, raw_prod\.get\(r\['item'\], \[\]\)\): continue/); assert.match(e, /if not \(c\[2\] or ''\)\.strip\(\) or c\[4\]: continue/);
  const ch = JSON.parse(fs.readFileSync(path.join(R, 'data/ev/pts/CH.json'), 'utf8')).filter((p) => p[2] === 'plant');
  assert.ok(ch.every((p) => !/\b(former|old|mint|building|cheese dairy)\b|\(\d{4}/i.test(p[3])), 'no heritage plant names in Switzerland');
});
test('terrain cells carry a per-place tint of their landscape class, so the map reads as a patchwork at every zoom', () => {
  const r = src('src/atlas-explorer/renderer.js'); assert.match(r, /var TVAR = \{ 1: \[\[232, 204, 110\]/); assert.match(r, /if \(pv\) c = mixc\(c, pv\[\(\(p \* 2654435761\) >>> 0\) % pv\.length\]/);
});
test('every country-group and focus-area id passes the Atlas link pattern (Caucasus and Central Asia fell back to the world map)', () => {
  const m = src('build/atlas.mjs'), ids = [...m.matchAll(/\['([a-z_]+)', '[^']+', '[A-Z ]+'/g)].map((x) => x[1]);
  assert.ok(ids.includes('caucasus_central_asia') && ids.length >= 16, 'group ids found');
  const re = /G-\[a-z_\]\{2,(\d+)\}/.exec(src('src/atlas-explorer/explorer.js')); assert.ok(re, 'pattern'); for (const id of ids) assert.ok(id.length <= +re[1], id);
  assert.match(src('src/atlas-explorer/data.js'), /G-\[a-z_\]\{2,40\}\)\$/); assert.match(src('tests/atlas_clicks.cjs'), /opened ' \+ opened \+ ' instead of '/);
});
test('the upload copy never asks for the website-only Evidence Lab files (livesim caught three 404s)', () => {
  assert.match(src('src/more/ground.js'), /if \(window\.NZ_STANDALONE\) return Promise\.resolve\(null\);/);
  assert.match(src('build/standalone.mjs'), /if \(files\[i\]\.startsWith\('data\/ev\/'\)\) files\.splice\(i, 1\);/);
});
