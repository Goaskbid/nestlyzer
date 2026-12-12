/* r34 (owner 10 Dec, two LinkedIn charts: "this debt data could be helpful globally, namely for many profiles. add and then
   display often and prominently this chart capability"). Region maps in the style of a statistics office chart: every
   district (NUTS 3) of Europe or of one country coloured in eight classes, with a legend, the highest and the lowest district
   named, a plain headline and the source. Built as one static SVG per map (no script), from the same place records as
   every ranking: a district takes the population-weighted value of its places, so a regional figure shows as the region.
   Household over-indebtedness by district (the German SchuldnerAtlas) is licensed data and not in the open sources; the
   maps use the closest open measures (risk of poverty or social exclusion, disposable income, unemployment ...). */
import fs from 'node:fs';
import path from 'node:path';

const RED = ['#7a1020', '#b0222f', '#d9534f', '#f0a39b'], BLUE = ['#bcd3ea', '#7fa8d6', '#3f74b8', '#163f7a'];
export const MAPS = [
  { id: 'poverty', f: 'n_poverty_region', t: 'Where people are most at risk of poverty, and where least', u: '% of residents', why: 'People at risk of poverty or social exclusion: low income, severe material hardship or a household where almost nobody works. The closest open measure to money trouble at home, and it weighs on budget, single-parent and family profiles.' },
  { id: 'income', f: 'n_income_pps_region', t: 'Where households have the most to spend', u: 'PPS per person', why: 'Disposable household income per person after taxes and transfers, adjusted for price levels (PPS), so a euro in Bucharest and one in Munich buy the same.' },
  { id: 'unemployment', f: 'n_unemployment_region', t: 'Where jobs are hardest to find', u: '% of the labour force', why: 'The share of people who want work and cannot find it. It matters for every household that needs a salary and for firms looking for staff.' },
  { id: 'output', f: 'n_gdp_pps_region', t: 'Where the economy produces the most per person', u: 'PPS per person', why: 'Economic output per resident at comparable prices. Commuter hubs look richer than they are, because people work there and live elsewhere.' },
  { id: 'ageing', f: 'n_old_age_dep_region', t: 'Where the population is oldest', u: 'people 65+ per 100 of working age', why: 'How many older people there are for every hundred of working age: a hint at future taxes, care needs and the pace of local life.' },
  { id: 'migration', f: 'n_net_migration_region', t: 'Where people are moving to, and where they leave', u: 'per 1,000 residents a year', why: 'Net migration into the district. People vote with their feet; the colours show where.' },
  { id: 'life', f: 'n_life_expectancy_region', t: 'Where people live longest', u: 'years at birth', why: 'Life expectancy sums up health care, income, habits and environment in one number.' },
  { id: 'degree', f: 'n_tertiary_region', t: 'Where the most adults hold a degree', u: '% of adults 25 to 64', why: 'The share of adults with a university degree: a measure of the local talent pool for knowledge firms.' }
];

export function regionMapper({ ROOT, topojson, meta, loadRecs, esc }) {
  const topo = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/geo/nuts3.topo.json'), 'utf8'));
  const geoms = topo.objects.nutsrg.geometries.filter((g) => g.properties && g.properties.id && g.properties.id.length === 5);
  const F = Object.fromEntries(meta.factors.map((f) => [f.id, f]));
  const VAL = {}, DEPTH = {};   // factor -> { NUTS3: [weighted sum, weight] }; country -> measures by level
  const NAME = Object.fromEntries(geoms.map((g) => [g.properties.id, g.properties.na]));
  const need = new Set(MAPS.map((m) => m.f));
  /* r34 observed-reality evidence (owner: "find much more evidence, for all categories, B2B and retail"): for the places on
     the worldwide top lists and a fixed sample of all places, keep a few observed facts that are not inputs of most scores */
  let G0 = null; try { G0 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/rank/global.json'), 'utf8')); } catch (e) {}
  const TOPIDS = new Set(), OBS = {}, OBSF = ['n_net_migration_region', 'n_life_expectancy_region', 'n_tourism_nights_region', 'n_tertiary_region', 'n_universities_25km', 'n_doctors_region'];
  if (G0) for (const v of Object.values(G0.scopes.world.profiles)) for (const t of v.top.slice(0, 100)) TOPIDS.add(t[0]);
  let NODES = { datacentre: [], ixp: [] }; try { const IN = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/internet_nodes.json'), 'utf8')); NODES = { datacentre: IN.dc || IN.datacentre || [], ixp: IN.ixp || [] }; } catch (e) {}
  const km = (a, b, c, d) => { const R = Math.PI / 180, x = (d - b) * R * Math.cos((a + c) / 2 * R), y = (c - a) * R; return 6371 * Math.hypot(x, y); };
  const near = (L, lat, lon, r) => L.reduce((n, o) => n + (Math.abs(o.lat - lat) < r / 100 && km(lat, lon, o.lat, o.lon) <= r ? 1 : 0), 0);
  let SAMPLE = 0;
  for (const c of meta.countries) { let recs; try { recs = loadRecs(c.cc); } catch (e) { continue; }
    /* r34 data depth (owner brief N1): for every country, how many of a typical place's measures are its own (municipal),
       district (NUTS 3 or county), regional (NUTS 2, state, province), national, or modelled estimates */
    { const lv = { local: [], district: [], region: [], national: [], est: [] }, S = recs.length > 600 ? recs.filter((_, i) => i % Math.ceil(recs.length / 600) === 0) : recs;
      for (const r of S) { const L = r.factorLevel || {}, E = r.factorEst || {}, o = { local: 0, district: 0, region: 0, national: 0, est: 0 };
        for (const k in (r.factorRaw || {})) { if (r.factorRaw[k] == null) continue; if (E[k]) o.est++; else if (L[k] === 9) o.national++; else if (L[k] === 2) o.region++; else if (L[k] === 3) o.district++; else o.local++; }
        for (const k in o) lv[k].push(o[k]); }
      const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
      DEPTH[c.cc] = Object.fromEntries(Object.entries(lv).map(([k, a]) => [k, med(a)])); }
    for (const r of recs) { const pop0 = r.popNow || r.population || 0; if (r.factorRaw && isFinite(r.lat) && (TOPIDS.has(r.id) || (pop0 >= 10000 && (SAMPLE++ % 7 === 0)))) {
        const o = OBS[r.id] = { cc: c.cc, top: TOPIDS.has(r.id) ? 1 : 0, dc: near(NODES.datacentre, r.lat, r.lon, 50), ixp: near(NODES.ixp, r.lat, r.lon, 60) ? 1 : 0 }; for (const f of OBSF) { const v = r.factorRaw[f]; if (v != null && isFinite(v)) o[f] = v; } }
      if (!r.n3 || !r.factorRaw) continue; const w = Math.max(1, r.popNow || r.population || 1);
      for (const f of need) { const v = r.factorRaw[f]; if (v == null || !isFinite(v)) continue; const o = (VAL[f] = VAL[f] || {}); const a = (o[r.n3] = o[r.n3] || [0, 0]); a[0] += v * w; a[1] += w; } } }
  const valOf = (f, id) => { const a = VAL[f] && VAL[f][id]; return a ? a[0] / a[1] : null; };
  const fmt = (v) => Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-GB') : Math.abs(v) >= 100 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString();
  /* one map: scope 'EU' (all of Europe in the data) or a country code such as 'DE' (NUTS uses EL for Greece, UK for the UK) */
  function map(m, scope, opt = {}) {
    const f = F[m.f]; if (!f) return '';
    const inScope = (id) => scope === 'EU' ? true : id.slice(0, 2) === scope;
    const gs = geoms.filter((g) => inScope(g.properties.id));
    const vals = gs.map((g) => valOf(m.f, g.properties.id)).filter((v) => v != null).sort((a, b) => a - b);
    if (vals.length < (scope === 'EU' ? 200 : 8)) return '';
    const q = (p) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))], br = []; for (const b of [1, 2, 3, 4, 5, 6, 7].map((k) => q(k / 8))) if (!br.length || fmt(b) !== fmt(br[br.length - 1])) br.push(b);   // no empty classes such as "5.7 to 5.7" when a country has few distinct regional figures
    const NC = br.length + 1, worseHigh = f.direction === 'lower', pal8 = worseHigh ? BLUE.slice().reverse().concat(RED.slice().reverse()) : RED.concat(BLUE), pal = Array.from({ length: NC }, (_, i) => pal8[NC === 1 ? 0 : Math.round(i * 7 / (NC - 1))]);   // index 0 = lowest class
    const cls = (v) => { let i = 0; while (i < NC - 1 && v > br[i]) i++; return i; };
    // projection: equal-ish area for Europe (cosine of 52 degrees), outlying territories left out
    const keep = (g) => { const bb = topojson.feature(topo, g); const c = bb.geometry; if (!c) return false; let x = 0, y = 0, n = 0; (c.type === 'Polygon' ? [c.coordinates] : c.coordinates).forEach((p) => p[0].forEach(([a, b]) => { x += a; y += b; n++; })); return n && x / n > -25 && x / n < 45 && y / n > 34 && y / n < 72; };
    const G = gs.filter(keep); if (!G.length) return '';
    const k = Math.cos(52 * Math.PI / 180); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const g of G) { const c = topojson.feature(topo, g).geometry; (c.type === 'Polygon' ? [c.coordinates] : c.coordinates).forEach((p) => { let sx = 0, sy = 0; p[0].forEach(([a, b]) => { sx += a; sy += b; }); sx /= p[0].length; sy /= p[0].length; if (sx < -25 || sx > 45 || sy < 34 || sy > 72) return; p[0].forEach(([a, b]) => { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }); }); }   // frame from the mainland parts only: an island group far out (Canaries, Azores) must not shrink the map
    const W = opt.w || 640, S = Math.min((W - 20) / ((x1 - x0) * k), (W * 0.8 - 20) / (y1 - y0)), OX = Math.round((W - 20 - (x1 - x0) * k * S) / 2), H = Math.round((y1 - y0) * S) + 20, RQ = scope === 'EU' ? 1 : 10, P = ([a, b]) => [Math.round(((a - x0) * k * S + 10 + OX) * RQ) / RQ, Math.round(((y1 - b) * S + 10) * RQ) / RQ];   // whole pixels for the Europe-wide maps (a third of the size, no visible loss at 760 px)
    const MIN = scope === 'EU' ? 1.5 : 0;   // drop points closer than 1.5 px to the last one kept (Europe-wide maps only)
    const line = (pts, close) => { const o = []; let lx = null, ly = null; pts.forEach((c, i) => { const [x, y] = P(c); if (lx !== null && (x === lx && y === ly || (MIN && i < pts.length - 1 && Math.abs(x - lx) + Math.abs(y - ly) < MIN))) return; o.push([x, y]); lx = x; ly = y; }); if (o.length < (close ? 3 : 2)) return ''; let d = 'M' + o[0][0] + ' ' + o[0][1]; for (let i = 1; i < o.length; i++) { const dx = Math.round((o[i][0] - o[i - 1][0]) * RQ) / RQ, dy = Math.round((o[i][1] - o[i - 1][1]) * RQ) / RQ; d += 'l' + dx + (dy < 0 ? '' : ' ') + dy; } return d + (close ? 'z' : ''); };   // relative steps: about half the bytes
    const ring = (r) => line(r, true);
    const gp = (g) => !g ? '' : (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly) => poly.map(ring).join('')).join('');
    const byC = {}, none = []; for (const g of G) { const v = valOf(m.f, g.properties.id); if (v == null) none.push(g); else (byC[cls(v)] = byC[cls(v)] || []).push(g); }
    const fills = Object.entries(byC).map(([c, a]) => `<path fill="${pal[c]}" d="${gp(topojson.merge(topo, a))}"/>`).join('') + (none.length ? `<path fill="#e3e6e2" d="${gp(topojson.merge(topo, none))}"/>` : '');
    const ml = (mm) => mm.coordinates.map((ln) => line(ln, false)).join('');
    const pid = (g) => (g && g.properties && g.properties.id) || '', ids = new Set(G.map(pid)), inner = topojson.mesh(topo, topo.objects.nutsrg, (a, b) => a !== b && ids.has(pid(a)) && ids.has(pid(b)));
    const nat = topojson.mesh(topo, topo.objects.nutsrg, (a, b) => a !== b && ids.has(pid(a)) && ids.has(pid(b)) && pid(a).slice(0, 2) !== pid(b).slice(0, 2));
    const ranked = G.map((g) => [g.properties.id, valOf(m.f, g.properties.id)]).filter((x) => x[1] != null).sort((a, b) => b[1] - a[1]);
    const hi = ranked[0], lo = ranked[ranked.length - 1], cname = (id) => { const cc = id.slice(0, 2) === 'EL' ? 'GR' : id.slice(0, 2); const c = meta.countries.find((x) => x.cc === id.slice(0, 2)); return c ? c.name : cc; };
    const lab = (r) => esc(NAME[r[0]] || r[0]) + (scope === 'EU' ? ' (' + esc(cname(r[0])) + ')' : '') + ': ' + fmt(r[1]);
    const legend = pal.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? '&lt; ' + fmt(br[0]) : i === NC - 1 ? '≥ ' + fmt(br[NC - 2]) : fmt(br[i - 1]) + ' to ' + fmt(br[i])}</span>`).reverse().join('');
    const src = esc(f.source_name || 'Eurostat') + (f.source_period ? ', ' + esc(String(f.source_period)) : '');
    return `<figure class="rmap"><figcaption><b class="rmap-t">${esc(opt.title || m.t)}</b><span class="rmap-u">${esc(f.name)}${f.name.toLowerCase().includes(m.u.toLowerCase().slice(0, 9)) ? '' : ', ' + esc(m.u)}, by district${scope === 'EU' ? ', Europe' : ''}</span></figcaption>
<div class="rmap-b"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.t)}: map of ${ranked.length} districts">${fills}<path fill="none" stroke="#fff" stroke-width="${scope === 'EU' ? 0.25 : 0.5}" d="${ml(inner)}"/><path fill="none" stroke="#fff" stroke-width="${scope === 'EU' ? 1.1 : 1.6}" d="${ml(nat)}"/></svg>
<div class="rmap-l">${legend}<span class="rmap-x"><i style="background:#e3e6e2"></i>no figure</span></div></div>
<p class="rmap-n"><b>Highest:</b> ${lab(worseHigh ? hi : hi)} · <b>Lowest:</b> ${lab(lo)}</p>
<p class="rmap-w">${esc(m.why)}</p><p class="rmap-s">Source: ${src}. Districts (NUTS 3) take the population-weighted value of their places; regional figures show across the whole region. Map: © EuroGeographics for the boundaries.</p></figure>`;
  }
  return { map, has: (f) => !!VAL[f], depth: () => DEPTH, obs: () => ({ OBS, G0 }) };
}


/* r34 world map by country (owner: debt "helpful globally"): government debt and other national figures for the countries
   Nestlyzer covers, in the same eight-class style; countries outside the data stay grey. */
export function worldMap({ ROOT, topojson, meta, esc }, { values, title, unit, why, source, worseHigh = true, w = 760 }) {
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/natural-earth_countries-50m.topo.json'), 'utf8')), obj = Object.values(t.objects)[0];
  const ALIAS = { 'North Macedonia': 'Macedonia', 'Türkiye': 'Turkey', 'United States': 'United States of America' }, byName = {};
  for (const c of meta.countries) if (values[c.cc] != null) byName[ALIAS[c.name] || c.name] = [c.cc, c.name, values[c.cc]];
  const vals = Object.values(byName).map((x) => x[2]).sort((a, b) => a - b); if (vals.length < 20) return '';
  const br = [1, 2, 3, 4, 5, 6, 7].map((k) => vals[Math.min(vals.length - 1, Math.floor(k / 8 * vals.length))]), cls = (v) => { let i = 0; while (i < 7 && v > br[i]) i++; return i; };
  const pal = worseHigh ? BLUE.slice().reverse().concat(RED.slice().reverse()) : RED.concat(BLUE);
  const H = Math.round(w * 0.5), P = ([lon, lat]) => [Math.round((lon + 180) / 360 * w), Math.round((84 - lat) / 142 * H)];   // whole pixels
  const ring = (r0) => { let r = r0; for (let i = 1; i < r0.length; i++) if (Math.abs(r0[i][0] - r0[i - 1][0]) > 180) { r = r0.map(([a, b]) => [a < 0 ? a + 360 : a, b]); break; }   // a ring across the date line (Russia's far east, Fiji) is unwrapped, not drawn as a stripe across the world
    const o = []; r = r.filter((c) => c[1] >= -58); r.forEach((c, i) => { const q = P(c), l = o[o.length - 1]; if (l && (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) < (i === r.length - 1 ? 1 : 2))) return; o.push(q); });   // points under 2 px apart are dropped
    if (o.length < 3) return ''; let d = 'M' + o[0][0] + ' ' + o[0][1]; for (let i = 1; i < o.length; i++) { const dx = o[i][0] - o[i - 1][0], dy = o[i][1] - o[i - 1][1]; d += 'l' + dx + (dy < 0 ? '' : ' ') + dy; } return d + 'z'; };
  const gp = (g) => !g ? '' : (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly) => poly.map(ring).join('')).join('');
  const byC = {}, none = []; for (const g of obj.geometries) { const x = byName[g.properties && g.properties.name]; if (x) (byC[cls(x[2])] = byC[cls(x[2])] || []).push(g); else none.push(g); }
  const fills = `<path fill="#e3e6e2" d="${gp(topojson.merge(t, none))}"/>` + Object.entries(byC).map(([c, a]) => `<path fill="${pal[c]}" stroke="#fff" stroke-width=".4" d="${gp(topojson.merge(t, a))}"/>`).join('');
  const R = Object.values(byName).sort((a, b) => b[2] - a[2]), f = (v) => (Math.round(v * 10) / 10).toString();
  const legend = pal.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? '&lt; ' + f(br[0]) : i === 7 ? '≥ ' + f(br[6]) : f(br[i - 1]) + ' to ' + f(br[i])}</span>`).reverse().join('');
  return `<figure class="rmap"><figcaption><b class="rmap-t">${esc(title)}</b><span class="rmap-u">${esc(unit)}, ${R.length} countries</span></figcaption>
<div class="rmap-b"><svg viewBox="0 0 ${w} ${H}" role="img" aria-label="${esc(title)}: world map">${fills}</svg><div class="rmap-l">${legend}<span class="rmap-x"><i style="background:#e3e6e2"></i>not covered</span></div></div>
<p class="rmap-n"><b>Highest:</b> ${esc(R[0][1])}: ${f(R[0][2])} · ${esc(R[1][1])}: ${f(R[1][2])} · <b>Lowest:</b> ${esc(R[R.length - 1][1])}: ${f(R[R.length - 1][2])}</p><p class="rmap-w">${esc(why)}</p><p class="rmap-s">Source: ${esc(source)}. Boundaries: Natural Earth.</p></figure>`;
}
