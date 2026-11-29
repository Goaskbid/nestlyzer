// NZ12-01 / NZ12-05 acceptance (adapted from the Upload (12) audit probe): for every public household profile, the production
// toHash/fromHash round trip and the restore validator give exactly the same eligible places, scores and order.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.resolve(__dirname, '..');
const E = require(root + '/src/engine.js'), D = require(root + '/src/data.js'), acorn = require(root + '/build/vendor/acorn.cjs'), meta = JSON.parse(fs.readFileSync(root + '/data/meta.json'));
const sh = JSON.parse(fs.readFileSync(root + '/data/c/CH.json')), xs = JSON.parse(fs.readFileSync(root + '/data/x/CH.json')), all = D.hydrate(sh), NM = { kg: 1, lake: 1, river: 1, port: 1, iport: 1, mport: 1, chem: 1, border: 1, metro: 1, land: 1, sea: 1, shore: 1 };
all.forEach((r, i) => { r.x = {}; for (const k in xs.cols) { const v = xs.cols[k][i]; if (v != null) r.x[k] = NM[k] ? xs.strs[v] : v; } D.fixShore(r); });
const rows = all.filter((r) => !r.superseded);
const source = fs.readFileSync(root + '/src/js/00-core.js', 'utf8'), ast = acorn.parse(source, { ecmaVersion: 'latest' }), names = ['toHash', 'fromHash', 'parseSharedWeights', 'cleanProfile'];
const code = ast.body.filter((n) => n.type === 'FunctionDeclaration' && names.includes(n.id.name)).map((n) => source.slice(n.start, n.end)).join('\n');
const sig = (a) => JSON.stringify(a.scored.map((x) => [x.id, x.overall]));
test('every public household profile survives link, reopen and restore unchanged', () => {
  const engine = new E(meta, {}), ctx = { URLSearchParams, META: meta, ENGINE: engine, window: {}, FKEYS: [], LANG_NAMES: {}, fin: Number.isFinite, store: () => null, document: { getElementById: () => null }, location: { hash: '' }, S: {}, btoa, atob, escape, unescape };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  let n = 0;
  for (const key of meta.config.order.filter((k) => k !== 'self_fit')) {
    const profile = JSON.parse(JSON.stringify(engine.profiles[key])); if (!profile || profile.business) continue; n++;
    Object.assign(profile, { base: key, baseProfile: key, custom: true });
    engine.profiles.self_fit = profile; ctx.S = { cc: 'CH', profile: 'self_fit', custom: profile, region: 'ALL', area: 'ALL', layer: 'score', sort: 'score', f: {}, method: 'v2' };
    const a = engine.rank(rows, 'self_fit', { country: 'CH', subRanks: false });
    const hash = ctx.toHash(); ctx.location.hash = hash; ctx.S = { f: {} }; ctx.fromHash();
    assert.ok(ctx.S.custom, key + ': the link decodes'); engine.profiles.self_fit = ctx.S.custom;
    const b = engine.rank(rows, 'self_fit', { country: 'CH', subRanks: false });
    assert.strictEqual(sig(b), sig(a), key + ': same eligible places, scores and order after reopening the link');
    engine.profiles.self_fit = ctx.cleanProfile(JSON.parse(JSON.stringify(profile)));
    assert.strictEqual(sig(engine.rank(rows, 'self_fit', { country: 'CH', subRanks: false })), sig(a), key + ': same result after export and restore');
  }
  assert.ok(n >= 26, 'all public household profiles tested (' + n + ')');
  // a damaged or unknown-version link never replaces a working own profile
  const good = { name: 'x', weights: { family: 5 }, strict: {}, minPop: 1200 };
  ctx.S = { f: {}, custom: good }; ctx.location.hash = '#/explore?cc=CH&p=self_fit&cp=' + Buffer.from(JSON.stringify({ v: 9, weights: { family: 1 } })).toString('base64url'); ctx.fromHash();
  assert.strictEqual(ctx.S.custom, good); assert.ok(ctx.S.linkError);
  ctx.S = { f: {}, custom: good }; ctx.location.hash = '#/explore?cc=CH&p=self_fit&cp=@@@'; ctx.fromHash(); assert.strictEqual(ctx.S.custom, good);
  // the coastal profile's namespaced must-have key is valid
  assert.ok(ctx.cleanProfile(Object.assign({}, engine.profiles.coastal)), 'coastal restores (f:geo_coast_km)');
  assert.strictEqual(ctx.cleanProfile({ weights: { family: 1 }, must: [{ k: 'bad key!', op: '<=', v: 1 }] }), null, 'a genuinely invalid key is refused');
});
test('NZ12-06: constructing another engine never changes an existing engine', () => {
  const e1 = new E(meta, {}), p = Object.assign(JSON.parse(JSON.stringify(e1.profiles.student)), { base: 'student', baseProfile: 'student', custom: true });
  e1.profiles.self_fit = p; const before = sig(e1.rank(rows, 'self_fit', { country: 'CH', subRanks: false }));
  const e2 = new E(meta, {}); e2.profiles.self_fit = { name: 'other', weights: { jobs: 9 }, strict: {}, minPop: 1200 }; e2.rank(rows, 'self_fit', { country: 'CH', subRanks: false });
  assert.strictEqual(sig(e1.rank(rows, 'self_fit', { country: 'CH', subRanks: false })), before);
});
