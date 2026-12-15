// r26: integrated-Atlas audit (NZX), atlas beauty and navigation, internet nodes, growth and capability catalogue.
// Behaviour is tested in the browser by tests/atlas_explorer/nzx_behaviour.cjs (release gate step explorer_nzx); these guard the contracts.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8');
test('NZX-01/02: Explorer uses the app decoder schema and stores catchments in residents', () => {
  const core = src('src/js/00-core.js').match(/names = \{([^}]*)\}/)[1].match(/[a-z_]+(?=:)/g).sort();
  const D = require(path.join(R, 'src/atlas-explorer/data.js'));
  assert.deepStrictEqual([...D.XTEXT].sort(), core, 'one typed schema for text columns');
  assert.strictEqual(D.XSCALE.reach100k, 1000); assert.strictEqual(D.XSCALE.reach300k, 1000);
  assert.match(D.textValue('econ', '{"gdp_pc":52000}'), /gdp pc: 52000/);
});
test('NZX-03: choosing a measure never clears the profile', () => {
  const e = src('src/atlas-explorer/explorer.js');
  assert.doesNotMatch(e.match(/function useField\([^]*?\n/)[0], /state\.profile=''/);
  assert.doesNotMatch(e.match(/function nativeLayer\([^]*?\n/)[0], /state\.profile=''/);
});
test('NZX-04: the Atlas links are assigned on their own line', () => {
  assert.match(src('src/js/30-ui.js'), /\n  \['#mt-atlas', '#map-atlas'\]\.forEach\(/);
});
test('NZX-07/08: pointer rebase and country selections exist in the renderer', () => {
  const r = src('src/atlas-explorer/renderer.js');
  assert.match(r, /function rebase\(\)/); assert.match(r, /type: 'country', cc: ucc/); assert.match(src('build/atlas.mjs'), /cc: WG\.ctry\.map\(\(c\) => c\[0\]\)/);
});
test('Atlas: coast clipping, varied cached textures, no ferry lines over the sea', () => {
  assert.match(src('build/atlas.mjs'), /function inLand\(lon, lat\)/);
  const A = require(path.join(R, 'src/atlas-explorer/atlas-art.js')); assert.strictEqual(A.version, '1.2.0');   // r41: eight tile variants per class assert.strictEqual(typeof A.motif, 'function');
  assert.match(src('src/atlas-explorer/renderer.js'), /var JUMP = WORLD \? 1e9 : 0\.5 \/ \(D\.s \|\| 0\.03\);/);
});
test('Internet nodes: collected from Wikidata (CC0), drawn when present', () => {
  const P = JSON.parse(src('build/collect/acquisition_plan.json'));
  for (const id of ['wd_ixp', 'wd_datacentre', 'wd_lau_qid']) { const t = P.tasks.find((x) => x.id === id); assert.ok(t, id); assert.strictEqual(t.licence.commercial_use_confirmed, true); assert.match(t.licence.name, /CC0/); }
  assert.match(src('build/atlas.mjs'), /'ixp', 'datacentre'(, '[a-z]+')*\]/);
});
test('Capability catalogue: one editable source, statuses honest, links internal', () => {
  const C = JSON.parse(src('build/content/capabilities.json'));
  const all = C.categories.flatMap((c) => c.capabilities);
  assert.ok(all.length >= 15);
  for (const x of all) { assert.ok(['available', 'in development', 'planned'].includes(x.status), x.name); assert.match(x.link, /^\//, x.name); }
  assert.ok(C.history.every((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date)));
  assert.doesNotMatch(JSON.stringify(C), /\b(nomad ?list|numbeo|comparis|teleport)\b/i, 'no competitor names in public text');
});
test('Discovery files are built and published', () => {
  const b = src('build/build_site.mjs'), p = src('build/public.mjs');
  for (const f of ['llms.txt', 'llms-full.txt', 'humans.txt', 'opensearch.xml', 'feed.xml', '.well-known/security.txt']) { assert.ok(b.includes("write('" + f + "'"), f); assert.ok(p.includes("'" + f + "'"), f); }
  assert.match(src('src/shell.html'), /opensearchdescription\+xml/);
});
