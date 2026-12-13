// r28 (24-hour audit, 5-6 Dec 2026): measured climate for every place, French broadband, 1:10m lakes on the Atlas,
// gzipped arms and Evidence Lab files with a plain fallback, the Atlas theme icon, and the evidence chips that wrap.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));
const J = (f) => JSON.parse(src(f));

test('Climate: WorldClim 2.1 normals for nearly every place, plausible and credited', () => {
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(R, 'build/source/worldclim_places.json.gz'))));
  assert.match(d.source, /WorldClim 2\.1/); assert.match(d.source, /CC BY 4\.0/); assert.ok(Object.keys(d.places).length > 140000);
  let n = 0, m = 0;
  /* r37: countries added after the last WorldClim collection (the 26 of 13 Dec 2026) get their values from the next collection,
     which samples every place in data/c; until then their cells stay empty (never estimated) and they are left out of this share */
  const PENDING = new Set(['UY', 'CL', 'PE', 'EC', 'CR', 'PA', 'DO', 'QA', 'KW', 'OM', 'BH', 'JO', 'KZ', 'UZ', 'GE', 'AM', 'ET', 'KE', 'NG', 'GH', 'CI', 'IR', 'BD', 'PK', 'ME', 'BA']);
  for (const f of fs.readdirSync(path.join(R, 'data/x'))) { if (!f.endsWith('.json') || f.startsWith('_') || PENDING.has(f.slice(0, 2))) continue; const x = J('data/x/' + f); for (const k of ['wc_hi', 'wc_lo', 'wc_pr', 'wc_sun']) assert.ok(Array.isArray(x.cols[k]), f + ' ' + k);
    x.cols.wc_hi.forEach((v, i) => { n++; if (v == null) return; m++; const lo = x.cols.wc_lo[i]; assert.ok(lo <= v && v < 50 && lo > -50, f + ' ' + i); }); }
  assert.ok(m / n > 0.98, 'measured climate for ' + m + ' of ' + n + ' places');
  const ch = J('data/x/CH.json'), c = J('data/c/CH.json'), i = c.rows.findIndex((r) => r[1] === 'Davos');
  if (i >= 0) assert.ok(ch.cols.wc_lo[i] < -8 && ch.cols.wc_hi[i] < 20, 'Davos is cold');
  assert.match(src('build/build_site.mjs'), /climate WorldClim 2\.1, 1970–2000 \(CC BY 4\.0\)/);
  assert.match(src('src/js/25-params.js'), /k: 'loMin'[^]*k: 'hiMax'[^]*k: 'prMax'/);
  for (const k of ['loMin', 'hiMax', 'prMax']) assert.ok(src('src/js/00-core.js').includes("'" + k + "'"), k + ' travels with the link');
});
test('France: Arcep broadband for the communes, credited, in the app and the Atlas', () => {
  const x = J('data/x/FR.json'), v = x.cols.bb100_pct.filter((z) => z != null);
  assert.ok(v.length > 33000 && v.every((z) => z >= 0 && z <= 100));
  assert.match(src('build/build_site.mjs'), /Arcep Ma connexion internet, June 2026 \(Licence Ouverte 2\.0\)/);
  assert.match(src('src/atlas-explorer/data.js'), /bb100_pct:\['Homes and premises that can get 100 Mbit\/s/);
});
test('Atlas: lakes from Natural Earth 1:10m with the Europe supplement; Lake Zurich and Lake Lucerne are drawn', () => {
  assert.match(src('build/atlas.mjs'), /ne_10m_lakes_simple\.json/);
  if (!has('switzerland/atlas/data.json.gz')) return;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(R, 'switzerland/atlas/data.json.gz'))));
  assert.ok(d.fine.lakes.length >= 10, d.fine.lakes.length + ' Swiss lakes');
});
test('Publication: arms and Evidence Lab files ship gzipped, and every reader tries .gz first with a plain fallback', () => {
  const p = src('build/public.mjs'); assert.match(p, /'rank', 'arms', 'evidence\/lab-detail', 'place-detail'\]/); assert.match(src('src/place/place.js'), /fetch\(u\+'\.gz'\)/); assert.match(src('src/evidence_lab/lab.js'), /item\.path\+'\.gz'\+v/); 
  const e = src('src/js/33-emblem-identity.js'); assert.strictEqual((e.match(/gzf\('\/data\/arms/g) || []).length, 3); assert.match(e, /\.catch\(plain\)/);
});
test('Atlas: the theme button shows the theme it switches to; app: evidence chips wrap', () => {
  assert.match(src('src/atlas-explorer/explorer.js'), /function thIcon\(\)/);
  assert.match(src('src/css/v3.css'), /#nz-evidence-actions\{flex-wrap:wrap/);
});
test('Finland: Statistics Finland home prices per m² for the municipalities with enough sales, credited, never scored', () => {
  const x = J('data/x/FI.json'), c = J('data/c/FI.json'), oi = c.cols.indexOf('oid'), h = c.rows.findIndex((r) => r[oi] === '091');
  assert.ok(x.cols.fi_m2[h] > 3000 && x.cols.fi_m2[h] < 9000, 'Helsinki price plausible'); assert.ok(x.cols.fi_m2.filter((v) => v != null).length > 200);
  assert.match(src('build/build_site.mjs'), /Statistics Finland table 13mx \(CC BY 4\.0\)/);
  assert.ok(!J('data/meta.json').factors.some((f) => /fi_m2/.test(f.id)), 'facts only, the scores keep their inputs');
});
