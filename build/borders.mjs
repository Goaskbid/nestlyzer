/* r35 "Regions across borders" (owner, 12 Dec 2026, with the IWP chart of GDP per head in purchasing power, Swiss cantons and
   German Länder on one scale: "seek to find ways to harmonise across country and data borders like this").
   Each country is cut at the level people know (German and Austrian Länder, Swiss cantons, Italian and Spanish regions,
   French régions, Polish voivodeships ...), every unit takes the population-weighted value of its places, and all units of a
   group sit on one scale with their national averages in grey. Only measures with one definition across countries are used:
   Eurostat regional accounts and labour statistics (purchasing power standards, so a euro in Bucharest and one in Munich buy
   the same) and the EU Census 2021. */
import fs from 'node:fs';
import path from 'node:path';

const LEVEL = { DE: 1, AT: 2, CH: 3, BE: 2, NL: 2, LU: 0, FR: 1, IT: 2, ES: 2, PT: 2, PL: 2, CZ: 3, SK: 3, HU: 2, SI: 2, HR: 2, DK: 2, SE: 3, NO: 3, FI: 2, IE: 2, EL: 2, RO: 2, BG: 2, AL: 0, MK: 0, RS: 0, CY: 0, MT: 0, EE: 0, LV: 0, LT: 2, LI: 0 };
const GROUPS = [
  ['dach', 'Germany, Austria and Switzerland', ['DE', 'AT', 'CH']],
  ['alps', 'The Alps: Switzerland, Austria, Bavaria, northern Italy, Slovenia', ['CH', 'AT', 'IT', 'SI', 'DE'], { DE: ['DE2'], IT: ['ITC', 'ITH'] }],
  ['benelux', 'Benelux and the Rhineland', ['BE', 'NL', 'LU', 'DE', 'FR'], { DE: ['DEA', 'DEB', 'DE7', 'DEC'], FR: ['FRF', 'FRE'] }],
  ['france', 'France and its neighbours', ['FR', 'BE', 'LU', 'CH', 'IT', 'ES'], { IT: ['ITC'], ES: ['ES5', 'ES2'], CH: ['CH01', 'CH02', 'CH03'] }],
  ['south', 'Italy, Spain and Portugal', ['IT', 'ES', 'PT']],
  ['nordic', 'The Nordic countries', ['DK', 'SE', 'NO', 'FI']],
  ['central', 'Central Europe: Poland, Czechia, Slovakia, Hungary', ['PL', 'CZ', 'SK', 'HU']],
  ['southeast', 'Southeast Europe: Romania, Bulgaria, Greece, Croatia, Slovenia', ['RO', 'BG', 'EL', 'HR', 'SI']]
];
export const BMEAS = [
  ['gdp', 'Economic output per person', 'PPS per person', (r) => r.factorRaw.n_gdp_pps_region, 'Eurostat regional accounts', 1],
  ['income', 'Household income per person', 'PPS per person', (r) => r.factorRaw.n_income_pps_region, 'Eurostat regional household accounts', 1],
  ['unemp', 'Unemployment', '% of the labour force', (r) => r.factorRaw.n_unemployment_region, 'Eurostat labour force survey', -1],
  ['life', 'Life expectancy at birth', 'years', (r) => r.factorRaw.n_life_expectancy_region, 'Eurostat', 1],
  ['degree', 'Adults with a degree', '% aged 25 to 64', (r) => r.factorRaw.n_tertiary_region, 'Eurostat labour force survey', 1],
  ['poverty', 'At risk of poverty or social exclusion', '% of residents', (r) => r.factorRaw.n_poverty_region, 'Eurostat EU-SILC', -1],
  ['kids', 'Children under 15', '% of residents', (r) => r.x && r.x.c21_kids, 'EU Census 2021', 0],
  ['old', 'Residents aged 65 and over', '% of residents', (r) => r.x && r.x.c21_old, 'EU Census 2021', 0],
  ['born', 'Born abroad', '% of residents', (r) => r.x && r.x.c21_foreign, 'EU Census 2021', 0],
  ['moved', 'New arrivals within a year', '% of residents', (r) => r.x && r.x.c21_moved, 'EU Census 2021', 0]
];

export function borders({ ROOT, countries, loadRecs, esc, topojson }) {
  const NAME = {};
  for (const l of [1, 2]) { try { const t = JSON.parse(fs.readFileSync(path.join(ROOT, `build/source/nuts2021_20M_${l}.topo.json`), 'utf8')); for (const g of Object.values(t.objects)[0].geometries) if (g.properties) NAME[g.properties.id] = g.properties.na; } catch (e) {} }
  try { Object.assign(NAME, JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/nuts3_names.json'), 'utf8'))); } catch (e) {}
  const cname = Object.fromEntries(countries.map((c) => [c.cc, c.name]));
  const U = {};   // cc -> unit code -> { n, pop, sums[m], ws[m] }
  const need = new Set(GROUPS.flatMap((g) => g[2]));
  for (const cc of need) {
    let recs; try { recs = loadRecs(cc); } catch (e) { continue; }
    const L = LEVEL[cc] ?? 0, u = U[cc] = {};
    for (const r of recs) {
      const code = L === 0 ? cc : L === 1 ? r.n1 : L === 2 ? r.n2 : r.n3; if (!code) continue;
      const w = (r.x && r.x.c21_pop) || r.population || 0; if (!w) continue;
      const o = u[code] = u[code] || { pop: 0, s: {}, w: {} }; o.pop += w;
      for (const [k, , , get] of BMEAS) { const v = get(r); if (v != null && Number.isFinite(v)) { o.s[k] = (o.s[k] || 0) + v * w; o.w[k] = (o.w[k] || 0) + w; } }
    }
  }
  /* Swiss cantons have no Eurostat GDP in purchasing power in our sources. Estimate, labelled as such: BFS GDP per resident by
     canton 2022 (CHF), scaled so that Switzerland's average relates to Germany's as in the World Bank's GDP per person at
     purchasing power parity for the same year. */
  const CHB = { CH011: 78021, CH012: 61387, CH013: 119644, CH021: 85151, CH022: 64502, CH023: 73803, CH024: 106165, CH025: 78546, CH031: 209782, CH032: 77693, CH033: 67224, CH040: 104620, CH051: 75430, CH052: 100959, CH053: 67341, CH054: 75526, CH055: 85320, CH056: 82817, CH057: 70504, CH061: 75544, CH062: 58392, CH063: 70739, CH064: 74902, CH065: 74952, CH066: 192958, CH070: 102190 }, CHB_ALL = 90131;
  const EST = {};
  try {
    const CMP = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/compare_countries.json'), 'utf8')), g = (cc) => (CMP.c.find((x) => x.cc === cc) || { s: {} }).s.gdppc || [], yi = 2022 - CMP.y0, ch = g('CH')[yi], de = g('DE')[yi];
    const D = U.DE; let ns = 0, nw = 0; if (D) for (const o of Object.values(D)) if (o.w.gdp) { ns += o.s.gdp; nw += o.w.gdp; }
    if (ch && de && nw && U.CH) { const chAvg = (ns / nw) * ch / de; for (const [code, o] of Object.entries(U.CH)) if (CHB[code] && !o.w.gdp) { o.s.gdp = chAvg * CHB[code] / CHB_ALL * o.pop; o.w.gdp = o.pop; EST[code] = 1; } }
  } catch (e) {}
  const data = { measures: BMEAS.map(([k, t, u, , s, d]) => ({ k, t, u, s, d })), groups: [] };
  for (const [gid, gname, ccs, only] of GROUPS) {
    const g = { id: gid, t: gname, cc: ccs, rows: {} };
    for (const [k] of BMEAS) {
      const rows = [];
      for (const cc of ccs) {
        const u = U[cc]; if (!u) continue; let ns = 0, nw = 0;
        for (const [code, o] of Object.entries(u)) {
          if (!o.w[k]) continue; ns += o.s[k]; nw += o.w[k];
          if (only && only[cc] && !only[cc].some((p) => code.startsWith(p))) continue;
          if (o.w[k] < 0.6 * o.pop) continue;   // a unit counts only when most of its people have the figure
          rows.push([(cc === 'LU' || LEVEL[cc] === 0 ? cname[cc] : String(NAME[code] || code).split('/')[0].trim()) + (k === 'gdp' && EST[code] ? ' *' : ''), cc, Math.round(o.s[k] / o.w[k] * 10) / 10, 0, LEVEL[cc] === 0 || cc === 'LU' ? cc : code]);
        }
        if (nw && !(only && only[cc]) && LEVEL[cc] !== 0 && cc !== 'LU') rows.push([cname[cc] + ' (average)' + (k === 'gdp' && cc === 'CH' && Object.keys(EST).length ? ' *' : ''), cc, Math.round(ns / nw * 10) / 10, 1]);
      }
      const ccWith = new Set(rows.filter((r) => !r[3]).map((r) => r[1]));
      if (ccWith.size >= 2 && rows.length >= 6) g.rows[k] = rows.sort((a, b) => b[2] - a[2]);
    }
    if (Object.keys(g.rows).length) data.groups.push(g);
  }
  /* r35 (owner: "we may need a map and more eye candy"): every chart also draws its regions as a map, same values, one scale */
  const GEO = {};
  if (topojson) {
    const T = {}; for (const l of [1, 2, 3]) { try { T[l] = JSON.parse(fs.readFileSync(path.join(ROOT, `build/source/nuts2021_20M_${l}.topo.json`), 'utf8')); } catch (e) {} }
    for (const g of data.groups) {
      const codes = new Set(); for (const rows of Object.values(g.rows)) for (const r of rows) if (!r[3]) codes.add(r[4]);
      const feats = [];
      for (const code of codes) {
        const cc = code.slice(0, 2), L = LEVEL[cc] ?? 0, lv = L === 0 || code === cc ? 1 : L, t = T[lv]; if (!t) continue;
        const o = Object.values(t.objects)[0], gs = o.geometries.filter((x) => x.properties && (code === cc ? x.properties.id.startsWith(cc) : x.properties.id === code)); if (!gs.length) continue;
        feats.push([code, topojson.merge(t, gs)]);
      }
      const parts = (geo) => (geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : []).filter((pl) => { let x = 0, y = 0; for (const [a, b] of pl[0]) { x += a; y += b; } x /= pl[0].length; y /= pl[0].length; return x > -25 && x < 45 && y > 34 && y < 72; });
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [, geo] of feats) for (const pl of parts(geo)) for (const [a, b] of pl[0]) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      if (!feats.length || !isFinite(x0)) continue;
      const kc = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 760, S = Math.min((W - 20) / ((x1 - x0) * kc), (W * 0.9 - 20) / (y1 - y0)), OX = (W - 20 - (x1 - x0) * kc * S) / 2, H = Math.round((y1 - y0) * S + 20);
      const P = ([a, b]) => [Math.round((a - x0) * kc * S + 10 + OX), Math.round((y1 - b) * S + 10)];
      const ring = (rg) => { const o = []; for (const c of rg) { const q = P(c), l = o[o.length - 1]; if (l && Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) < 2) continue; o.push(q); } if (o.length < 3) return ''; let d = 'M' + o[0][0] + ' ' + o[0][1]; for (let i = 1; i < o.length; i++) { const dx = o[i][0] - o[i - 1][0], dy = o[i][1] - o[i - 1][1]; d += 'l' + dx + (dy < 0 ? '' : ' ') + dy; } return d + 'z'; };
      GEO[g.id] = { W, H, d: Object.fromEntries(feats.map(([code, geo]) => [code, parts(geo).map((pl) => pl.map(ring).join('')).join('')])) };
    }
  }
  return { data, svg: (gid, k) => chart(data, gid, k, esc, GEO[gid]) };
}

export function chart(data, gid, k, esc, geo) {
  const g = data.groups.find((x) => x.id === gid), m = data.measures.find((x) => x.k === k); if (!g || !g.rows[k]) return '';
  const rows = g.rows[k], max = Math.max(...rows.map((r) => r[2]), 0), W = 760, LW = 210, VW = 70, BH = 15, GAP = 5, H = rows.length * (BH + GAP) + 10;
  const f = (v) => Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-GB') : (Math.round(v * 10) / 10).toString();
  const bars = rows.map(([n, cc, v, avg], i) => { const y = 5 + i * (BH + GAP), w = max > 0 ? Math.max(1, (W - LW - VW - 10) * Math.max(0, v) / max) : 0;
    return `<g><text x="${LW - 8}" y="${y + BH - 3}" text-anchor="end" class="xb-n${avg ? ' xb-a' : ''}">${esc(n.length > 30 ? n.slice(0, 29) + '…' : n)}</text><rect x="${LW}" y="${y}" width="${w.toFixed(1)}" height="${BH}" rx="2" fill="${avg ? '#9aa3ab' : (COLX[cc] || '#456')}"/><text x="${(LW + w + 6).toFixed(1)}" y="${y + BH - 3}" class="xb-v">${f(v)}</text></g>`; }).join('');
  const ccs = [...new Set(rows.map((r) => r[1]))];
  let map = '';
  if (geo) {
    const vals = rows.filter((r) => !r[3]).map((r) => r[2]).sort((a, b) => a - b), q = (p) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))], br = [1, 2, 3, 4, 5, 6].map((i) => q(i / 7));
    const PAL = ['#e8f1f2', '#c7e0e2', '#9ccbd0', '#6aafb8', '#3f8f9d', '#22707f', '#0f4c5c'], cls = (v) => { let i = 0; while (i < 6 && v > br[i]) i++; return i; };
    const paths = rows.filter((r) => !r[3] && geo.d[r[4]]).map((r) => `<path d="${geo.d[r[4]]}" fill="${PAL[cls(r[2])]}"><title>${esc(r[0])}: ${f(r[2])}</title></path>`).join('');
    const leg = PAL.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? '&lt; ' + f(br[0]) : i === 6 ? '≥ ' + f(br[5]) : f(br[i - 1]) + '–' + f(br[i])}</span>`).join('');
    if (paths) map = `<div class="xb-map"><svg viewBox="0 0 ${geo.W} ${geo.H}" role="img" aria-label="Map: ${esc(m.t)}, ${esc(g.t)}"><g stroke="#fff" stroke-width=".8" stroke-linejoin="round">${paths}</g></svg><div class="xb-leg">${leg}<span class="xb-lt">${esc(m.u)}; darker means more</span></div></div>`;
  }
  return `<figure class="xb" data-g="${gid}" data-k="${k}"><figcaption><b>${esc(m.t)}</b><span>${esc(m.u)}, ${esc(g.t)}; source: ${esc(m.s)}</span></figcaption><div class="xb-key">${ccs.map((c) => `<span><i style="background:${COLX[c] || '#456'}"></i>${esc(c === 'EL' ? 'Greece' : c === 'UK' ? 'United Kingdom' : (NAMES[c] || c))}</span>`).join('')}<span><i style="background:#9aa3ab"></i>national average</span></div>${map}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.t)}, ${esc(g.t)}">${bars}</svg>${rows.some((r) => / \*$/.test(r[0])) ? '<p class="small xb-note">* Estimate: Swiss cantons from the Federal Statistical Office\'s GDP per resident 2022 in francs, scaled to purchasing power by the World Bank\'s ratio of Swiss to German GDP per person at purchasing power parity (2022). Eurostat publishes no Swiss regional figure in purchasing power in our sources.</p>' : ''}</figure>`;
}
const COLX = { DE: '#1f3b73', AT: '#2a9d8f', CH: '#e2001a', BE: '#f2a900', NL: '#ff6f00', LU: '#00a3e0', FR: '#0055a4', IT: '#008c45', ES: '#aa151b', PT: '#2e7d32', PL: '#dc143c', CZ: '#11457e', SK: '#5b8bd0', HU: '#477050', SI: '#005da4', HR: '#7b5ea7', DK: '#c60c30', SE: '#006aa7', NO: '#8c1d40', FI: '#4a7fb5', EL: '#0d5eaf', RO: '#e0a800', BG: '#00966e' };
const NAMES = { DE: 'Germany', AT: 'Austria', CH: 'Switzerland', BE: 'Belgium', NL: 'Netherlands', LU: 'Luxembourg', FR: 'France', IT: 'Italy', ES: 'Spain', PT: 'Portugal', PL: 'Poland', CZ: 'Czechia', SK: 'Slovakia', HU: 'Hungary', SI: 'Slovenia', HR: 'Croatia', DK: 'Denmark', SE: 'Sweden', NO: 'Norway', FI: 'Finland', EL: 'Greece', RO: 'Romania', BG: 'Bulgaria' };
