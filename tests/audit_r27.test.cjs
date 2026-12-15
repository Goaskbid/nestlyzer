// r27 (owner 5 Dec): IndexNow, the generated feature overview, the five-site line on every page, printable QR posters,
// and the phone matrix in the release gate. Browser behaviour runs in tests/phones.cjs (gate step "phones").
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));
const KEY = /KEY = '([0-9a-f]{32})'/.exec(src('build/indexnow.py'))[1];

test('IndexNow: key file is published, listed for publication and matches the sender', () => {
  assert.match(src('build/public.mjs'), new RegExp("'" + KEY + "\\.txt'"));
  assert.match(src('build/build_site.mjs'), /write\(INK \+ '\.txt', INK\)/);
  if (has(KEY + '.txt')) assert.strictEqual(src(KEY + '.txt'), KEY);
});
test('IndexNow: sends only from the publishing workflow on main, never from a local run or the gate', () => {
  const out = cp.execFileSync('python3', [path.join(R, 'build/indexnow.py'), path.join(R, '_site')], { env: { PATH: process.env.PATH }, encoding: 'utf8' });
  assert.match(out, /not sent here/);
  const py = src('build/indexnow.py');
  for (const k of ["GITHUB_REPOSITORY') == 'Goaskbid/nestlyzer'", "GITHUB_REF') == 'refs/heads/main'", "GITHUB_WORKFLOW') == 'Build and publish nestlyzer.com'"]) assert.ok(py.includes(k), k);
  assert.match(src('tests/smoke.py'), /if not fails:[^]*indexnow\.py/);
});
test('Five-site line: every page that loads top.js gets it, with descriptive links to the four sister sites', () => {
  const b = src('build/build_site.mjs'), line = /const STUDIO_LINE = `([^`]*)`/.exec(b)[1];
  for (const u of ['https://tixterex.com/', 'https://curvescout.com/', 'https://dipmapper.com/', 'https://stoffknacker.com/']) assert.ok(line.includes('href="' + u + '"'), u);
  assert.doesNotMatch(line, /goaskbid|parleymap|ticketfomo|starppl|captainleague|solce/i);
  assert.match(b, /write\('assets\/top\.js', 'window\.__NZS=' \+ JSON\.stringify\(STUDIO_LINE\)/);
  assert.match(src('src/top/top.js'), /window\.__NZS&&!document\.querySelector\('\.studio,\.studio-line'\)/);
});
test('Poster: same-site paths only, QR library vendored with its licence, page kept out of the index', () => {
  const js = src('src/poster/poster.js'), re = /if \(!(\/.*?\/)\.test\(u\)/.exec(js)[1], rx = new Function('return ' + re)();
  for (const ok of ['/germany/', '/rankings/households/de/budget/']) assert.ok(rx.test(ok), ok);
  for (const no of ['//evil.example/', 'https://evil.example/', '/\\evil', 'javascript:alert(1)', '/a b']) assert.ok(!rx.test(no), no);
  assert.match(src('src/poster/qrcode-generator.min.js'), /MIT licence/);
  assert.match(src('build/build_site.mjs'), /poster\/index\.html'\);\s*fs\.writeFileSync\(pf, [^]*noindex,follow/);
  if (has('poster/index.html')) { const h = src('poster/index.html'); assert.match(h, /noindex,follow/); assert.match(h, /\/assets\/qrcode\.js/); }
  assert.match(src('build/public.mjs'), /'poster'/);
});
test('Feature overview: generated from the data, complete and machine-readable', () => {
  if (!has('data/capabilities.json')) return;
  const c = JSON.parse(src('data/capabilities.json')), meta = JSON.parse(src('data/meta.json'));
  assert.strictEqual(c.coverage.measures, meta.factors.length);
  assert.strictEqual(c.coverage.countries, c.countries.length);
  assert.ok(c.household_profiles.length >= 20 && c.business_profiles.length >= 10);
  assert.strictEqual(Object.values(c.measures_by_theme).flat().length, meta.factors.length);
  assert.ok(c.categories.some((g) => g.capabilities.some((x) => /poster/i.test(x.name))));
  const llm = src('llms-full.txt'); assert.match(llm, /## Questions it answers/); assert.match(llm, /## Measures by theme/);
});
test('Phones: the device matrix is part of the release gate', () => {
  assert.match(src('tests/release_gate.sh'), /step phones .*tests\/phones\.cjs/);
  const t = src('tests/phones.cjs'); for (const d of ['iPhone SE', 'Pixel 7', 'iPad Mini']) assert.ok(t.includes(d), d);
});
test('Atlas: lines break only at real sea crossings (0.5 degrees in map units), never between ordinary vertices', () => {
  assert.match(src('src/atlas-explorer/renderer.js'), /var JUMP = WORLD \? 1e9 : 0\.5 \/ \(D\.s \|\| 0\.03\);/);
});
test('Atlas: Switzerland shows its railway and road network from the first view, with lakes and rivers', () => {
  const r = src('src/atlas-explorer/renderer.js');
  assert.equal((r.match(/minCls = 2;/g) || []).length, 2, 'r32: every road and rail class from the first view, in every country');
  if (!has('switzerland/atlas/data.json.gz')) return;
  const d = JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(R, 'switzerland/atlas/data.json.gz'))));
  assert.ok(d.fine.rail.length > 80 && d.fine.roads.length > 60, 'network present');
  assert.ok(d.fine.lakes.length >= 3, 'lakes'); assert.ok(d.fine.rivers.length >= 3, 'rivers');
});
test('Atlas: mostly-sea cells are left out at 1:10m, in countries and on the world map', () => {
  const a = src('build/atlas.mjs');
  assert.match(a, /countries-10m\.json/); assert.match(a, /if \(landShare\(sf \* S3c/); assert.match(a, /< 3 \/ 7\) \{/); assert.match(a, /world coast: /);
});
test('Atlas: the map key and the grid note fade after 5 seconds and come back on change or tap', () => {
  const e = src('src/atlas-explorer/explorer.js'); assert.match(e, /nx-hint-off'\)\),5000\)/); assert.match(src('src/atlas-explorer/explorer.css'), /\.nx-hint-off\{opacity:0!important/);
});
test('Germany: real municipal outlines from BKG VG250, matched by the official municipality key, credited', () => {
  const z = require('node:zlib'), t = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(R, 'data/geo/m/DE.json.gz'))).toString()), g = t.objects.DE.geometries;
  assert.ok(g.length > 10800, 'outlines for nearly every German municipality');
  const c = JSON.parse(src('data/c/DE.json')), oi = c.cols.indexOf('oid'), oids = new Set(c.rows.map((r) => String(r[oi])));
  assert.ok(g.every((x) => oids.has(String(x.id))), 'every outline belongs to a German place'); assert.strictEqual(new Set(g.map((x) => x.id)).size, g.length, 'one outline per place');
  const man = JSON.parse(src('build/source/boundaries_manifest.json')).countries.DE; assert.match(man.licence, /dl-de\/by-2-0/); assert.match(src('src/js/20-map.js'), /GeoBasis-DE \/ BKG/);
});
test('Atlas: UNESCO biosphere reserves and Global Geoparks are layers, on by default, credited to UNESCO', () => {
  const u = JSON.parse(src('build/source/unesco_sites.json')); assert.ok(u.biosphere.length > 700 && u.geopark.length > 200);
  assert.match(src('build/atlas.mjs'), /'biosphere', 'geopark'(, 'university')?(, 'ev[a-z]+')*\]/);   // r37: research universities follow
  for (const f of ['src/atlas-explorer/renderer.js', 'src/atlas/atlas.js']) { const r = src(f); assert.match(r, /\['Nature', \[\['biosphere'/); assert.match(r, /biosphere: (true|!WORLD), geopark: (true|!WORLD)/);   /* r30: on the world map they appear only on country and group maps */ }
});
test('Region pages: an honest heading over the place list, and the long list folds away on the page', () => {
  const b = src('build/build_site.mjs'); assert.doesNotMatch(b, /'Towns of 30,000\+'/); assert.match(b, /<details class="more-list"><summary>Show all /);
});
test('Phones: the tour invitation never sits on the map key or the zoom buttons', () => {
  assert.match(src('src/css/v3.css'), /body:has\(#tour-invite\) \.legend/);
});
test('Studio block lists the four other sites, not Nestlyzer itself', () => {
  const b = src('build/build_site.mjs'), m = /function studioHTML\(\) \{[^]*?\n/.exec(b)[0] + b.slice(b.indexOf('function studioHTML'), b.indexOf('function header('));
  assert.doesNotMatch(m, /\['Nestlyzer', SITE/);
});
test('Country groups (owner: "bundles of countries like Benelux"): ranked together in the app and on the Atlas', () => {
  const G = ['benelux', 'dach', 'nordics', 'baltics', 'iberia', 'british_isles', 'visegrad', 'balkans', 'north_america', 'latin_america', 'east_asia', 'southeast_asia'];
  for (const g of G) { const d = JSON.parse(src('data/rank/' + g + '.json')); assert.ok(d.profiles.young_family.top.length >= 20, g); }
  const glob = JSON.parse(src('data/rank/global.json')); assert.ok(!G.some((g) => glob.scopes[g]), 'groups stay out of the shared world file');
  const core = src('src/js/00-core.js'); for (const g of G) assert.ok(core.includes(g + ':'), g + ' known to the app');
  assert.match(core, /concat\(Object\.keys\(typeof NZ_GROUPS !== 'undefined' \? NZ_GROUPS : \{\}\)\)/); assert.match(src('src/js/90-boot.js'), /hasAttribute\('data-ggroup'\)/);
  const ex = src('src/atlas-explorer/explorer.js'); assert.match(ex, /function openGroup\(g\)/); assert.match(ex, /hit==='group'/); assert.match(src('src/atlas-explorer/renderer.js'), /fit: function \(maxZ\)/);
});
