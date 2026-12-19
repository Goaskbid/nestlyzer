// r36 (owner 12 Dec, afternoon): evidence before score, North America and Switzerland in world lists, atlas groups and
// focus areas, reliability of the atlas, an annual and daily refresh cycle with a source watch
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8'), has = (f) => fs.existsSync(path.join(R, f));

test('evidence gate: a missing criterion pulls the score to the middle; key criteria and three quarters of the weight are needed for top lists', () => {
  const g = src('build/build_global_rank.js');
  assert.match(g, /score = 50 \+ \(score - 50\) \* \(0\.5 \+ 0\.5 \* E\)/);
  assert.match(g, /const KEY = Object\.keys\(w\)\.filter\(\(ck\) => w\[ck\] \/ tot >= 0\.2\)/);
  assert.match(g, /p\._E < \+\(process\.env\.NZ_EMIN \|\| 0\.75\)\) KO\.add\(p\.id\)/);
  const G = JSON.parse(src('data/rank/global.json')).scopes.world.profiles;
  // owner's screenshot: Saint-Henri (Quebec), three boxes ticked, was the world's best manufacturing location
  assert.ok(!G.biz_manufacturing.top.slice(0, 20).some((t) => /Saint-Henri/.test(t[1])), 'Saint-Henri left the manufacturing top 20');
  assert.ok(G.biz_manufacturing.unproven > 0 && (G.biz_manufacturing.key || []).length > 0);
  assert.match(src('src/more/more.js'), /<b>Score basis:<\/b> figures for /);   // positive wording: the 19 Oct rule bans gap phrases (tests/test_v210.py)
  assert.match(src('build/build_site.mjs'), /5\. No score without evidence/);
});

test('world and continental top 20 hold at most three places per country; country groups keep plain order', () => {
  const S = JSON.parse(src('data/rank/global.json')).scopes;
  let checked = 0;
  for (const sk of ['world', 'europe', 'americas', 'asia_pacific']) for (const [k, v] of Object.entries((S[sk] || {}).profiles || {})) {
    const c = {}, cc = (t) => t[0].split(':')[0]; for (const t of v.top.slice(0, 20)) c[cc(t)] = (c[cc(t)] || 0) + 1;
    // a fourth place of a country may stand in the first 20 only when no other country had a place left to fill the slot
    if (Object.values(c).some((n) => n > 3)) assert.ok(v.top.slice(20).every((t) => (c[cc(t)] || 0) >= 3), sk + ' ' + k);
    if (sk === 'world') { assert.ok(Object.values(c).every((n) => n <= 3), 'world ' + k); checked++; }
  }
  assert.ok(checked >= 40);
  assert.match(src('build/build_global_rank.js'), /const DIV = \+\(process\.env\.NZ_DIV \|\| 3\)/);
  assert.match(src('build/world_page.mjs'), /at most three per country/);
});

test('profile pages open with the worldwide top 20 and the continents, not with Switzerland first', () => {
  const s = src('build/build_site.mjs');
  assert.doesNotMatch(s, /Switzerland first, where the data runs deepest/); assert.doesNotMatch(s, /Switzerland, top 20<\/h2>/);
  assert.match(s, /function worldTop20\(p\)/); assert.match(s, /<\/style>\$\{rankTiles\(p, 'places'\)\}/);
});

test('atlas: map switches show at once what is opening; groups and focus areas come from the manifest', () => {
  const e = src('src/atlas-explorer/explorer.js');
  assert.match(e, /function go\(url,label\)\{loading\.hidden=false;/);
  assert.match(e, /if\(hit==='group'\)go\(/); assert.doesNotMatch(e, /if\(hit==='group'\)location\.assign/);
  assert.match(e, /focus:'Focus areas'/); assert.match(e, /if\(grp\.box\)\{const \[x0,y0,x1,y1\]=grp\.box;/);
  assert.match(e, /l\.rel='prefetch'/);
  assert.match(src('build/build_atlas_explorer.mjs'), /kind:g\.kind,box:g\.box,note:g\.note/);
});

test('focus areas: Greater New England, Pearl River Delta, Moscow-St Petersburg-Kazan, Rio to Buenos Aires and more', () => {
  const a = src('build/atlas.mjs');
  for (const id of ['new_england', 'pearl_river', 'russia_core', 'rio_plata', 'tokyo_osaka', 'upper_rhine', 'lake_constance']) assert.match(a, new RegExp("\\['" + id + "', '"), id);
  assert.match(a, /if \(recs\.length < 50\)/);
  // map frame: nearest land masses join until 95% of residents are inside (Southeast Asia was drawn as "Philippines plus")
  assert.match(a, /if \(cum \/ PT >= 0\.95 && Math\.hypot\(C\[i\]\.x - M0\.x, C\[i\]\.y - M0\.y\) > 0\.6 \* SPAN0\) break;/);   // r42: near land still joins the main frame
  // a focus area is its own frame (no insets); declared outside the inset block, whose own G array shadows the group
  assert.match(a, /const isFocus = !!\(G && G\.box\);/); assert.match(a, /const far = C\.map\(\(c, i\) => !isFocus && /);
  if (has('_site/assets/atlas-explorer/manifest.json')) {
    const m = JSON.parse(src('_site/assets/atlas-explorer/manifest.json')), f = (m.groups || []).filter((g) => g.kind === 'focus');
    if (f.length) { assert.ok(f.length >= 10, 'focus areas published: ' + f.length); for (const g of f) assert.ok(g.box && g.box.length === 4 && g.n >= 50, g.id); }
  }
  assert.match(src('docs/ONTOLOGY.md'), /focus area \(r36\)/);
});

test('source watch: header check only, verdicts new, moved, failing, dried; replacement candidates; workflow at most daily', () => {
  const out = cp.execFileSync('python3', ['build/collect/source_watch.py', '--offline'], { cwd: R, encoding: 'utf8' });
  const n = +out.match(/^(\d+) sources watched/)[1]; assert.ok(n >= 50, out);
  const py = `import sys; sys.path.insert(0,'build/collect'); import source_watch as w
ok={'status':200,'last_modified':'Mon, 01 Dec 2026 00:00:00 GMT','etag':'a','length':'5','moved_to':None,'error':None}
s,v=w.classify(None,ok,'2026-12-12'); assert v=='ok',v
s,v=w.classify(s,dict(ok,etag='b'),'2026-12-13'); assert v=='new',v
bad={'status':404,'error':'HTTP 404','moved_to':None}
for i,exp in enumerate(['failing','failing','dried']): s,v=w.classify(s,bad,'2026-12-2%d'%i); assert v==exp,(i,v)
s,v=w.classify(s,{'status':301,'moved_to':'https://x','error':None},'2026-12-30'); assert v=='moved' and s['fails']==0
s,v=w.classify(None,dict(ok,last_modified='Mon, 01 Jan 2022 00:00:00 GMT'),'2026-12-12'); assert v=='stale',v
print('ok')`;
  assert.match(cp.execFileSync('python3', ['-c', py], { cwd: R, encoding: 'utf8' }), /ok/);
  const s = src('build/collect/source_watch.py'); assert.match(s, /method=method/); assert.match(s, /MAX_REQ = 200/); assert.match(s, /PAUSE = 1\.0/); assert.match(s, /MAX_REPORT = 60000/); assert.match(s, /T = T\[:MAX_REQ\]/);
  assert.match(src('build/collect/workflows/nz-source-watch.yml'), /timeout-minutes: 10/); assert.match(src('build/collect/workflows/nz-source-watch.yml'), /git push -qf/); assert.doesNotMatch(s, /\.read\(\)/, 'reads no bodies');
  const alt = JSON.parse(src('build/collect/source_alternatives.json')).sources; assert.ok(Object.keys(alt).length >= 15);
  const wf = src('build/collect/workflows/nz-source-watch.yml'); assert.match(wf, /cron: '41 4 \* \* \*'/); assert.doesNotMatch(wf, /cron: '[^']*\*\/[1-5] /);
});

test('one logo, all aligned: generated pages use the site header and the site column (owner: "one logo, all aligned")', () => {
  const base = src('src/css/base.css').match(/\.page\{max-width:(\d+)px/)[1], seo = src('build/seo_expand.mjs').match(/body>main\{max-width:(\d+)px/)[1];
  assert.strictEqual(seo, base, 'same column width'); assert.match(src('src/top/top.js'), /header\.seo-h/); assert.match(src('build/build_site.mjs'), /window\.__NZH=/);
});
