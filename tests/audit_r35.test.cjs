// r35 (owner 12 Dec: harmonise across borders, ingest much more data, a bigger Evidence Lab with B2B, finish open items)
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8');
test('harmonised European data: Census 2021, urbanisation, hospitals, schools and DVF prices reach the place supplements', () => {
  const fr = JSON.parse(src('data/x/FR.json')).cols, de = JSON.parse(src('data/x/DE.json')).cols, it = JSON.parse(src('data/x/IT.json')).cols;
  const n = (a) => (a || []).filter((v) => v != null).length;
  assert.ok(n(fr.c21_kids) > 30000 && n(fr.dvf_m2) > 25000 && n(fr.hosp_km) > 30000, 'France');
  assert.ok(n(de.c21_old) > 10000 && n(de.degurba) > 10000, 'Germany'); assert.ok(n(it.school2_km) > 7000, 'Italy schools');
  for (const v of fr.c21_kids) if (v != null) assert.ok(v >= 0 && v <= 60, 'share in range ' + v);
  assert.match(src('build/build_site.mjs'), /Age mix \(Census 2021\)/); assert.match(src('src/js/25-params.js'), /c21kids/);
});
test('Evidence Lab outcome checks cover every public profile, households and business sites', () => {
  const s = src('build/outcome_checks.mjs'), cfg = JSON.parse(src('data/meta.json')).config;
  for (const k of [...cfg.order, ...cfg.bizOrder]) assert.match(s, new RegExp('\\n  ' + k + ': \\['), k);
  assert.match(src('build/build_site.mjs'), /outcomeChecks\(\{/);
});
test('the r34 data-centre check read an empty list (key "dc", not "datacentre")', () => {
  assert.match(src('build/region_maps.mjs'), /IN\.dc \|\| IN\.datacentre/); assert.match(src('build/outcome_checks.mjs'), /IN\.dc \|\|/);
});
test('Regions across borders: groups, harmonised measures, page, footer link', () => {
  const b = src('build/borders.mjs'); for (const g of ['dach', 'alps', 'benelux', 'nordic', 'central', 'southeast']) assert.match(b, new RegExp("\\['" + g + "'"));
  assert.match(b, /PPS per person/); assert.match(b, /EU Census 2021/);
  const s = src('build/build_site.mjs'); assert.match(s, /p: '\/across-borders\/'/); assert.match(s, /href="\/across-borders\/">Regions across borders<\/a>/);
  assert.match(src('build/public.mjs'), /'across-borders'/);
});
test('widgets can grow to fit on partner pages that allow a script; fixed height stays the default', () => {
  assert.match(src('src/embed/widget.html'), /Q\.get\('fit'\)!=='grow'/); assert.match(src('build/build_site.mjs'), /embed\/resize\.js/);
  assert.match(src('build/build_site.mjs'), /<option value="fixed">Fixed \(works on every site\)<\/option>/);
});
test('widgets show the place on a small dot map of its country (owner: "a map and more eye candy")', () => {
  const w = src('src/embed/widget.html'); assert.match(w, /function locator\(p\)/); assert.match(w, /class="loc"/); assert.match(w, /prefers-reduced-motion:reduce\)\{\.loc \.pulse\{animation:none/);
  assert.match(src('build/build_site.mjs'), /cc, regs, pl, top, rtop, biz, bb, xy \}/);
});
test('cross-country fairness: price level drives national cost, cost-first profiles knock out the costliest countries', () => {
  assert.match(src('build/build_national.py'), /'affordability': \[\('price_level', 1\), \('inflation', 0\.2\), \('lending_rate', 0\.2\)\]/);
  const g = src('build/build_global_rank.js'); assert.match(g, /COSTFIRST = AFF >= 0\.2/); assert.match(g, /if \(KO\.has\(o\[0\]\)\) continue;/);
  const N = JSON.parse(src('data/national.json')).countries; assert.ok(N.CH.cats.affordability < 35, 'Switzerland is costly: ' + N.CH.cats.affordability);
  const G = JSON.parse(src('data/rank/global.json')).scopes.world.profiles; let c3 = 0, n3 = 0; for (const v of Object.values(G)) for (const t of v.top.slice(0, 3)) { n3++; if (t[0].startsWith('CH:')) c3++; }
  assert.ok(c3 / n3 < 0.25, 'Swiss share of world top-3: ' + c3 + ' of ' + n3);
  for (const k of ['low_income', 'budget', 'first_home']) assert.ok(!G[k].top.slice(0, 20).some((t) => t[0].startsWith('CH:')), k);
});
test('the next data intake fetches Swiss cantons in purchasing power and Swiss population 2019 and 2024 (replaces the estimate)', () => {
  const P = JSON.parse(src('build/collect/acquisition_plan.json')); const ids = P.tasks.map((t) => t.id);
  assert.ok(ids.includes('eu_gdp_pps_nuts3') && ids.includes('ch_statpop_communes')); assert.equal(P.mode, 'download_and_reduce');
});
test('Atlas offers only layers that differ between places inside a country and cover at least one place in eight', () => {
  const s = src('src/atlas-explorer/data.js'); assert.match(s, /const minN=Math\.max\(10,Math\.ceil\(records\.length\/8\)\)/); assert.match(s, /some\(s=>s\.size>=3\)/);
});
test('journey audit fixes: no "#" source links on the business page; no repeated daylight sentence under "Good to know"', () => {
  assert.match(src('build/source/business/Nestlyzer_Business_Beta_2026-10-16.html'), /if\(h==='#'\)return '<span class="muted">'/);
  assert.match(src('build/build_site.mjs'), /a place people move to\./);
});
