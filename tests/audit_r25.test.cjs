// r25: the atlas connected to Nestlyzer (your profile, decision card, home, comparison), its evidence view, heritage photos and the phone layout
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..'), A = fs.readFileSync(path.join(R, 'src/atlas/atlas.js'), 'utf8'), B = fs.readFileSync(path.join(R, 'build/atlas.mjs'), 'utf8'), C = fs.readFileSync(path.join(R, 'src/js/00-core.js'), 'utf8');

test('r25 your profile: the app stores the exact result of a ranking and the atlas only paints it', () => {
  const m = C.match(/var ATRUN_T = 0;\nfunction saveAtlasRun\(\) \{[\s\S]*?\n\}/); assert.ok(m, 'saveAtlasRun found');
  const store = {}, ls = { get length() { return Object.keys(store).length; }, key: (i) => Object.keys(store)[i], getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  for (const cc of ['AT', 'BE', 'DE', 'ES']) store['nz:atlasrun:' + cc] = JSON.stringify({ t: cc === 'AT' ? 1 : 5 });
  const rec = (oid, cc) => ({ oid, country: cc });
  const ctx = { localStorage: ls, setTimeout: (f) => f(), clearTimeout() {}, fin: Number.isFinite, VERSION: 'test', META: { categoryLabels: { quiet: 'Quiet' } },
    RES: { scored: [{ r: rec('1', 'CH'), overall: 81.26 }, { r: rec('2', 'CH'), overall: 70 }, { r: rec('9', 'CH'), overall: null }, { r: rec('5', 'DE'), overall: 99 }] },
    SHARD: { records: [1, 2, 3, 4, 5] }, SCOPE: [1, 2, 3, 4], S: { cc: 'CH', profile: 'young_family' }, isBizKey: () => false,
    profileDef: () => ({ weights: { family: 24, quiet: 8 }, strict: { family: 45 } }), profileName: () => 'Young family' };
  vm.runInNewContext(m[0] + '; saveAtlasRun();', ctx);
  const run = JSON.parse(store['nz:atlasrun:CH']);
  assert.deepStrictEqual([run.v, run.cc, run.name, run.o, run.s, run.f], [1, 'CH', 'Young family', '1,2', [81.3, 70], 1], 'scored places of the country in rank order; unscored and foreign places left out; filters noted');
  assert.deepStrictEqual(run.req, { family: 45 }); assert.strictEqual(run.wl.quiet, 'Quiet');
  assert.ok(!('nz:atlasrun:AT' in store), 'only the last four countries are kept'); assert.ok('nz:atlasrun:DE' in store);
  assert.match(C, /RES\.scored\.forEach\(function \(x\) \{ RES\.byId\[x\.id\] = x; \}\);\n  sortResults\(\);\n  saveAtlasRun\(\);/);
  assert.match(A, /localStorage\.getItem\('nz:atlasrun:' \+ D\.cc\)/); assert.match(A, /if \(lay === 'mine'\) \{ var mm = myOf\(p\); return mm && mm\[0\] != null \? mm\[0\] \/ 100 : null; \}/, 'unscored places stay grey, never zero');
  assert.match(A, /Use my Nestlyzer profile/); assert.match(A, /k !== 'terrain' && k !== 'mine'/, 'the daily game never hides your own ranking');
});
test('r25 place card: priorities, home on one scale only, cheaper look-alikes and the native comparison', () => {
  assert.match(A, /<h3>For your priorities<\/h3>/); assert.match(A, /Compromise: <b>/); assert.match(A, /Unknown: <b>/); assert.match(A, /your profile requires it/);
  assert.match(A, /Scores rank places within one country only, so this place and your home are not compared score by score/);
  assert.match(A, /Like it, with a better cost score/); assert.match(A, /not a promise of lower prices/);
  assert.match(A, /cmp: ids\.slice\(0, 3\)\.join\(','\)/); assert.match(A, /Nestlyzer compares up to three places: the first three open there/);
});
test('r25 evidence view: one letter per measure from the engine provenance, with dates and sources in the legend', () => {
  assert.match(B, /String\(r\.oid\), CATS\.map\(\(k\) => evc\(r, k, cat\[k\]\)\)\.join\(''\),/); assert.match(B, /engine\.categoryProvenance\(r, k, null\)/);
  assert.match(B, /evp: Object\.fromEntries/); assert.match(A, /Show what stands behind it/); assert.match(A, /never shown as municipal/); assert.match(A, /if \(EVON\) q\.set\('e', '1'\)/);
  const sd = path.join(R, '_site', 'switzerland', 'atlas');
  if (fs.existsSync(path.join(sd, 'places.json.gz'))) { const j = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(sd, 'places.json.gz'))).toString());
    const cats = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(sd, 'data.json.gz'))).toString()).cats;
    for (const r of j.rows) { assert.strictEqual(r[13 + cats.length].length, cats.length); cats.forEach((c, i) => { if (r[12 + i] < 0) assert.strictEqual(r[13 + cats.length][i], '-', 'a missing score is never given evidence'); }); } }
});
test('r25 heritage photo and phone layout', () => {
  assert.match(A, /wdt:P757 "' \+ key \+ '" ; wdt:P18 \?img/); assert.match(A, /Photo page and licence/); assert.match(A, /iiprop: 'url\|extmetadata'/);
  assert.match(B, /@media \(max-width:600px\),\(max-height:500px\) and \(orientation:landscape\)\{main:has\(>\.at-wrap\)>\.nz-note\{font-size:0;max-width:none/); assert.match(B, /\.at-top \.at-title\{display:none\}/);
});
test('r25 phones: the atlas is a map app (pinned map, Measure / Layers / Details, side by side when held sideways)', () => {
  assert.match(A, /\[\['m', 'Measure'\], \['l', 'Layers'\], \['d', 'Details'\]\]/); assert.match(A, /function showTab\(k\) \{ CURTAB = k; if \(MOB && k !== 'home'\) setMT\('d'\);/, 'opening a place shows its card under the map');
  assert.match(A, /orientation: landscape/); assert.match(B, /\.at-m \.at-stage\{position:sticky;top:var\(--at-hh,0px\)/); assert.match(B, /\.at-m\.at-land\{display:grid/);
  assert.match(B, /\.at-m\[data-mt="m"\] \.at-panel/); assert.match(A, /Open the atlas of another country/); assert.match(B, /atl: countries\.filter/);
});
test('r25 app map: country, profile and homes or business switch on the map; the scope opens at the right size and refits when the phone turns', () => {
  const U = fs.readFileSync(path.join(R, 'src/js/30-ui.js'), 'utf8'), M = fs.readFileSync(path.join(R, 'src/js/20-map.js'), 'utf8'), Bt = fs.readFileSync(path.join(R, 'src/js/90-boot.js'), 'utf8');
  assert.match(U, /data-pickcountry/); assert.match(U, /data-pickprofile aria-label="Change profile/); assert.match(U, /mc-b mc-m" data-mode=/); assert.match(U, /function openCountryPicker\(\)/);
  assert.match(Bt, /closest\('\[data-pickcc\]'\)/); assert.match(M, /function fitPadding\(\)/); assert.match(M, /padding: fitPadding\(\)/); assert.match(M, /if \(e && e\.originalEvent\) FIT_USER = true;/);
});
// upload (15) audit: NZ15-01 to NZ15-05
const hk = (a1, o1, a2, o2) => { const r = Math.PI / 180, d = Math.sin((a2 - a1) * r / 2), e = Math.sin((o2 - o1) * r / 2); return 12742 * Math.asin(Math.min(1, Math.sqrt(d * d + Math.cos(a1 * r) * Math.cos(a2 * r) * e * e))); };
const roster = (slug) => { const d = path.join(R, '_site', slug, 'atlas'); if (!fs.existsSync(path.join(d, 'places.json.gz'))) return null; const z = require('zlib'); return { d: JSON.parse(z.gunzipSync(fs.readFileSync(path.join(d, 'data.json.gz'))).toString()), rows: JSON.parse(z.gunzipSync(fs.readFileSync(path.join(d, 'places.json.gz'))).toString()).rows }; };
test('NZ15-01 analytical distances are great-circle distances between true coordinates, never drawing coordinates', () => {
  assert.match(A, /function kmTo\(p, q\) \{ var a = AP\[p\], b = AP\[q\], la = a\[LATI\][^\n]*hkm\(la, a\[LONI\], lb, b\[LONI\]\)/); assert.doesNotMatch(A, /Math\.hypot\(L\[q\]\[7\] - px/); assert.match(A, /function planeKm\(a, b\) \{ var p = planeLL\(a\), q = planeLL\(b\); return hkm/);
  assert.match(B, /fin\(r\.lat\) \? Math\.round\(r\.lat \* 1e4\) \/ 1e4 : null, fin\(r\.lon\)/);
  const us = roster('united-states'); if (us) { const n = us.d.cats.length, by = (s) => us.rows.find((r) => r[0] === s), a = by('Eagle River (Alaska)'), b = by('Anchorage (Alaska)');
    assert.ok(Math.abs(hk(a[14 + n], a[15 + n], b[14 + n], b[15 + n]) - 21.163) < 0.05, 'Eagle River to Anchorage about 21.16 km');
    const c = us.rows.filter((r) => r[14 + n] != null && hk(a[14 + n], a[15 + n], r[14 + n], r[15 + n]) <= 25); assert.strictEqual(c.length, 5); assert.strictEqual(c.reduce((s, r) => s + r[1], 0), 336466); }
  const no = roster('norway'); if (no) { const n = no.d.cats.length, a = no.rows.find((r) => r[0] === 'Indre Fosen'), t = no.rows.find((r) => r[0] === 'Trondheim'); assert.ok(hk(a[14 + n], a[15 + n], t[14 + n], t[15 + n]) <= 25, 'Trondheim lies inside the 25 km catchment of Indre Fosen'); }
});
test('NZ15-02 the world map finds nearby places among real place records, loaded by 10-degree cell', () => {
  assert.match(B, /\(NEAR\[key\] = NEAR\[key\] \|\| \[\]\)\.push\(\[String\(r\.name\)/); assert.match(B, /near: NEARU,/); assert.match(A, /gunzipJSON\(D\.near\[k\]\)/); assert.doesNotMatch(A, /largest place of the nearest map tile/);
  const wd = path.join(R, '_site', 'atlas'); if (fs.existsSync(path.join(wd, 'data.json.gz'))) { const z = require('zlib'), W = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(wd, 'data.json.gz'))).toString()), ux = W.whs.find((w) => /Uxmal/.test(w[1]));
    const lat = (Math.atan(Math.exp(ux[4] * Math.PI / 180 / 1.25)) - Math.PI / 4) / 0.4 * 180 / Math.PI, lon = ux[3], key = Math.floor(lon / 10) + '_' + Math.floor(lat / 10);
    const rows = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(R, '_site', W.near[key].split('?')[0]))).toString()), best = rows.map((r) => [hk(lat, lon, r[1], r[2]), r[0]]).sort((a, b) => a[0] - b[0])[0];
    assert.strictEqual(best[1], 'Ticul'); assert.ok(Math.abs(best[0] - 24.84) < 0.3, 'Ticul about 24.8 km from Uxmal'); assert.ok(Object.keys(W.near).length < 900, 'one folder stays under the GitHub listing limit'); }
});
test('NZ15-03 UK and EL match the GB and GR codes of the heritage and airport sources', () => {
  assert.match(B, /const CC_ALIAS = \{ UK: \['UK', 'GB'\], EL: \['EL', 'GR'\] \};/); assert.match(B, /PS\.wcc\[w\.id\]\.some\(\(x\) => inC\(x\)\)/); assert.match(B, /: ccIs\(x, c\.cc\);/);   // r31: inC = ccIs for a country assert.match(B, /\(!x\.cc \|\| ccIs\(x\.cc, c\.cc\)\)/);
  for (const [slug, site] of [['united-kingdom', /Stonehenge/], ['greece', /Acropolis/]]) { const g = roster(slug); if (!g) continue; assert.ok(g.d.fine.whs.some((w) => site.test(w[1])), slug + ' keeps its heritage'); assert.ok(g.d.fine.poi.some((x) => g.d.fine.fk[x[0]] === 'airport'), slug + ' keeps its airports'); }
});
test('NZ15-04 a shared view restores exactly one selection, the comparison and the open panel', () => {
  assert.match(A, /VSEL = \{ t: 'r', id: String\(ri\) \}/); assert.match(A, /sel = ri; selM = -1; selP = -1;/, 'opening a region clears the place');
  assert.match(A, /q\.set\('k', PIN\.map/); assert.match(A, /if \(CURTAB === 'filter' \|\| CURTAB === 'cmp'\) q\.set\('t', CURTAB\)/); assert.match(A, /q\.set\('v', '2'\)/); assert.match(A, /function viewMissing\(\)/);
});
test('NZ15-05 heritage sites and facilities open from the keyboard, and Escape returns to the search', () => {
  assert.match(A, /function poiHits\(q, n\)/); assert.match(A, /Find a heritage site, port, plant or airport/); assert.match(A, /openPoiRef\(bp\.dataset\.poi, qi\)/); assert.match(A, /e\.key === 'Escape' && RETF/);
});
test('r25 results map: real municipal outlines for confirmed places, listed with their sources, loaded without holding up the points', () => {
  const M = fs.readFileSync(path.join(R, 'src/js/20-map.js'), 'utf8'), z = require('zlib');
  const list = M.match(/var MUNI_CC = ' ([A-Z ]+) '/)[1].split(' '), files = fs.readdirSync(path.join(R, 'data/geo/m')).map((f) => f.replace('.json.gz', '')).sort();
  assert.deepStrictEqual(list.slice().sort(), files, 'the app knows exactly the countries that have an outline file');
  const man = JSON.parse(fs.readFileSync(path.join(R, 'build/source/boundaries_manifest.json'), 'utf8'));
  for (const cc of files) { assert.ok(man.countries[cc] && man.countries[cc].licence, cc + ' has a source and licence'); assert.ok(fs.statSync(path.join(R, 'data/geo/m', cc + '.json.gz')).size < 3e6, cc + ' outline file stays small'); }
  const fr = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(R, 'data/geo/m/FR.json.gz'))).toString()), ids = fr.objects[Object.keys(fr.objects)[0]].geometries.map((g) => String(g.id));
  const c = JSON.parse(fs.readFileSync(path.join(R, 'data/c/FR.json'), 'utf8')), oi = c.cols.indexOf('oid'), oids = new Set(c.rows.map((r) => String(r[oi])));
  assert.ok(ids.length > 34000 && ids.every((i) => oids.has(i)), 'every French outline belongs to a French place'); assert.strictEqual(new Set(ids).size, ids.length, 'one outline per place');
  assert.match(M, /setSource\('pts', \{ type: 'FeatureCollection', features: feats \}\);\n  \/\* r25/, 'points are drawn first'); assert.match(M, /fetch\('\/data\/geo\/m\/' \+ cc \+ '\.json\.gz\?v=' \+ VERSION[^\n]*nzGunzipText/); assert.match(M, /customAttribution: 'Municipal boundaries/);
});
test('r25 Atlas tab: the app opens the atlas of the country in view from a tab and from the map', () => {
  const Sh = fs.readFileSync(path.join(R, 'src/shell.html'), 'utf8'), U = fs.readFileSync(path.join(R, 'src/js/30-ui.js'), 'utf8');
  assert.match(Sh, /id="mt-atlas" href="\/atlas\/"/); assert.match(Sh, /id="map-atlas" href="\/atlas\/"/); assert.match(U, /'\/atlas\/explorer\/#v=' \+ encodeURIComponent\(JSON\.stringify\(\{ v: 1, country: c2/);
});
