// r39 regression checks (owner, 14 Dec 2026): "nothing in LA? Nothing in Rio?", "european lead? no way",
// "check where the industries are really building ... no manual inputs", international schools for expat profiles.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (p) => fs.readFileSync(path.join(R, p), 'utf8'), J = (p) => JSON.parse(src(p));

test('luxury high street: every street of the Cushman & Wakefield survey counts, scored by its rent', () => {
  const S = J('build/source/prime_streets_2025.json');
  assert.ok(S.rows.length >= 140, 'all surveyed streets, not one per market');
  for (const st of ['Rodeo Drive (Beverly Hills)', 'Visconde de Pirajá (Ipanema)', 'Königsallee', 'Bourke Street', 'Rue du Rhône']) assert.ok(S.rows.some((r) => r[3] === st), st);
  const rents = S.rows.map((r) => r[6]); assert.deepStrictEqual(rents, rents.slice().sort((a, b) => b - a), 'ranked by rent');
  const placed = (cc, name) => { const x = J('data/x/' + cc + '.json'), c = J('data/c/' + cc + '.json'), iN = c.cols.indexOf('name'); const i = c.rows.findIndex((r) => r[iN] === name); return i >= 0 ? [x.cols.prime_s[i], x.strs[x.cols.prime_n[i]]] : null; };
  const bh = placed('US', 'Beverly Hills (California)'); assert.ok(bh && bh[0] > 80 && /Rodeo Drive/.test(bh[1]), 'Rodeo Drive in Beverly Hills');
  const rio = placed('BR', 'Rio de Janeiro'); assert.ok(rio && rio[0] > 30 && /Ipanema/.test(rio[1]), 'Ipanema in Rio');
  const W = J('data/rank/world.json').profiles.biz_shop; assert.ok(W.ranked >= 100, 'world list holds every surveyed city');
  for (const n of ['Beverly Hills (California)', 'Rio de Janeiro', 'Miami (Florida)']) assert.ok(W.top.some((t) => t[1] === n), n + ' in the world list');
  assert.match(src('src/more/more.js'), /k === 'prime'/, 'the score detail names the street and its rent');
});

test('map pins in a Europe, World or group view show that list\'s ranks, not the home country\'s', () => {
  const m = src('src/js/20-map.js'); assert.match(m, /var leaders = S\.gscope \? \[\] : leaderSet\(\);/); assert.match(m, /NZ_GTOP\.sc === S\.gscope && window\.NZ_GTOP\.key === S\.profile/);
  assert.match(src('src/more/more.js'), /window\.NZ_GTOP = \{ sc: S\.gscope, key: S\.profile/);
  assert.strictEqual((src('src/js/90-boot.js').match(/renderResults\(\); if \(MAP\) paintMarkers\(\); pushHash/g) || []).length, 2, 'switching scope repaints the pins');
});

test('industry and school evidence comes from one bounded collection of open sources, never typed by hand', () => {
  const P = J('build/collect/acquisition_plan.json'), want = ['wd_plants', 'wd_plant_products', 'wd_companies', 'wd_industry_labels', 'osm_luxury_stores', 'osm_intl_schools', 'osm_coworking', 'osm_hospitals', 'osm_diplomatic', 'osm_works', 'wd_intl_schools', 'erm_discovery']; assert.strictEqual(P.snapshot_year, 2026);
  for (const id of want) { const t = P.tasks.find((x) => x.id === id); assert.ok(t, id); assert.ok(t.urls.concat(t.mirrors || []).every((u) => /^https:\/\/(qlever\.dev|query\.wikidata\.org|overpass-api\.de|overpass\.kumi\.systems|overpass\.private\.coffee|apps\.eurofound\.europa\.eu|www\.eurofound\.europa\.eu)\//.test(u)), id); if (t.reduce === 'compact') assert.ok(t.mirrors && t.mirrors.length && t.max_seconds && t.min_rows, id + ': mirror, time cap and row check'); assert.ok(t.licence && t.licence.name, id); assert.ok(t.order < 0, id + ' runs first'); }
  assert.ok(!P.tasks.some((t) => /restructuring-events\/search\?page=([2-9]|\d\d)/.test(t.urls.join(' '))), 'no paging through the search (no crawling)');
  assert.match(src('build/collect/reduce_r20.py'), /timeout=float\(t\.get\('timeout', 60\)\)/);
  assert.ok(!fs.readdirSync(path.join(R, '.github/workflows')).some((f) => /schedule:\s*\n\s*- cron: '\*/.test(src('.github/workflows/' + f))), 'no frequent schedule');
});

test('intake files stay GitHub-compliant: query answers become small gzipped CSVs, every file under 49 MB', () => {
  const { execFileSync } = require('node:child_process'), os = require('node:os');
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'nzc-')); const sp = path.join(T, 'a.json'), op = path.join(T, 'b.json');
  fs.writeFileSync(sp, JSON.stringify({ head: { vars: ['item', 'label', 'emp'] }, results: { bindings: [{ item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q123' }, label: { type: 'literal', value: 'EMS-Chemie, Domat/Ems' } }] } }));
  fs.writeFileSync(op, JSON.stringify({ elements: [{ type: 'way', id: 7, center: { lat: 46.8, lon: 9.4 }, tags: { name: 'Works', product: 'polymers' } }, { type: 'node', id: 8, tags: {} }] }));
  const py = `import sys,gzip;sys.path.insert(0,${JSON.stringify(path.join(R, 'build/collect'))});import reduce_r20 as m;from pathlib import Path as P;o=P(${JSON.stringify(T)})
a=m.compact(P(${JSON.stringify(sp)}),o,'s');b=m.compact(P(${JSON.stringify(op)}),o,'o',['name','product'])
print(gzip.open(o/'s.csv.gz','rt').read()+'|'+gzip.open(o/'o.csv.gz','rt').read()+'|'+str(a['rows'])+str(b['rows'])+'|'+str(m.LIMIT)+'|'+str(m.COMPACT_LIMIT))`;
  const r = execFileSync('python3', ['-I', '-c', py]).toString().split('|');
  assert.match(r[0], /^item,label,emp\r?\nQ123,"EMS-Chemie, Domat\/Ems",/); assert.match(r[1], /way,7,46\.8,9\.4,Works,polymers/); assert.strictEqual(r[2], '11', 'element without a position is left out');
  assert.ok(+r[3] < 50 * 1024 * 1024 && +r[4] < 50 * 1024 * 1024, 'every intake file below GitHub\'s 50 MB warning size');
  const P = J('build/collect/acquisition_plan.json'); for (const id of ['wd_plants', 'wd_companies', 'osm_works', 'osm_intl_schools']) assert.strictEqual(P.tasks.find((t) => t.id === id).reduce, 'compact', id);
});

test('the collection survives busy, hanging, cut-off, empty and error answers (stand-in services)', () => {
  const out = require('node:child_process').execFileSync('python3', ['-I', path.join(R, 'tests/test_intake_r39.py')], { timeout: 300000 }).toString();
  assert.match(out, /INTAKE BREAK-PROOF TEST: PASS/);
});
