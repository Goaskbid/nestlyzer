// r38 (owner 13 Dec 2026): "less robotic voice here AND ADD EVIDENCE" (Insights, chart of the day) and
// "not so much empty shit areas" (hex maps, California and Nevada)
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = (f) => fs.readFileSync(path.join(R, f), 'utf8');

test('scatter readings name cases with their own figures, no corner-counting template', () => {
  const c = src('build/insights_charts.mjs');
  assert.ok(!/sit in the green corner/.test(c), 'old template gone');
  assert.match(c, /does best on both \(\$\{two\(g\[0\]\)\}\)/);
  assert.match(c, /is furthest behind \(\$\{two\(b\[0\]\)\}\)/);
});

test('family chart caption backs its claim with a named country and its numbers', () => {
  const s = src('build/insights.mjs');
  assert.ok(!s.includes('Culture, part-time rules and the cost of childcare explain the rest'), 'unsupported claim gone');
  assert.match(s, /its childcare law scores \$\{fmt\(odd\.x\)\} of 100, yet only \$\{fmt\(odd\.y\)\}% of women/);
});

test('chart of the day: no "Why it matters." label, an evidence line with the sources, no round pills in the decade box', () => {
  const s = src('build/insights.mjs');
  const card = s.slice(s.indexOf('class="ins-today"'), s.indexOf('<section class="ins-dec">'));
  assert.ok(!card.includes('Why it matters.') && !card.includes('What the chart shows.'), 'labels gone');
  assert.match(card, /'Evidence: '\+st/);
  assert.match(card, /Full table and method/);
  assert.ok(!/\.ins-dec-l a\{[^}]*border-radius:999px/.test(s), 'no pills');
});

test('hex maps: land within FILL_KM of a place goes to the nearest place (Voronoi), not left empty', () => {
  const a = src('build/atlas.mjs');
  assert.match(a, /const FILL_KM = \d+/);
  const km = +a.match(/const FILL_KM = (\d+)/)[1];
  assert.ok(km >= 500, 'no holes: fill bound ' + km);
  assert.match(a, /given to their nearest place/);
  // the fill runs before the sea and country-border steps, so nothing lands outside the country
  assert.ok(a.indexOf('given to their nearest place') < a.indexOf('sea cells left out') && a.indexOf('sea cells left out') < a.indexOf('cells outside the country left out'));
});

test('startup screen says in one or two plain lines why Nestlyzer, with figures from FACTS, for both modes', () => {
  const s = src('build/build_site.mjs'), b = src('src/js/90-boot.js');
  assert.match(s, /class="cine-why cine-why-home"><span class="cw-what"><b>What we do:<\/b> we compare more than \$\{fmtInt\(Math\.floor\(FACTS\.places \/ 10000\) \* 10000\)\}/); assert.match(s, /<b>Why you will love it:<\/b>/);
  assert.match(s, /class="cine-why cine-why-biz" hidden>/);
  assert.match(b, /\.cine-why-biz'\)\.forEach\(function \(x\) \{ x\.hidden = !biz; \}\)/);
});

test('atlas tiles: relief and mosaic level per cell, textured unmapped land, colour still the figure', () => {
  const r = src('src/atlas-explorer/renderer.js');
  assert.match(r, /var RL = new Int8Array\(M\)/);
  assert.match(r, /relief and mosaic \*\//);
  assert.match(r, /ctx\.fillStyle = ghostPattern\(\)/);
  // overlays stay faint so the data colour stays readable
  for (const a of r.match(/rgba\((?:255,250,232|12,30,26),\.(\d+)\)/g) || []) assert.ok(+a.match(/\.(\d+)\)/)[1] <= 15, a);
});

test('first-visit guide: helpful, never blocking, can be skipped, ticks steps off, never returns after dismissal', () => {
  const s = src('build/build_site.mjs'), b = src('src/js/90-boot.js');
  assert.match(s, /id="first-steps" hidden>/);
  assert.match(s, /data-fs-close aria-label="Skip the guide">Skip<\/button>/);
  for (const n of [1, 2, 3]) assert.match(s, new RegExp('<li data-fs="' + n + '">'));
  assert.match(b, /if \(!g \|\| store\('guided'\)\) return;/);
  assert.match(b, /store\('guided', 1\)/);
  assert.match(b, /tick\(1\)/); assert.match(b, /tick\(2\)/);
});

test('business profiles where firms decide often and the engine fits: luxury high street, retail park, two kinds of manufacturing', () => {
  const cfg = JSON.parse(src('data/meta.json')).config, P = cfg.profiles, icons = JSON.parse(src('build/icons/icons.json'));
  const cos = (a, b) => { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); let d = 0; for (const k of ks) d += (a[k] || 0) * (b[k] || 0); const n = (o) => Math.sqrt(Object.values(o).reduce((s, v) => s + v * v, 0)); return d / n(a) / n(b); };
  for (const k of ['biz_shop', 'biz_bigbox', 'biz_mfg_labour', 'biz_manufacturing']) {
    assert.ok(cfg.bizOrder.includes(k) && cfg.bizGroups.some(([, L]) => L.includes(k)) && icons[k], k);
    for (const o of cfg.bizOrder) if (o !== k) assert.ok(cos(P[k].weights, P[o].weights) < 0.9, k + ' too close to ' + o);
    assert.match(src('build/outcome_checks.mjs'), new RegExp('\\n  ' + k + ': \\['));
  }
  // luxury: very selective, key needs measured everywhere
  const hs = P.biz_shop; assert.strictEqual(hs.name, 'Luxury high-street location');
  assert.ok(hs.must.some((m) => m.k === 'prime_s' && m.op === '>=' && m.v === 1) && hs.weights.prime >= 30 && hs.unknownMust === 'exclude', 'only prime shopping streets');
  const wtop = JSON.parse(src('data/rank/world.json')).profiles.biz_shop.top.map((x) => x[1]);
  assert.ok(wtop.length >= 45 && wtop.slice(0, 6).includes('Westminster') && wtop.slice(0, 6).includes('Manhattan (New York)'), 'the street rank leads the world list: ' + wtop.slice(0, 6));
  assert.ok(wtop.includes('Puxi') && wtop.includes('Annex') && wtop.includes('Pinheiros (São Paulo)'), 'districts, not whole-city entries');
  assert.match(src('build/build_global_rank.js'), /coast: 1, prime: 1 \};   \/\/ absolute and comparable everywhere/);
  const ps = JSON.parse(src('build/source/prime_streets_2025.json')); assert.ok(ps.rows.length >= 140, 'r39: every surveyed street'); assert.match(ps.source, /Cushman & Wakefield, Main Streets Across the World 2025/);
  let placed = 0; for (const c of JSON.parse(src('data/meta.json')).countries) placed += (JSON.parse(src('data/x/' + c.cc + '.json')).cols.prime_s || []).filter((v) => v != null).length;
  assert.ok(placed >= 90 && placed <= 141, 'prime streets placed ' + placed);   // r39: several streets can share a place
  const x = JSON.parse(src('data/c/CH.json')), zi = x.rows.findIndex((r) => r[x.cols.indexOf('name')] === 'Zürich'); assert.strictEqual(JSON.parse(src('data/x/CH.json')).cols.prime_s[zi], 86, 'Bahnhofstrasse, US$1,051 (r39 rent scale)');
  // retail park: growth weighted, with competition and crowding
  assert.ok(P.biz_bigbox.weights.demographics >= 25 && P.biz_bigbox.weights.compete >= 10 && P.biz_bigbox.weights.crowd >= 5);
  // labour- vs capital-intensive manufacturing
  assert.strictEqual(P.biz_manufacturing.name, 'Capital-intensive manufacturing'); assert.strictEqual(P.biz_mfg_labour.name, 'Labour-intensive manufacturing');
  assert.ok(P.biz_mfg_labour.weights.focus >= 30 && P.biz_mfg_labour.weights.affordability >= 10 && !P.biz_mfg_labour.weights.campus);
  assert.ok(P.biz_manufacturing.weights.campus >= 10 && P.biz_manufacturing.weights.cluster, 'skills and the cluster lead capital-intensive plants');
  const g = src('build/build_global_rank.js'); assert.match(g, /const TALENT = \{ biz_shop: 1, biz_manufacturing: 1,/); assert.match(g, /RETAIL_GROWTH = new Set\(\['biz_bigbox', 'biz_mfg_labour'\]\)/);
  for (const r of ['biz_fastfood', 'biz_cafe', 'biz_grocery', 'biz_bizhotel', 'biz_wholesale']) assert.ok(!cfg.bizOrder.includes(r), r + ' not offered');
  assert.ok(!P.biz_clinic.needs.some((n) => n[0] === 'An older population'), 'demographics is population growth');
});

test('bespoke business profile generator: hidden bases, own weights and validated must-haves, shareable', () => {
  const cfg = JSON.parse(src('data/meta.json')).config, P = cfg.profiles, B = require('../src/js/26-business-priority.js');
  for (const k of ['biz_bespoke_office', 'biz_bespoke_industrial', 'biz_bespoke_retail']) {
    assert.ok(P[k].bespoke && cfg.bizDormant.includes(k) && !cfg.bizOrder.includes(k), k + ' hidden base');
    assert.ok(P[k].mustOptions.length >= 8 && Object.keys(P[k].weights).length >= 10, k + ' options');
  }
  const x = B.create(P, 'biz_bespoke_industrial', P.biz_bespoke_industrial.weights, [{ k: 'mway_km', v: 8 }, { k: 'anyport_km', v: 40 }]);
  assert.deepStrictEqual(x.profile.must.map((m) => m.label), ['a motorway within 8 km', 'a sea or inland port within 40 km']);
  assert.strictEqual(B.decode(P, B.encode(x)).profile.must.length, 2);
  assert.throws(() => B.create(P, 'biz_logistics', P.biz_logistics.weights, [{ k: 'mway_km', v: 5 }]));
  assert.throws(() => B.create(P, 'biz_bespoke_retail', P.biz_bespoke_retail.weights, [{ k: 'none', v: 1 }]));
  const ui = src('src/js/30-ui.js'), bl = src('src/more/builder.js');
  assert.match(ui, /data-builder data-bespoke/); assert.match(bl, /Bespoke: ' \+ esc\(b\[1\]\)/); assert.match(bl, /data-bizmust=/);
});

test('local competition and crowding: computed for every country, read by the engine, labelled as estimates', () => {
  const m = JSON.parse(src('data/meta.json')), e = src('src/engine.js');
  for (const c of m.countries) { const x = JSON.parse(src('data/x/' + c.cc + '.json')).cols; assert.ok(x.comp_s && x.comp_s.some((v) => v != null) && x.crowd_s, c.cc + ' competition'); }
  assert.match(e, /if \(fin\(xx\.comp_s\)\) out\.compete = xx\.comp_s;/); assert.match(e, /compete:'Estimated from where people live/);
  assert.match(m.categoryLabels.compete, /estimate/);
  const b = src('build/build_competition.py'); assert.match(b, /Huff/); assert.match(b, /n_supermarkets_10k/);
});

test('text audit: one advice notice per page at the end, articles before country names, no repeated strengths, no internal labels', () => {
  const s = src('build/build_site.mjs'), seo = src('build/seo_expand.mjs'), vp = src('build/voice_place.mjs');
  assert.ok(!s.includes('<h2>Minimum disclosure</h2>'), 'footer disclosure merged into the one notice');
  assert.ok(!s.includes('Rankings are decision aids, not advice.'), 'no third disclaimer in the data line');
  assert.match(s, /\$\{body\}\$\{p === '\/legal\/' \? '' : SITE_NOTE\.replace/, 'notice after the body');
  assert.match(s, /body = withArticles\(body\)/); assert.match(seo, /html=withArticles\(compactHTML\(html\)\)/);
  assert.ok(!vp.includes("'Where it shines: {list}.'"), 'strengths are named once, in the opening sentence');
  assert.ok(!s.includes('Swiss input module:') && !s.includes("'Regional overview: population, geography'"), 'no internal module labels');
  assert.match(seo, /AUDIENCE\[p\]/, 'ranking titles say who it is for ("young families")');
  assert.ok(!seo.includes("'. Model '+esc(env.config.rankingMethod)"), 'no raw model/version label');
  assert.ok(!src('build/evidence_lab_page.cjs').includes('stored audit'));
  return import('../build/prose.mjs').then((m) => assert.strictEqual(m.withArticles('in United States, across Netherlands, the United Kingdom'), 'in the United States, across the Netherlands, the United Kingdom'));
});

test('hex maps have no holes: every enclosed land gap is filled outward from its rim, whatever its size', () => {
  const a = src('build/atlas.mjs');
  assert.ok(!a.includes('if (comp.length > 12) continue;'), 'no size cap on filled gaps');
  assert.match(a, /never these holes again/); assert.match(a, /breadth-first Voronoi/);
  assert.match(a, /never walk outside the frame/, 'the gap search stays bounded');
});

test('labour-intensive manufacturing keeps its "fair cost" promise: affordability carries real weight', () => {
  const m = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data/meta.json')));
  const w = m.config ? m.config.profiles.biz_mfg_labour.weights : m.profiles.biz_mfg_labour.weights;
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  assert.ok(w.affordability / tot >= 0.2, 'affordability share ' + w.affordability / tot);
});

test('IP audit: the published meta.json leaves out build-only keys, and no shipped script needs them', () => {
  const s = src('build/public.mjs'); const m = /META_INTERNAL = (\{[^;]+\});/.exec(s); assert.ok(m, 'list present');
  const L = Function('return ' + m[1])(); const keys = [...L.top, ...L.config];
  assert.ok(keys.includes('auditSummary') && keys.includes('bizDormant'));
  const dir = path.join(R, 'src'), names = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(js|html)$/.test(f)) names.push(p); } })(dir);
  const all = names.map((p) => fs.readFileSync(p, 'utf8')).join('\n');
  for (const k of keys) assert.ok(!new RegExp('\\b' + k + '\\b').test(all), k + ' is read by browser code, so it must stay published');
  const site = path.join(R, '_site/data/meta.json');
  if (fs.existsSync(site)) { const j = JSON.parse(fs.readFileSync(site, 'utf8')); for (const k of L.top) assert.ok(!(k in j), k); for (const k of L.config) assert.ok(!(k in j.config), k); }
});

test('IP audit: published metadata names no build-script paths', () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, '..', 'data/meta.json'), 'utf8');
  assert.doesNotMatch(s, /\bbuild\/[a-z_0-9]+\.(?:py|mjs|js)\b/, 'meta.json mentions a build script');
});
