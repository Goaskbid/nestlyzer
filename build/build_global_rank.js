/* Global and continental rankings, two-level model (2.11).
   A country ranking scores a place against the rest of its own country, so its scores cannot be sorted across countries.
   The cross-country score therefore has two levels per category:
     national level  N: the country's standing on comparable national figures (data/national.json, 0-100 across the
                        45 countries: World Bank WDI, Transparency International, V-Dem, Women Business and the Law, ND-GAIN)
     place level     L: the place's own category score inside its country, from the same engine and data as the country
                        ranking (local, regional and national measures)
     global category score = alpha x N + (1 - alpha) x L
   alpha is the share of the category that differs mainly between countries (safety and health mostly national, access and
   lifestyle mostly local). Where a measure is already absolute and comparable (distances, residents within 100 km,
   terrain), it is re-scored across the whole scope instead. Only places that pass the profile's requirements in their
   own country are ranked; criteria without a value are left out and at least 60% of the profile's weight must be scored.
   Output: data/rank/global.json (top 100 per profile and scope); NZ_BENCH=1 also writes the full ranks to
   build/.cache/global_full.json for the benchmark (tests/rank_benchmark.py).
   node build/build_global_rank.js */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const D = require(path.join(ROOT, 'src/data.js')), E = require(path.join(ROOT, 'src/engine.js'));
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/meta.json')));
const NAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/national.json')));
/* r37 (owner: "there is no car plant in switzerland. why is geroldswil THE place globally to place an auto plant? why did evidence lab
   and data fail you here?"): Switzerland's "cluster" was all industry jobs within 15 km, not car making, and nothing at national
   level said that Switzerland builds no cars. Sector evidence now comes first for sector profiles:
   - OICA world motor vehicle production 2025 (oica.net, published April 2026) per 1,000 residents (World Bank population)
     gives the national automotive score (log scale, 0-100); a country that builds no cars at volume cannot lead the world
     automotive list (AUTO_NONE: no assembly plant at volume; the Netherlands is listed by OICA with 0).
   - World Bank high-technology exports (% of manufactured exports, TX.VAL.TECH.MF.ZS) is the national sector score for
     semiconductors, aerospace and pharmaceutical production.
   - a cluster that is only "all industry jobs nearby" is not evidence of this sector (engine clusterProxy), so it neither
     counts as a measured key criterion nor fills the evidence share. */
const OICA2025 = { AT: 70900, BE: 253418, FI: 26794, FR: 1463991, DE: 4148836, IT: 474044, NL: 0, PT: 341361, ES: 2274026, SE: 251659, UK: 764715, CZ: 1452776, HU: 411776, PL: 628276, RO: 545510, SK: 1070000, SI: 61431, RS: 51417, RU: 853897, KZ: 170582, UZ: 462343, TR: 1419464, CA: 1237075, MX: 4092448, US: 10243844, AR: 490876, BR: 2644054, CO: 34546, AU: 6127, CN: 34530738, IN: 6490810, ID: 1147600, JP: 8410232, MY: 747780, PK: 190082, KR: 4102200, TH: 1455569, EG: 89570, MA: 501965, ZA: 618077 };
const AUTO_NONE = new Set(['CH', 'LI', 'NL', 'NO', 'DK', 'IE', 'IS', 'LU', 'MT', 'CY', 'EE', 'LV', 'LT', 'IL', 'SG', 'HK', 'NZ', 'KW', 'QA', 'BH']);
const POP = {}, HTX = {}; { const rd = (f, o, since) => { const p = path.join(ROOT, 'build/source/wdi', f); if (!fs.existsSync(p)) return; for (const ln of fs.readFileSync(p, 'utf8').split('\n').slice(1)) { const m = ln.match(/,([A-Z]{3}),(\d{4}),([-\d.eE]+)\s*$/); if (m && +m[2] >= since && (!o[m[1]] || +m[2] > o[m[1]][0])) o[m[1]] = [+m[2], +m[3]]; } }; rd('sp.pop.totl.csv', POP, 2015); rd('tx.val.tech.mf.zs.csv', HTX, 2018); }
const ISO3_OF = (() => { const o = {}; try { const t = fs.readFileSync(path.join(ROOT, 'build/build_national.py'), 'utf8'); for (const m of t.matchAll(/'([A-Z]{2})': '([A-Z]{3})'/g)) o[m[1]] = m[2]; } catch (e) {} return o; })();
const SECTOR = { auto: {}, hightech: {} }; { const per = {}; for (const cc of Object.keys(NAT.countries)) { const pp = POP[ISO3_OF[cc]]; if (AUTO_NONE.has(cc)) per[cc] = 0; else if (OICA2025[cc] != null && pp) per[cc] = 1000 * OICA2025[cc] / pp[1]; }
  const mx = Math.max(...Object.values(per)); for (const cc in per) SECTOR.auto[cc] = Math.round(1000 * Math.log10(1 + per[cc]) / Math.log10(1 + mx)) / 10;
  const hv = {}; for (const cc of Object.keys(NAT.countries)) { const h = HTX[ISO3_OF[cc]]; if (h) hv[cc] = h[1]; } const hm = Math.max(...Object.values(hv)); for (const cc in hv) SECTOR.hightech[cc] = Math.round(1000 * hv[cc] / hm) / 10; }
const SECTOR_OF = { biz_auto: 'auto', biz_semis: 'hightech', biz_aero: 'hightech', biz_pharma_production: 'hightech' };
const SECTOR_SPECIFIC = new Set(['biz_auto', 'biz_semis', 'biz_aero', 'biz_pharma_production', 'biz_cleantech', 'biz_energy_intensive', 'biz_port_industry', 'biz_food_processing']);
const eng = new E(meta, {});
const CONT = { americas: ['US', 'CA', 'BR', 'MX', 'AR', 'CL', 'CO', 'UY', 'CR', 'PA', 'PE', 'EC', 'DO'], asia_pacific: ['JP', 'KR', 'TW', 'SG', 'HK', 'AU', 'NZ', 'MY', 'ID', 'IN', 'CN', 'VN', 'TH', 'PH', 'KZ', 'UZ', 'PK', 'BD'], mideast_africa: ['IL', 'AE', 'SA', 'QA', 'MA', 'ZA', 'EG', 'KW', 'OM', 'BH', 'JO', 'IR', 'ET', 'KE', 'NG', 'GH', 'CI'] };   // 2.14: the Middle East and Africa get their own scope   // 2.14: Russia, Türkiye and Georgia rank with Europe (transcontinental; most residents live in the European part or at the European border)
// Africa has no scope of its own yet: Morocco and South Africa rank in the world list
const contOf = (cc) => CONT.americas.includes(cc) ? 'americas' : CONT.asia_pacific.includes(cc) ? 'asia_pacific' : CONT.mideast_africa.includes(cc) ? 'mideast_africa' : 'europe';
// company sites: the national part of 'site fit' is labour cost for cost-driven sites and talent for skills-driven ones
/* r38 (owner: "we must assume western markets are saturated with online erosion. growth matters and safety"): for trade
   counters, growth between countries is the country's growth momentum (data/national.json: real GDP growth over five
   years, its change and FDI inflows); inside a country it stays population growth. */
const RETAIL_GROWTH = new Set(['biz_bigbox', 'biz_mfg_labour']);
const TALENT = { biz_shop: 1, biz_manufacturing: 1, biz_tech: 1, biz_lab: 1, biz_hq: 1, biz_services: 1, biz_pharma_production: 1, biz_finance: 1, biz_semis: 1, biz_aero: 1, biz_media: 1 };
const ALPHA = { focus: 0.5,  safety: 0.6, health: 0.6, governance: 0.6, jobs: 0.5, affordability: 0.5, environment: 0.4, family: 0.4, foundation: 0.35, mobility: 0.25, freight: 0.25, tax: 0.3, cluster: 0.4 };   // r37: cluster gains a national part only for sector profiles (SECTOR_OF), from sector statistics   // 2.15.30: tax gains a national part (tax take, government debt and budget balance)
// a country without a national figure for a category gets the median country (no gain from a gap, no penalty)
const MED = {}; for (const ck of Object.keys(ALPHA)) { const v = Object.values(NAT.countries).map((c) => c.cats[ck]).filter((x) => x != null).sort((a, b) => a - b); if (v.length) MED[ck] = v[Math.floor(v.length / 2)]; }
/* 2.13 business climate: what companies weigh between countries (owner's list, 1 Nov 2026) as national levels from
   data/national.json, mixed per kind of site. Key drivers carry the larger weights (★ in the method page). It is a
   quarter of a business site's cross-country score; inside a country it is the same for every place. */
const BCF = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/bizclimate_mix.json')));   // 2.13: one source for the mixes (also the app and the insights pages)
const BC_KEYS = BCF.keys, BC_DEFAULT = BCF.default, BC_MIX = BCF.mix, BC_SHARE = BCF.share;
const BC_MED = {}; for (const ck of BC_KEYS) { const v = Object.values(NAT.countries).map((c) => c.cats[ck]).filter((x) => x != null).sort((a, b) => a - b); if (v.length) BC_MED[ck] = v[Math.floor(v.length / 2)]; }
function bizClimate(cc, k) { const mix = BC_MIX[k] || BC_DEFAULT, C = (NAT.countries[cc] || {}).cats || {}; let n = 0, d = 0; for (const ck in mix) { const v = C[ck] != null ? C[ck] : BC_MED[ck]; if (v != null) { n += mix[ck] * v; d += mix[ck]; } } return d ? n / d : null; }
const ABS = { reach: 'reach100k', reach300: 'reach300k', flatland: 'relief' };   // within-country percentiles replaced by the absolute measure, re-scored across the scope
const NM = { kg: 1, lake: 1, river: 1, port: 1, iport: 1, mport: 1, chem: 1, fin: 1, border: 1, metro: 1, land: 1, sea: 1, tz: 1, shore: 1 };
const GMIN_HOME = 10000, GMIN_CITY = +(process.env.NZ_CITYMIN != null ? process.env.NZ_CITYMIN : 50000);
// 2.14 (world-4): profiles whose evidence is about cities (where students, mobile professionals, singles, head offices
// and knowledge firms actually go) compare towns and cities with 50,000+ residents across countries
const CITYP = Object.fromEntries(['student', 'expat_professional', 'young_professional', 'single', 'dinks', 'urban', 'car_free', 'digital_native', 'biz_hq', 'biz_tech', 'biz_services', 'biz_finance', 'biz_bank', 'biz_wealth', 'biz_broker', 'biz_insurer', 'biz_fund', 'biz_commodity', 'biz_crypto', 'biz_swf', 'biz_media', 'biz_contact_center', 'biz_lab'].map((k) => [k, 1]));
/* 2.12: the place level is the place's standing in its country on a normal scale (z score), not its rank percentile.
   A percentile gives the best place of a small country the same 100 as the best of 4,000 US places, so whichever country
   has the better national figures filled a continental top 100 on its own (Americas: 100 of 100 Canadian). On the z scale
   the top 1% of a large country sits further out than the top 30% of a small one, and the national standing shifts each
   country's whole distribution; tails therefore reflect both the country and how exceptional the place is within it. */
function probit(p) { const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771909, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) return -probit(1 - p);
  const q = p - 0.5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
/* 2.13.3 (audit NZD-003): world scores reached 109.7 on a 0-100 scale because the place level (50 + 18 z) is
   unbounded. The published score now passes through a smooth, strictly increasing curve (BOUND): unchanged in the middle
   (slope 1 at 50), compressed only in the tails, always inside 0-100. The curve is strictly increasing, so the order is
   the model's own; it is now sorted on the exact score (before: the score rounded to 0.1, ties broken by the in-country
   percentile), which only swaps near-ties: 99.4% of top-10 sets and 223 of 224 number ones are unchanged. Calibration
   of the scale, not clipping.
   A variant that bounds the place level itself (tails weigh less against national figures) was measured: it keeps
   64.5% of the world top-10s and 22 of 56 number ones, a model change left for the owner's decision. */
/* 2.14: a cap on the place level (NZ_LCAP, e.g. 0.01 = top 1%) was measured and not adopted: it tied the top tens and
   lowered the published-ranking benchmark (fDi, EIU). The z scale stays as in 2.12. */
const LCAP = +(process.env.NZ_LCAP || 0.0001), LSD = +(process.env.NZ_LSD || 18), LZ = (p) => 50 + LSD * probit(Math.min(1 - LCAP, Math.max(LCAP, p)));
const BOUND = (x) => 50 + 50 * Math.tanh((x - 50) / 50);
const dormant = new Set([...(meta.config.bizDormant || []), ...(meta.config.hhDormant || [])]);
const profiles = Object.entries(meta.config.profiles).filter(([k, p]) => p.weights && k !== 'self_fit' && k !== 'swiss_lottery' && !dormant.has(k));
const rows = {}, CTRYS = {}, CTRY = {}, DEPTH = {}, XY = {};
const ABSCAT0 = { outdoor: 1, border: 1, finhub: 1, insurhub: 1, fundhub: 1, commodhub: 1, cryptohub: 1, wealthhub: 1, reach300: 1, portaccess: 1, chempark: 1, freight: 1, reach: 1, flatland: 1, climate: 1, services: 1, coast: 1, prime: 1 };   // r38: prime street rank is one global survey, comparable everywhere. profile -> [{id, name, cc, cont, pop, cats}]
for (const c of meta.countries) {
  const all = D.hydrate(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/c', c.cc + '.json'))));
  const xp = path.join(ROOT, 'data/x', c.cc + '.json'), xs = fs.existsSync(xp) ? JSON.parse(fs.readFileSync(xp)) : null;
  if (xs) all.forEach((r, i) => { const o = {}; for (const k in xs.cols) { const v = xs.cols[k][i]; if (v != null) o[k] = NM[k] ? xs.strs[v] : v; } r.x = o; D.fixShore(r); });
  // 2.14 (owner audit NZ214-09): mark whole-city entries the way the app does (src/js/00-core.js), so a city split into
  // districts is not ranked twice across countries
  const shw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/c', c.cc + '.json'))).world;
  if (shw && shw.whole) { const wh = new Set(shw.whole.map(String)); all.forEach((r) => { if (wh.has(String(r.oid))) r.whole = true; }); }
  const scope = all.filter((r) => !r.superseded && !r.whole);
  for (const [k, pr] of profiles) {
    const res = eng.rank(scope, k, { country: c.cc, subRanks: false });
    const list = rows[k] = rows[k] || [];
    if (process.env.NZ_BENCH) ((CTRY[k] = CTRY[k] || {})[c.cc] = res.scored.map((s) => s.r.name));
    // 2.15.27: scores alongside, so the benchmark ranks tied places at the middle of their tie (tie order is arbitrary)
    if (process.env.NZ_BENCH) ((CTRYS[k] = CTRYS[k] || {})[c.cc] = res.scored.map((s) => Math.round(s.overall * 100) / 100));
    const nS = res.scored.length;
    /* r34 (owner 9 Dec: "Switzerland is winning a lot of rankings in any category because it has better data"): two fairness
       corrections. (1) Granularity: a country cut into many small units (Switzerland 2,110 municipalities) reached far more
       extreme in-country scores than one with few large units, only because the best of a long list is rarer. Every country's
       in-country percentile is now capped at the same tail (top 1 in FAIR_N), so the best place of any country reaches the
       same ceiling. (2) Data depth: thin local data still pulls a place towards the middle, but never by more than DFLOOR,
       so a well-placed town in a country with regional figures is not buried under places that simply have more figures. */
    const FAIR_N = +(process.env.NZ_FAIRN || 400), LCAPC = Math.max(LCAP, 0.5 / FAIR_N);
    res.scored.forEach((s, i) => { s._pct = nS > 1 ? 100 * (1 - i / (nS - 1)) : 100; s._L = 50 + LSD * probit(Math.min(1 - LCAPC, Math.max(LCAPC, nS ? (nS - i - 0.5) / nS : 0.5))); s._c = Object.assign({}, eng.categoriesFor(s.r, k)); });
    /* 2.14 (world-4): a place's standing inside its country says only as much as the country's local data. Depth = the
       share of the profile's locally measured weight (categories that are not already compared absolutely across
       countries) that actually varies between this country's places. Where only size and access are known, the
       in-country order repeats what the absolute measures already compare, so it is shrunk towards the middle. */
    const wk = eng.weightsFor(null, k); let dN = 0, dD = 0;
    for (const ck in wk) { if (ABSCAT0[ck] || !wk[ck]) continue; dD += wk[ck]; const ps = res.scored.filter((s) => s._c[ck] != null && isFinite(s._c[ck])), vs = ps.map((s) => s._c[ck]);
      if (vs.length > 2) { const m = vs.reduce((a, b) => a + b, 0) / vs.length, tv = vs.reduce((a, b) => a + (b - m) * (b - m), 0) / vs.length;
        if (tv > 4) {   // varies at all; place-level variation counts fully, variation only between regions counts half
          const g = {}; for (const s of ps) { const rk = s.r.n3 || s.r.region || '_'; (g[rk] = g[rk] || []).push(s._c[ck]); }
          let wv = 0; for (const rk in g) { const a = g[rk], gm = a.reduce((x, y) => x + y, 0) / a.length; wv += a.reduce((x, y) => x + (y - gm) * (y - gm), 0); } wv /= vs.length;
          dN += wk[ck] * Math.min(1, vs.length / nS) * (0.5 + 0.5 * Math.min(1, wv / tv)); } } }
    // how local the country's figures are caps how far its internal order can carry: municipal statistics (detailed,
    // partial: 1; foundation: 0.85) against figures that are mostly regional (county, prefecture, province: 'basic', 0.6).
    // Chosen on both benchmarks (tests/rank_benchmark.py, tests/world_benchmark.py) against counting local measures (NZ_DEPTH=nf)
    const nfs = res.scored.map((s) => s.r.availableFactorCount).filter((v) => v != null).sort((a, b) => a - b), nfm = nfs.length ? nfs[nfs.length >> 1] : 7;
    const DM = process.env.NZ_DEPTH || 'label', RDYL = { detailed: 1, partial: 1, foundation: 0.85, basic: 0.6 }, rdl = (res.scored[0] && res.scored[0].r.dataReadiness) || 'basic';
    const depth = DM === 'none' ? 1 : (dD ? dN / dD : 0) * (DM === 'label' ? (RDYL[rdl] || 0.6) : Math.min(1, 0.35 + 0.65 * nfm / 22)); (DEPTH[c.cc] = DEPTH[c.cc] || {})[k] = Math.round(depth * 100) / 100;
    for (const s of res.scored) {
      const r = s.r, pop = r.population || r.popNow || 0;
      if (!pr.business && pop < GMIN_HOME) continue;
      if (CITYP[k] && pop < GMIN_CITY) continue;   // 2.14: city profiles compare cities across countries (50,000+ residents)
      const DFLOOR = +(process.env.NZ_DFLOOR || 0.8); s._L = 50 + (s._L - 50) * (DFLOOR + (1 - DFLOOR) * depth);   // r34: see the fairness note above
      const cats = s._c;
      list.push({ id: r.id, name: r.name, cc: c.cc, lat: r.lat, lon: r.lon, cont: contOf(c.cc), pop, cats, P: s._pct, L: s._L, thin: s.thin ? 1 : 0, ax: { reach300: r.x && r.x.reach300k, reach: r.x && r.x.reach100k, flatland: r.x && r.x.relief != null ? -r.x.relief : null } });
    }
  }
  process.stdout.write(c.cc + ' ');
}
function pctMap(list, get) {   // mean-rank percentile across the scope
  const xs = list.filter((p) => get(p) != null && isFinite(get(p))).sort((a, b) => get(a) - get(b)), n = xs.length, out = new Map();
  for (let i = 0; i < n;) { let j = i; while (j + 1 < n && get(xs[j + 1]) === get(xs[i])) j++; const q = n > 1 ? ((i + j) / 2) / (n - 1) * 100 : 50; for (let k = i; k <= j; k++) out.set(xs[k].id, q); i = j + 1; }
  return out;
}
const SC = { world: () => true, europe: (p) => p.cont === 'europe', americas: (p) => p.cont === 'americas', asia_pacific: (p) => p.cont === 'asia_pacific', mideast_africa: (p) => p.cont === 'mideast_africa' };
// r27 (owner 5 Dec: "bundles of countries like Benelux"): country groups as their own scopes, written as separate files only
const GROUPS = { benelux: ['BE', 'NL', 'LU'], dach: ['DE', 'AT', 'CH', 'LI'], nordics: ['DK', 'FI', 'IS', 'NO', 'SE'], baltics: ['EE', 'LV', 'LT'], iberia: ['ES', 'PT'], british_isles: ['UK', 'IE'], visegrad: ['CZ', 'HU', 'PL', 'SK'], balkans: ['AL', 'BA', 'BG', 'HR', 'ME', 'MK', 'RO', 'RS', 'SI'], north_america: ['US', 'CA'], latin_america: ['AR', 'BR', 'CL', 'CO', 'CR', 'DO', 'EC', 'MX', 'PA', 'PE', 'UY'], east_asia: ['CN', 'HK', 'JP', 'KR', 'TW'], southeast_asia: ['ID', 'MY', 'PH', 'SG', 'TH', 'VN'], gulf: ['AE', 'BH', 'KW', 'OM', 'QA', 'SA'], caucasus_central_asia: ['AM', 'GE', 'KZ', 'UZ'], south_asia: ['BD', 'IN', 'PK'], africa: ['CI', 'EG', 'ET', 'GH', 'KE', 'MA', 'NG', 'ZA'] };
for (const [g, L] of Object.entries(GROUPS)) SC[g] = (p) => L.includes(p.cc);
const MODEL = 'world-4 (evidence-weighted place level, one entry per metro area, 2.14)';
const res = { model: MODEL, bizClimate: { keys: BC_KEYS, mix: BC_MIX, default: BC_DEFAULT, share: BC_SHARE }, version: 4, depth: DEPTH, method: 'Two levels per category: the country\'s standing on comparable national figures (alpha) and the place\'s own score inside its country (1 - alpha); absolute measures (residents within 100 km, terrain) re-scored across the scope. Only places that meet the profile\'s requirements in their own country; at least 60% of the profile weight scored.',
  alpha: ALPHA, national: Object.fromEntries(Object.entries(NAT.countries).map(([cc, v]) => [cc, v.cats])), scopes: {} };
const full = {};
for (const [sk, inScope] of Object.entries(SC)) {
  res.scopes[sk] = { profiles: {} };
  for (const [k, pr] of profiles) {
    const list = (rows[k] || []).filter(inScope), w = eng.weightsFor(null, k), tot = Object.values(w).reduce((a, b) => a + b, 0);
    const absP = {}; for (const ck in ABS) if (w[ck]) absP[ck] = pctMap(list, (p) => p.ax[ck]);
    const out = [];
    // national level for this profile (profile weights over the categories with a national figure) and its share alpha
    const ABSCAT = { outdoor: 1, border: 1, finhub: 1, insurhub: 1, fundhub: 1, commodhub: 1, cryptohub: 1, wealthhub: 1, reach300: 1, portaccess: 1, chempark: 1, freight: 1, reach: 1, flatland: 1, climate: 1, services: 1, coast: 1, prime: 1 };   // absolute and comparable everywhere (r38: prime, the Cushman & Wakefield street rank)
    /* r35 (owner: "Switzerland wins everything ... work on knock-out criteria for exclusions and discounts"): a profile that
       puts a fifth or more of its weight on cost (low-income, budget, first home, single parent, rural value) is a cost-first
       profile. For it, (1) the cost of living is judged mainly between countries (national share 0.8 instead of 0.5: prices are
       set by the country far more than by the town), and (2) places in the costliest countries (national affordability under
       30 of 100: Switzerland, Iceland, Denmark, Luxembourg, the United States and similar) are knocked out of the world and
       continental top lists; they stay ranked inside their own country. */
    const AFF = (w.affordability || 0) / tot, COSTFIRST = AFF >= 0.2, AL = (ck) => ck === 'affordability' ? Math.min(0.85, 0.5 + 1.5 * AFF) : ck === 'demographics' && RETAIL_GROWTH.has(k) ? 0.5 : ALPHA[ck], KO = new Set();
    let aW = 0, bW = 0; for (const ck in w) { if (ABSCAT[ck]) bW += w[ck]; else if (AL(ck)) aW += w[ck] * AL(ck); }
    const SANC = (meta.config && meta.config.sanctioned) || { RU: 1 };   // 2.15.22: never a world or continental leader while sanctions apply
    /* r35 (owner: "nothing can score without at least some evidence it deserves its score"): evidence gate.
       (1) Evidence share E: the part of the profile's weight that is actually measured for the place (a category known only
       as a national figure counts half). The cross-country score is pulled towards the middle in proportion to what is
       missing: score = 50 + (score - 50) x (0.5 + 0.5 x E). A place measured on everything keeps its score; a place measured
       on half of it keeps three quarters of its distance from the middle.
       (2) Key criteria: a category carrying a fifth or more of the profile's weight is a key criterion. Where the place's
       country measures it for at least a quarter of its places, a place without the figure stays ranked but does not enter
       the worldwide or continental top lists; where the country does not measure it at all, the place competes on the
       evidence its country can give and carries the discount of (1). */
    const HAS = (p, ck) => { if (ck === 'cluster' && SECTOR_SPECIFIC.has(k) && p.cats.clusterProxy) return false; const G = ABSCAT[ck] ? (absP[ck] ? absP[ck].get(p.id) : p.cats[ck]) : p.cats[ck]; return G != null && isFinite(G); };
    // key criteria are judged per country: a country that publishes a key figure for most of its places must have it for a
    // place to lead; a country that does not publish it at all is compared on the evidence it has (and the score discount above)
    const KEY = Object.keys(w).filter((ck) => w[ck] / tot >= 0.2), KCOV = {};
    for (const p of list) { const o = KCOV[p.cc] = KCOV[p.cc] || { n: 0 }; o.n++; for (const ck of KEY) if (HAS(p, ck)) o[ck] = (o[ck] || 0) + 1; }
    const KEYIN = (p, ck) => { const o = KCOV[p.cc]; return o && (o[ck] || 0) / o.n >= +(process.env.NZ_KEYCOV || 0.25); };
    for (const p of list) {
      if (SANC[p.cc]) continue;
      const NC0 = (NAT.countries[p.cc] || {}).cats || {}, NC = Object.assign({}, NC0);
      if (pr.business) NC.focus = TALENT[k] ? NC0.focus_talent : NC0.focus_cost; else delete NC.focus;
      if (SECTOR_OF[k] && SECTOR[SECTOR_OF[k]][p.cc] != null) NC.cluster = SECTOR[SECTOR_OF[k]][p.cc];   // r37: national sector evidence
      if (k === 'biz_auto' && AUTO_NONE.has(p.cc)) KO.add(p.id);
      if (RETAIL_GROWTH.has(k) && NC0.momentum != null) NC.demographics = NC0.momentum;   // r38: between countries, growth is the country's growth momentum   // r37: no car assembly at volume in this country
      let nN = 0, nD = 0, aEff = 0, gN = 0, gD = 0;
      for (const ck in w) {
        if (ABSCAT[ck]) { let G = absP[ck] ? absP[ck].get(p.id) : p.cats[ck]; if (G != null && isFinite(G)) { gN += w[ck] * G; gD += w[ck]; } continue; }
        if (AL(ck) && (NC[ck] != null || MED[ck] != null)) { nN += w[ck] * (NC[ck] != null ? NC[ck] : MED[ck]); nD += w[ck]; aEff += w[ck] * AL(ck); }
      }
      const alpha = aEff / tot, beta = gD / tot, N = nD ? nN / nD : null, A = gD ? gN / gD : null;
      if (p.P == null) continue;
      /* r35 (owner: "all these things are totally weird"): a place's standing inside its own country is a percentile, and
         percentiles of different countries are not the same currency. Across countries it now counts at RELW of its former
         weight; the comparable parts (national figures, absolute place measures) carry the rest. */
      const RELW = +(process.env.NZ_RELW || 1), aN = N != null ? alpha : 0, bA = A != null ? beta : 0, gL = (1 - aN - bA) * RELW, sumW = aN + bA + gL || 1;
      let score = ((N != null ? aN * N : 0) + (A != null ? bA * A : 0) + gL * p.L) / sumW;
      { let ev = 0; for (const ck in w) { if (!w[ck]) continue; if (HAS(p, ck)) ev += w[ck]; else if (AL(ck) && NC[ck] != null) ev += +(process.env.NZ_NATEV || 0.5) * w[ck]; } const E = Math.min(1, ev / tot); score = 50 + (score - 50) * (0.5 + 0.5 * E); p._E = E; }
      if (process.env.NZ_DBG && sk === 'world' && process.env.NZ_DBG.split(',').includes(k + '|' + p.cc)) { (globalThis.__D = globalThis.__D || []).push([k, p.id, p.name, +score.toFixed(1), N && +N.toFixed(1), A && +A.toFixed(1), +p.L.toFixed(1), +aN.toFixed(2), +bA.toFixed(2), +p._E.toFixed(2), Math.round(p.P)]); }
      if (KEY.some((ck) => KEYIN(p, ck) && !HAS(p, ck)) || p._E < +(process.env.NZ_EMIN || 0.75)) KO.add(p.id);   // (3) a top-list place must be measured on at least three quarters of what the profile weighs
      const BC = pr.business ? bizClimate(p.cc, k) : null; if (BC != null) score = (1 - BC_SHARE) * score + BC_SHARE * BC;
      // 2.15 (audit 2): shown shares include the business-climate part, so national + local-absolute + local-relative add up to 100
      const sB = BC != null ? BC_SHARE : 0, shN = ((N != null ? alpha : 0) * (1 - sB) + sB) * 100, shA = ((A != null ? beta : 0) * (1 - sB)) * 100;
      if (COSTFIRST && NC0.affordability != null && NC0.affordability < 30) KO.add(p.id);
      out.push([p.id, p.name, Math.round(BOUND(score) * 10) / 10, score, Math.round(p.P), Math.round(shN * 10) / 10, Math.round(shA * 10) / 10, p.thin || 0]); XY[p.id] = [p.lat, p.lon];
    }
    out.sort((a, b) => a[7] - b[7] || b[3] - a[3] || b[4] - a[4]); out.forEach((o) => o.splice(3, 1));   // exact score only for the order, then dropped   // row: id, name, score, in-country percentile, national share %, absolute-measure share %, thin evidence (2.13.2: same rule everywhere, thin places after the others)
    // 2.14 (world-4): one entry per metro area (25 km). A world list of ten New Jersey suburbs says less than ten cities;
    // the best place of each area stands for it and carries how many ranked places of its area it folds in (column 7),
    // then its latitude and longitude for the world map (columns 8, 9)
    const top = [], cell = {}, perCC = {}, CC_CAP = 20, near = (a, b) => { const p1 = a[0] * Math.PI / 180, p2 = b[0] * Math.PI / 180, dl = (b[1] - a[1]) * Math.PI / 180; return 6371 * Math.acos(Math.min(1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl))) < 25; };
    for (const o of out) {
      if (KO.has(o[0])) continue;   // r35 cost knock-out, see above
      const q = XY[o[0]]; if (!q || q[0] == null) { if (top.length < (GROUPS[sk] ? 50 : 100)) top.push(o.concat(0, null, null)); continue; }
      const gx = Math.floor(q[0] / 0.5), gy = Math.floor(q[1] / 0.5); let host = null;
      for (let dx = -1; dx <= 1 && !host; dx++) for (let dy = -1; dy <= 1 && !host; dy++) for (const t of cell[gx + dx + ',' + (gy + dy)] || []) if (near(q, t.q)) { host = t; break; }
      if (host) { host.o[7]++; continue; }
      if (top.length >= (GROUPS[sk] ? 50 : 100)) continue;
      const occ = o[0].split(':')[0]; if ((perCC[occ] = (perCC[occ] || 0) + 1) > (GROUPS[sk] ? 50 : CC_CAP)) continue;   // a world list shows at most 20 places per country; the country ranking shows the rest
      const e = o.concat(0, Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000); top.push(e); (cell[gx + ',' + gy] = cell[gx + ',' + gy] || []).push({ q, o: e });
    }
    /* r36 (owner: "there is no north american place in the places to live top 20. all these things are totally weird"): the top
       of every country reaches the same ceiling, so without a limit a worldwide top 20 is a ranking of a few countries' best
       towns. The first 20 places of a worldwide or continental list now hold at most NZ_DIV (3) places per country; the
       other places keep their order from place 21 on, and every country's own ranking is unchanged. Country groups keep
       their plain order (they are a comparison of a few countries). */
    { const DIV = +(process.env.NZ_DIV || 3); if (!GROUPS[sk] && DIV > 0) { const head = [], rest = [], c = {}; for (const e of top) { const cc = e[0].split(':')[0]; if (head.length < 20 && (c[cc] || 0) < DIV) { c[cc] = (c[cc] || 0) + 1; head.push(e); } else rest.push(e); } top.splice(0, top.length, ...head, ...rest); } }
    // 2.15.19: the best place of every country for the world map, so the map shows the whole world, not only the
    // countries that fill the top 100 (row: id, name, score, latitude, longitude)
    const best = [], seenCC = new Set();
    for (const o of out) { const c0 = o[0].split(':')[0], q = XY[o[0]]; if (KO.has(o[0])) continue; if (seenCC.has(c0) || !q || q[0] == null) continue; seenCC.add(c0); best.push([o[0], o[1], o[2], Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000]); }
    res.scopes[sk].profiles[k] = { ranked: out.length, metros: top.length, top, best, knockout: COSTFIRST ? [...new Set([...KO].filter((id) => { const c = id.split(':')[0]; return ((NAT.countries[c] || {}).cats || {}).affordability < 30; }).map((id) => id.split(':')[0]))].sort() : undefined, key: KEY.length ? KEY : undefined, unproven: KO.size };
    res.scopes[sk].places = Math.max(res.scopes[sk].places || 0, out.length);
    res.scopes[sk].countries = [...new Set(list.map((p) => p.cc))].length;
    if (process.env.NZ_BENCH) (full[sk] = full[sk] || {})[k] = out.map((o) => [o[0], o[1], o[2]]);
  }
}
fs.mkdirSync(path.join(ROOT, 'data/rank'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'data/rank/global.json'), JSON.stringify({ ...res, scopes: Object.fromEntries(Object.entries(res.scopes).filter(([k]) => !GROUPS[k])) }));   // r27: groups only in their own files
// one file per scope for the app, so opening Europe does not load the world list as well
for (const sk of Object.keys(res.scopes)) fs.writeFileSync(path.join(ROOT, 'data/rank', sk + '.json'), JSON.stringify({ version: res.version, model: MODEL, method: res.method, scope: sk, profiles: res.scopes[sk].profiles }));
if (globalThis.__D) { const D = globalThis.__D.sort((a, b) => b[3] - a[3]); const by = {}; for (const d of D) { const c = d[0] + ' ' + d[1].split(':')[0]; (by[c] = by[c] || []).length < 3 && by[c].push(d); } console.log(JSON.stringify(by, null, 0)); }
if (process.env.NZ_BENCH) { fs.mkdirSync(path.join(ROOT, 'build/.cache'), { recursive: true }); full.country = CTRY; full.country_scores = CTRYS; fs.writeFileSync(path.join(ROOT, 'build/.cache/global_full.json'), JSON.stringify(full)); }
console.log('\nglobal rank v2', Object.entries(res.scopes).map(([k, v]) => k + ': young_family ' + (v.profiles.young_family || {}).ranked + ', logistics ' + (v.profiles.biz_logistics || {}).ranked).join('; '), (fs.statSync(path.join(ROOT, 'data/rank/global.json')).size / 1024).toFixed(0) + ' KB');
