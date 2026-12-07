// r29 (owner 6 Dec: "finish all open items"): official prices for Austria, Belgium and the Netherlands with confirmed
// licences, as facts that never change a score; plus the audit fixes listed in the r29 report.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), J = (f) => JSON.parse(src(f));
const at = (cc, oid, k) => { const c = J('data/c/' + cc + '.json'), x = J('data/x/' + cc + '.json'), i = c.rows.findIndex((r) => String(r[c.cols.indexOf('oid')]) === oid); return x.cols[k][i]; };

test('Austria: STATISTIK AUSTRIA land and flat prices, Vienna from its districts, credited', () => {
  const x = J('data/x/AT.json'); assert.ok(x.cols.at_land_m2.filter((v) => v != null).length > 2000);
  assert.ok(at('AT', '70101', 'at_land_m2') > 600, 'Innsbruck land is expensive'); assert.ok(at('AT', '90001', 'at_land_m2') > 500, 'Vienna has a value');
  assert.ok(at('AT', '90001', 'at_flat_m2') > 4000 && at('AT', '90001', 'at_flat_m2') < 9000);
  assert.match(src('build/build_site.mjs'), /prices STATISTIK AUSTRIA/); assert.match(src('build/build_site.mjs'), /district median/);
});
test('Belgium: Statbel medians with at least 10 sales; Netherlands: CBS WOZ values, both CC BY 4.0 and credited', () => {
  const b = J('data/x/BE.json'); assert.ok(b.cols.be_house_med.filter((v) => v != null).length > 500); assert.ok(b.cols.be_n.every((v) => v == null || v >= 10));
  const n = J('data/x/NL.json'); assert.ok(n.cols.nl_woz.every((v) => v > 50000 && v < 2000000));
  assert.ok(at('NL', 'GM0363', 'nl_woz') > 400000, 'Amsterdam');
  const s = src('build/build_site.mjs'); assert.match(s, /prices Statbel \(CC BY 4\.0\)/); assert.match(s, /WOZ values CBS \(CC BY 4\.0\)/);
});
test('Prices are facts: no score input changes', () => {
  const m = J('data/meta.json'); assert.ok(!m.factors.some((f) => /^(at_land|at_flat|be_house|be_flat|nl_woz)/.test(f.id)));
  const d = src('src/atlas-explorer/data.js'); for (const k of ['at_land_m2', 'be_house_med', 'nl_woz']) assert.ok(d.includes(k + ":['"), k + ' on the Atlas');
});
test('Audit fixes: contrast (WCAG AA), tap areas, honest place intro, fuller ranking descriptions', () => {
  const b = src('src/css/base.css'); assert.match(b, /--ink-3:#5C6777;/); assert.match(b, /--blue:#1A62C2;/); assert.match(b, /\.studio-l span\{font-size:\.9em;color:var\(--ink-3\)\}/);
  assert.match(src('src/top/top.js'), /color:var\(--ink-3,#5c6777\)\}\.studio-line a/);
  const v = src('src/css/v3.css'); assert.match(v, /@media \(pointer:coarse\)\{\.crumbs a\{/); assert.match(v, /\.td-card>small\{color:color-mix/);
  const s = src('build/build_site.mjs'); assert.match(s, /--teal:#C2410C/); assert.match(s, /slugify\(reg\.name\) !== slugify\(r\.name\)/); assert.match(s, /#back-home\{white-space:nowrap\}/);
  const e = src('build/seo_expand.mjs'); assert.match(e, /Where to locate a company in '\+country\.name/); assert.match(e, /background:var\(--blue\);color:var\(--paper,#fff\)\}/); assert.doesNotMatch(e, /--blue:#EA580C/);
  assert.match(src('src/js/34-card-contract.js'), /role="img" aria-label="Municipal arms unavailable/);
  assert.match(src('src/js/30-ui.js'), /'<b title="' \+ esc\(x\.r\.name\) \+ '">'/);
});
