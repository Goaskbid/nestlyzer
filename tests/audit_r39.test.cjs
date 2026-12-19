// r39 regression checks (owner, 14 Dec 2026): "nothing in LA? Nothing in Rio?", "european lead? no way",
// "check where the industries are really building ... no manual inputs", international schools for expat profiles.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (p) => fs.readFileSync(path.join(R, p), 'utf8'), J = (p) => JSON.parse(src(p));

test('r42: no third-party survey or IMF table ships (commercial reuse not allowed); debt comes from the World Bank', () => {
  for (const f of ['build/source/prime_streets_2025.json', 'build/source/imf_weo_2026apr_gg_debt_2025.json']) assert.ok(!fs.existsSync(path.join(R, f)), f);
  assert.doesNotMatch(src('src/more/more.js'), /k === 'prime'/); assert.doesNotMatch(src('build/build_site.mjs'), /Cushman/);
  assert.match(J('build/source/gov_debt_wdi.json').licence, /CC BY 4\.0/); assert.match(src('NOTICE.md'), /Open Database License 1\.0/);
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

// r39b (owner phone review, 14 Dec 2026): Atlas group links, insight cards, pills, header, widgets, Evidence Lab page
test('a place opened from an Atlas group map (New England, ...) opens in its own country, never "Country not found"', () => {
  assert.match(src('src/atlas-explorer/renderer.js'), /cc: \/\^G-\/\.test\(D\.cc\) \? String\(pid\)\.split\(':'\)\[0\] : D\.cc, sel: pid/);
  assert.match(src('src/js/00-core.js'), /if \(\/\^G-\/\.test\(S\.cc\) && \/\^\[A-Z\]\{2\}:\/\.test\(p\.get\('sel'\) \|\| ''\)\) S\.cc = p\.get\('sel'\)\.split\(':'\)\[0\];/);
});
test('insight cards open their chart; pills wrap; no header seam; widgets carry the logo and say why; Evidence Lab page exists', () => {
  const ins = src('build/insights.mjs'); assert.match(ins, /<figure id="chart" class="ins-fig"/); assert.strictEqual((ins.match(/href="\$\{o\.p\}#chart"/g) || []).length, 2);
  assert.match(src('src/today/today.js'), /esc\(c\[0\]\) \+ '#chart"/);
  const b = src('src/css/brand.css'); assert.match(b, /\.who button\{white-space:normal!important/); assert.doesNotMatch(b, /\.site-header\{background-image/); assert.match(b, /\.cine-card\{background:#132238!important/);
  assert.match(src('src/embed/widget.html'), /class="wbrand"[^>]*><img src="\/assets\/icon-192\.png"/);
  const s = src('build/build_site.mjs'); assert.match(s, /render\(LAB\).replace\('<\/header>', \(\) => '<\/header>' \+ OCX\.html\) \+ GROUND_LAB/); assert.match(s, /Methodology<\/a> · <a href="\/evidence-lab\/">Evidence Lab<\/a>/); assert.doesNotMatch(s, /Method<\/a><a href="\/evidence-lab\/">/); assert.match(s, /It is free, links visitors to the full evidence on this page/);
});
test('Atlas group maps: plain ground beyond the members, a folded map key that never covers places', () => {
  assert.match(src('src/atlas-explorer/renderer.js'), /if \(\/\^G-\/\.test\(D\.cc\)\) return \(GPAT = /);
  assert.match(src('src/atlas-explorer/explorer.css'), /\.nx-legend:not\(:hover\):not\(:focus-within\)>:not\(b\)\{display:none!important\}/);
  assert.match(src('src/atlas-explorer/template.html'), /id="at-legend"[^>]*tabindex="0"/);
});
test('the "add this to your website" offer sits after the content with our logo, never above it', () => {
  const t = src('src/top/top.js'); assert.match(t, /main\.appendChild\(em\);\}catch\(e\)\{\}\}\)\(\);/); assert.doesNotMatch(t, /after\.insertAdjacentElement\('afterend',em\)/); assert.match(t, /<img src="\/assets\/icon-192\.png"/);
});
