// r37 (owner 13 Dec 2026): 26 new countries, sector evidence for business sites (Geroldswil, no car plant in Switzerland),
// research universities on the maps (Harvard, Yale), flag cards on directory pages, continent and group lists in step
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), J = (f) => JSON.parse(src(f));
const NEW = ['UY', 'CL', 'PE', 'EC', 'CR', 'PA', 'DO', 'QA', 'KW', 'OM', 'BH', 'JO', 'KZ', 'UZ', 'GE', 'AM', 'ET', 'KE', 'NG', 'GH', 'CI', 'IR', 'BD', 'PK', 'ME', 'BA'];

test('the 26 added countries are complete: places, national level, politics, flag, continent, scope', () => {
  const meta = J('data/meta.json'), cc = new Set(meta.countries.map((c) => c.cc)), nat = J('data/national.json').countries, pol = J('data/politics.json').countries;
  const ui = src('src/js/30-ui.js'), site = src('build/build_site.mjs'), grank = src('build/build_global_rank.js'), cont = src('build/continents.mjs');
  for (const c of NEW) {
    assert.ok(cc.has(c), c + ' in meta');
    const x = J('data/x/' + c + '.json'), sh = J('data/c/' + c + '.json');
    assert.ok(sh.rows.length >= 10 && x.n === sh.rows.length, c + ' places ' + sh.rows.length);
    for (const col of ['reach100k', 'mport_km', 'uni_pct', 'climate_s', 'kg']) assert.ok(x.cols[col] && x.cols[col].some((v) => v != null), c + ' ' + col);
    assert.ok(nat[c] && Object.keys(nat[c].cats).length >= 5, c + ' national categories');
    assert.ok(pol[c] && pol[c].cur && pol[c].qid, c + ' politics');
    assert.ok(fs.existsSync(path.join(R, 'assets/flags', c.toLowerCase() + '.png')), c + ' flag');
    if (!['GE', 'AM', 'ME', 'BA'].includes(c)) { assert.ok(new RegExp("'" + c + "'").test(cont) && ui.includes("'" + c + "'"), c + ' continent'); assert.ok(grank.includes("'" + c + "'"), c + ' scope'); }
  }
  assert.ok(!src('build/seo_expand.mjs').includes('for 63 countries'), 'no typed country count');
  assert.ok(nat.UY.cats.governance > 50, 'Uruguay CPI 2025 counted');
  assert.strictEqual(meta.config.sanctioned.IR, 1); assert.match(site, /IR: '<p class="nz-note"/); assert.match(src('src/js/00-core.js'), /IR: '<p class="nz-note"/);
  assert.ok(!JSON.stringify(J('data/x/KZ.json')).includes('"Nur-Sultan"'), 'Astana, not Nur-Sultan');
});

test('sector evidence: no world automotive lead without car making; industry-jobs proxy is not sector evidence', () => {
  const g = src('build/build_global_rank.js'), e = src('src/engine.js');
  assert.match(g, /const AUTO_NONE = new Set\(\['CH'/); assert.match(g, /if \(k === 'biz_auto' && AUTO_NONE\.has\(p\.cc\)\) KO\.add\(p\.id\)/);
  assert.match(g, /if \(ck === 'cluster' && SECTOR_SPECIFIC\.has\(k\) && p\.cats\.clusterProxy\) return false;/);
  assert.match(e, /out\.clusterProxy = 'all industry jobs within 15 km \(no figures for this sector\)'/);
  const W = J('data/rank/global.json').scopes;
  for (const sk of ['world', 'europe']) {
    const top = W[sk].profiles.biz_auto.top.slice(0, 50);
    assert.ok(!top.some((t) => /^(CH|LI|NL|NO|DK|IE|IS|LU)\:/.test(t[0])), sk + ': no automotive top-50 place in a country without car assembly');
    assert.ok(!top.some((t) => t[1] === 'Geroldswil'), 'Geroldswil out');
  }
  const P = J('data/meta.json').config.profiles;
  for (const k of ['biz_auto', 'biz_semis', 'biz_aero', 'biz_port_industry']) assert.ok(P[k].must.some((m) => m.k === 'dens' && m.v <= 2500), k + ' needs land outside dense cores');
});

test('research universities on every map: Harvard, Yale, MIT, Oxford, Tsinghua; selection rule documented', () => {
  const U = J('data/universities.json'), names = new Set(U.rows.map((r) => r[0]));
  for (const n of ['Harvard University', 'Yale University', 'Massachusetts Institute of Technology', 'University of Oxford', 'Tsinghua University', 'ETH Zurich', 'University of Tokyo']) assert.ok(names.has(n), n);
  assert.ok(U.rows.length >= 200 && U.rows.every((r) => Number.isFinite(r[2]) && Number.isFinite(r[3])));
  assert.match(U.about, /Selection rule/);
  assert.match(src('build/atlas.mjs'), /'geopark', 'university'(, 'ev[a-z]+')*\]/);
  for (const f of ['src/atlas-explorer/renderer.js', 'src/atlas/atlas.js']) { assert.match(src(f), /university: \['Research university'/); assert.match(src(f), /\['university', 'Research universities', 'university'\]/); }
});

test('directory pages: flag cards grouped by continent (owner: "why this dull shit? at least add flags")', () => {
  const s = src('build/seo_expand.mjs');
  assert.match(s, /const ccCards=\(fn,sub\)=>CC_GROUPS\.map/); assert.match(s, /class="cc-flag" src="\/assets\/flags\//);
  assert.match(s, /const cl=\(aud\)=>ccCards\(/); assert.doesNotMatch(s, /'<h2>Country rankings<\/h2><ul class="chips">'/);
  const site = path.join(R, '_site/rankings/index.html');
  if (fs.existsSync(site)) { const h = fs.readFileSync(site, 'utf8'); assert.ok((h.match(/class="?cc-card"?[ >]/g) || []).length >= 2 * J('data/meta.json').countries.length, 'two card sets'); }
});

test('groups: Balkans with Montenegro and Bosnia, Latin America complete, Gulf, Caucasus and Central Asia, South Asia, Africa', () => {
  for (const f of ['build/atlas.mjs', 'src/atlas-explorer/explorer.js', 'src/js/00-core.js']) { const s = src(f); for (const g of ['gulf', 'caucasus_central_asia', 'south_asia', 'africa']) assert.ok(s.includes(g), f + ' ' + g); assert.ok(/AL BA BG HR ME MK RO RS SI/.test(s), f + ' balkans'); }
  const G = src('build/build_global_rank.js'); assert.match(G, /gulf: \['AE', 'BH', 'KW', 'OM', 'QA', 'SA'\]/);
});

test('maps keep landmarks on land without places (Jungfrau), and sun-and-coast stays near the sea where a country has coast', () => {
  const a = src('build/atlas.mjs'); assert.match(a, /return GHOSTOK && lon \* B\.kx >= MB\[0\]/); assert.match(a, /breadth-first Voronoi/);   // r38 (owner: "never these holes again") supersedes the r37 size cap assert.match(a, /Math\.min\(60 \/ 111\.2,/);
  const e = src('src/engine.js'); assert.match(e, /this\._seaCut = nsea >= 10;/); assert.match(e, /if \(fin\(skm\) && skm > 80\) return 'coast floor';/);
  const f = path.join(R, 'switzerland/atlas/data.json.gz');
  if (fs.existsSync(f)) { const d = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(f))); assert.ok(d.fine.whs.some((w) => /Jungfrau/.test(w[1])), 'Jungfrau-Aletsch on the Swiss map'); }
});
