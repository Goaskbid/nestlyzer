/* r42 regression tests: one per owner defect of 16-19 December 2026. */
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), src = (p) => fs.readFileSync(path.join(R, p), 'utf8');
const D = require(path.join(R, 'src/data.js')), E = require(path.join(R, 'src/engine.js'));
const meta = JSON.parse(src('data/meta.json')), eng = new E(meta, {});
const NM = { kg: 1, lake: 1, river: 1, port: 1, iport: 1, mport: 1, chem: 1, fin: 1, econ: 1, border: 1, metro: 1, land: 1, sea: 1, tz: 1, shore: 1 };
function top(cc, k, n) {
  const all = D.hydrate(JSON.parse(src('data/c/' + cc + '.json'))), xs = JSON.parse(src('data/x/' + cc + '.json'));
  all.forEach((r, i) => { const o = {}; for (const c in xs.cols) { const v = xs.cols[c][i]; if (v != null) o[c] = NM[c] ? xs.strs[v] : v; } r.x = o; });
  return eng.rank(all.filter((r) => !r.superseded && !r.whole), k, { country: cc, subRanks: false }).scored.slice(0, n).map((s) => s.r.name);
}
test('sun-and-coast retirees in Switzerland: lake shores lead, not Basel', () => {
  const t = top('CH', 'sun_retiree', 10);
  assert.ok(!t.includes('Basel'), t.join(', '));
  assert.ok(t.filter((n) => /Morges|Genève|Lausanne|Montreux|Pully|Vevey|La Tour-de-Peilz|Chêne|Lugano|Locarno|Ascona|Nyon/.test(n)).length >= 4, t.join(', '));
  assert.match(src('src/engine.js'), /0\.7 \* lin\(lk, 1, 15\)/, 'lake capped below a sea coast');
});
test('labour-intensive manufacturing: watchmaking towns lead in Switzerland', () => {
  const t = top('CH', 'biz_mfg_labour', 10);
  assert.strictEqual(t[0], 'Le Locle'); assert.ok(t.includes('La Chaux-de-Fonds') && t.includes('Le Chenit'), t.join(', '));
  assert.ok(meta.config.profiles.biz_mfg_labour.weights.industryjobs >= 40);
});
test('IP: no proprietary survey, no IMF table, licences stated', () => {
  for (const f of ['build/source/prime_streets_2025.json', 'build/source/imf_weo_2026apr_gg_debt_2025.json']) assert.ok(!fs.existsSync(path.join(R, f)), f);
  const B = src('build/build_site.mjs'), A = src('build/atlas.mjs');
  assert.ok(!/Cushman|IMF World Economic Outlook/.test(B + A + src('src/js/40-place.js') + src('src/more/more.js')));
  const G = JSON.parse(src('build/source/gov_debt_wdi.json')); assert.match(G.licence, /CC BY 4\.0/); assert.match(G.licence, /Eurostat/);
  assert.match(src('NOTICE.md'), /ODbL/); assert.match(src('docs/audit/ip_register.md'), /Review in r42/);
});
test('Atlas: no grey ghost land, member-country mask, insets clear of the controls', () => {
  const r = src('src/atlas-explorer/renderer.js'), b = src('build/atlas.mjs');
  assert.match(r, /if \(false && main && GQX\.length\)/); assert.match(r, /var hm = H - strip - \(strip \? 46 : 0\);/);
  assert.match(b, /function inCountries\(/); assert.match(b, /!inCountries\(lon, lat, MEMB\)/);
  assert.match(src('src/atlas-explorer/explorer.js'), /What the Atlas is for/);
});
test('medals on ranking places 1 to 3, menu icons, radar first, arms fallback, slim widget box', () => {
  const css = src('src/css/brand.css');
  assert.match(src('src/js/30-ui.js'), /rk-medal m/); assert.match(css, /\.rk\.m1/); assert.match(css, /ol\.rk-list>li:nth-child\(-n\+3\)::before/); assert.match(css, /ol\.rk-lead>li:not\(\.rk-wait\):nth-child\(-n\+3\)::before/);
  assert.match(src('src/css/base.css'), /\/business\//); assert.match(src('src/js/40-place.js'), /'<div data-glance=/);
  assert.match(src('src/js/50-enrich.js'), /NZ_ARMS_FALLBACK/); assert.match(css, /\.nz-arms-fb/); assert.match(css, /section\.nz-share/);
});
test('Evidence Lab: every check opens with a chart', () => {
  const L = src('src/evidence_lab/lab.js');
  assert.match(L, /function cover\(r\)/); assert.match(L, /'<article class="elab-panel">'\+head\+chart\+/);
});
test('press coverage: verified articles only, no publisher images, negative coverage never listed', () => {
  const P = JSON.parse(src('build/source/press/nestlyzer.json'));
  assert.ok(P.articles.some((a) => a.domain === 'bisceglieviva.it' && a.date === '2026-12-12'));
  for (const a of P.articles) { assert.match(a.url, /^https:\/\//); assert.ok(a.synopsis.length > 80 && !('image' in a)); }
  assert.match(src('build/build_site.mjs'), /a\.published && a\.status === 'verified' && a\.sentiment !== 'negative'/);
});
test('Atlas: land-connected parts join the main map; remote parts stay insets', () => {
  const b = src('build/atlas.mjs');
  assert.match(b, /if \(!inCountries\(x \* B\.s \/ B\.kx, y \* B\.s, MEMB\)\) ok = false;/);
  assert.match(b, /inLand\(sf \* S3b \* \(q \+ r \/ 2\) \/ B\.kx, sf \* 1\.5 \* r\) && inCountries\(/, 'gap filling never paints sea or a neighbour');
});
