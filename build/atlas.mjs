/* r21: Country atlas, "every country as a strategy map". One page per country (/<country>/atlas/) and an index (/atlas/).
   The country is cut into hexagonal tiles; each tile holds the places that fall in it (residents, terrain, climate and the
   average scores of its places, weighted by residents). The page shows the tiles as terrain, or coloured by any measure
   (choropleth), with the largest cities as city markers, a sheet of national figures, and the country's "wonders"
   (records). Everything is computed at build time from the same data as the rankings; nothing is estimated for the map. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const LAYERS = [
  ['terrain', 'Terrain', 'Stylised from climate zone, altitude, coast and population density; not measured land cover'],
  ['people', 'People', 'Residents per km², from the places in each tile'],
  ['family', 'Families', 'Schools, childcare and family life'],
  ['jobs', 'Jobs', 'Work, income and the local economy'],
  ['affordability', 'Costs', 'Housing and living costs (higher is cheaper)'],
  ['safety', 'Safety', 'Crime and community'],
  ['health', 'Health', 'Doctors, hospitals and life expectancy'],
  ['environment', 'Nature', 'Green space, air and climate'],
  ['mobility', 'Getting around', 'Rail, roads and airports within reach'],
  ['tax', 'Taxes', 'Tax burden where measured (higher is lighter)'],
  ['governance', 'Town finances', 'The municipality\'s own finances where published (higher is sounder)'],
  ['lifestyle', 'Lifestyle', 'Shops, culture and things to do'],
  ['growth', 'Growth', 'Population change over about five years'],
];
const CATS = LAYERS.map((l) => l[0]).filter((k) => !['terrain', 'people', 'growth'].includes(k));
const CC_ALIAS = { UK: ['UK', 'GB'], EL: ['EL', 'GR'] };
const ccIs = (src, cc) => (CC_ALIAS[cc] || [cc]).includes(String(src || '').toUpperCase());
const fin = Number.isFinite;
const FILL_KM = 1000;   // r38: safety bound only; every land cell inside the frame is drawn for its nearest place (see FINE)
const NI = 8 + LAYERS.filter((l) => !['terrain', 'people', 'growth'].includes(l[0])).length, GI = NI + 1;   // tile layout: name, then inset group

/* terrain class from altitude, shore distance and climate zone: 0 coast, 1 settled lowland, 2 rural lowland, 3 hills, 4 mountains,
   5 snow peaks, 6 desert, 7 steppe, 8 jungle, 9 taiga, 10 tundra, 11 lakeland */
function terrainOf(alt, shore, kg, lake, dens) {
  if (!fin(alt) && !kg && !fin(shore)) return 12;   // NZ12-03: no inputs, no claimed land type
  alt = fin(alt) ? alt : 0;
  if (alt >= 2300) return 5; if (alt >= 1300) return 4;
  if (fin(shore) && shore <= 4) return 0;
  if (lake) return 11;
  const k = String(kg || '');
  if (/^BW/.test(k)) return 6; if (/^BS/.test(k)) return 7; if (/^A/.test(k)) return 8;
  if (/^E/.test(k)) return 10; if (/^D[sfw][cd]/.test(k)) return 9;
  if (alt >= 550) return 3;
  if (/^(Cfb|Dfb|Cfc)/.test(k) && !(dens >= 110)) return 2;   // r23: a stylised split of temperate lowland by population density (settled or rural), not a land-cover class
  return 1;
}

// r23: the road network (Natural Earth 1:10m roads, public domain; build/make_roads.py), loaded once, each line with its box
// r24: the railway network the same way (Natural Earth 1:10m railroads, build/make_rail.py)
const LINES = {};
function linesIn(file, x0, y0, x1, y1) {
  if (!LINES[file]) LINES[file] = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/' + file), 'utf8')).lines.map((l) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let j = 1; j + 1 < l.length; j += 2) { a = Math.min(a, l[j]); c = Math.max(c, l[j]); b = Math.min(b, l[j + 1]); d = Math.max(d, l[j + 1]); } return [l, a, b, c, d]; });
  return LINES[file].filter((o) => o[3] >= x0 && o[1] <= x1 && o[4] >= y0 && o[2] <= y1).map((o) => o[0]);
}
function roadsIn(x0, y0, x1, y1) { return linesIn('world_roads.json', x0, y0, x1, y1); }
function railIn(x0, y0, x1, y1) { return linesIn('world_rail.json', x0, y0, x1, y1); }

// r24: points of interest shared by the world map and every country atlas: UNESCO World Heritage (cultural, natural, mixed),
// power and industry, ports and zones, learning cities and airports (OurAirports, public domain)
const FK = ['nuclear', 'coal', 'chemical', 'seaport', 'terminal', 'zone', 'learning', 'airport', 'ixp', 'datacentre', 'biosphere', 'geopark', 'university', 'evplant', 'evcompany', 'evschool', 'evcowork', 'evhospital', 'evluxury', 'evembassy'];   // r41: Evidence Lab records (data/ev/pts)   // r37: leading research universities (data/universities.json)   // r27: UNESCO biosphere reserves and Global Geoparks   // r26: internet exchanges and data centres (when collected)
let POIS = null;
function poiSources() {
  if (POIS) return POIS;
  const WG = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/world_grid.json'), 'utf8'));
  const FAC = JSON.parse(fs.readFileSync(path.join(ROOTP, 'data/facilities.json'), 'utf8'));
  const AIR = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/airports_world.json'), 'utf8')).rows;
  const unMiller = (y) => (Math.atan(Math.exp(y * Math.PI / 180 / 1.25)) - Math.PI / 4) / 0.4 * 180 / Math.PI;
  const ok = (v) => typeof v === 'number' && Number.isFinite(v);
  const pts = FAC.items.filter((x) => FK.includes(x.kind) && ok(x.lat) && ok(x.lon)).map((x) => ({ cc: x.cc || null, k: FK.indexOf(x.kind), name: String(x.name).slice(0, 60), lat: x.lat, lon: x.lon, label: String(x.label || '').slice(0, 60), detail: String(x.detail || '').slice(0, 60), by: x.by }));
  /* r37 (owner: "harvard and yale are not in the hex map"): leading research universities (selection rule in data/universities.json) */
  try { const GN = { AAU: 'AAU member', U15CA: 'U15 Canada member', RUSSELL: 'Russell Group member', GO8: 'Group of Eight member', LERU: 'LERU member', U15DE: 'German U15 member', C9: 'C9 League member', JP7: 'National Seven Universities', FLAG: 'National flagship university' };
    for (const u of JSON.parse(fs.readFileSync(path.join(ROOTP, 'data/universities.json'), 'utf8')).rows) if (ok(u[2]) && ok(u[3])) pts.push({ cc: u[1], k: FK.indexOf('university'), name: String(u[0]).slice(0, 60), lat: u[2], lon: u[3], label: 'Research university', detail: GN[u[4]] || '', by: 'Association member lists; ROR (CC0) for locations' }); } catch (e) { /* not built */ }
  for (const r of AIR) if (ok(r[4]) && ok(r[5]) && (r[3] === 'large_airport' || r[3] === 'medium_airport')) pts.push({ cc: r[6] || null, k: FK.indexOf('airport'), name: String(r[2]).slice(0, 60), lat: r[4], lon: r[5], label: r[3] === 'large_airport' ? 'Large airport' : 'Airport', detail: (r[1] ? r[1] + ' · ' : '') + String(r[7] || '').slice(0, 40), big: r[3] === 'large_airport', by: 'OurAirports (public domain)' });
  // r26 (owner: "add internet nodes such as DE-CIX and backbones for data centres"): Wikidata exchange points and data centres, CC0
  try { const IN = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/internet_nodes.json'), 'utf8'));
    for (const [list, kind, lab] of [[IN.ixp, 'ixp', (o) => (o.ixs ? (o.ixs.length > 1 ? o.ixs.length + ' internet exchanges' : 'Internet exchange') : o.members ? o.members + ' member networks' : 'Internet exchange point') + (o.at === 'town' ? ' (town position)' : '')], [IN.dc, 'datacentre', (o) => (o.op ? 'Operator: ' + o.op : 'Data centre') + (o.at === 'town' ? ' (town position)' : '')]])
      for (const o of list || []) if (ok(o.lat) && ok(o.lon)) pts.push({ cc: o.cc || null, k: FK.indexOf(kind), name: String(o.name).slice(0, 60), lat: o.lat, lon: o.lon, label: lab(o).slice(0, 60), by: o.ixs ? 'Wikipedia, list of internet exchange points (CC BY-SA 4.0)' : 'Wikidata (CC0)' }); } catch (e) { /* not collected yet */ }
  // r27: UNESCO biosphere reserves and Global Geoparks (UNESCO Data Hub, collected once by the release collector)
  try { const US = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/unesco_sites.json'), 'utf8'));
    for (const [list, kind, lab] of [[US.biosphere, 'biosphere', 'UNESCO biosphere reserve'], [US.geopark, 'geopark', 'UNESCO Global Geopark']])
      for (const o of list || []) if (ok(o.lat) && ok(o.lon)) pts.push({ cc: o.cc || null, k: FK.indexOf(kind), name: String(o.name).slice(0, 60), lat: o.lat, lon: o.lon, label: lab, detail: '', by: 'UNESCO' }); } catch (e) { /* not collected */ }
  /* r41 (owner 14 Dec: "import all the new crawled info"): the Evidence Lab's records of the yearly intake (build/build_evidence.py)
     as map layers on every country and group map: working industrial sites, large employers' head offices, international
     schools, coworking spaces (and hospitals, luxury stores and embassies once collected). The world map leaves them out. */
  try { const EK = { plant: 'evplant', company: 'evcompany', sch: 'evschool', cow: 'evcowork', hosp: 'evhospital', lux: 'evluxury', emb: 'evembassy' }, ELB = { evplant: 'Industrial site', evcompany: 'Large employer', evschool: 'International school', evcowork: 'Coworking space', evhospital: 'Hospital', evluxury: 'Luxury store', evembassy: 'Embassy or consulate' }, ED = path.join(ROOTP, 'data/ev/pts');
    for (const f of fs.readdirSync(ED)) { if (!f.endsWith('.json')) continue; const cc = f.slice(0, -5);
      for (const r of JSON.parse(fs.readFileSync(path.join(ED, f), 'utf8'))) { const kind = EK[r[2]]; if (!kind || !ok(r[0]) || !ok(r[1]) || !r[3]) continue;
        pts.push({ cc, k: FK.indexOf(kind), name: String(r[3]).slice(0, 60), lat: r[1], lon: r[0], label: ELB[kind], detail: String(r[5] || '').slice(0, 60), by: String(r[4]).startsWith('osm:') ? 'OpenStreetMap contributors (ODbL)' : 'Wikidata (CC0)', ev: true }); } } } catch (e) { /* no intake yet */ }
  /* NZ15-03: Nestlyzer's own country codes are UK and EL; the heritage and airport sources use ISO GB and GR. Source codes stay as
     published (provenance); they are compared through this one mapping. */
  let wcc = {}; try { wcc = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/whs_countries.json'), 'utf8')).sites; } catch (e) {}
  POIS = { WG, FAC, pts, wcc, whs: WG.whs.map((w) => ({ id: w[0], name: w[1], cat: w[2], lon: w[3], lat: unMiller(w[4]), y: w[4], year: w[5] })) };
  return POIS;
}

let LAKES = null;
// r26: the coast. Natural Earth 1:50m land decides whether a drawn cell is land; a place always keeps the cell it stands in.
import { createRequire as __cr } from 'node:module';
let LAND = null;
/* r27 (owner: "still city hexes in the water"): the land is Natural Earth 1:10m (world-atlas countries-10m, ISC), tested
   by even-odd crossing over every coastline edge, indexed in 0.1-degree latitude bands. A cell counts as land when at
   least 3 of 7 sample points (centre and six around it) fall on land, so a cell that is mostly sea is left out. */
function inLand(lon, lat) {
  if (!LAND) { LAND = { bands: new Map() };
    try { const topojson = __cr(import.meta.url)('topojson-client'), topo = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/natural_earth/countries-10m.json'), 'utf8')), fc = topojson.feature(topo, topo.objects.land);
      /* r30 (owner: "cities are still in hex water"): Natural Earth cuts Eurasia at the date line; a ring that crosses it
         was read with a 360-degree jump, which flipped land and sea in the whole band 65-71N. Rings are unwrapped and
         copies shifted by +-360 degrees are added where they leave the -180..180 range. */
      const unwrap = (r) => { let off = 0, px = r[0][0]; const o = r.map(([x, y], k) => { if (k) { const d = x - px; if (d > 180) off -= 360; else if (d < -180) off += 360; } px = x; return [x + off, y]; }); return o; };
      const add = (r0) => { const r = unwrap(r0); let lo = Infinity, hi = -Infinity; for (const [x] of r) { if (x < lo) lo = x; if (x > hi) hi = x; } if (lo < -180) add1(r.map(([x, y]) => [x + 360, y])); if (hi > 180) add1(r.map(([x, y]) => [x - 360, y])); add1(r); };
      const add1 = (r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x1, y1] = r[j], [x2, y2] = r[i]; if (y1 === y2) continue; const b0 = Math.floor(Math.min(y1, y2) * 10), b1 = Math.floor(Math.max(y1, y2) * 10); for (let b = b0; b <= b1; b++) { let L = LAND.bands.get(b); if (!L) LAND.bands.set(b, L = []); L.push(x1, y1, x2, y2); } } };
      for (const f of fc.features || [fc]) { const g = f.geometry; if (!g) continue; for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) for (const r of poly) add(r); } } catch (e) { LAND.bands = null; } }
  if (!LAND.bands) return true;
  const L = LAND.bands.get(Math.floor(lat * 10)); if (!L) return false; let o = false;
  for (let k = 0; k < L.length; k += 4) { const x1 = L[k], y1 = L[k + 1], x2 = L[k + 2], y2 = L[k + 3]; if ((y1 > lat) !== (y2 > lat) && lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) o = !o; }
  return o;
}
/* r30 (owner: a stripe of Bavarian cells across Czechia): the country's own Natural Earth 1:10m polygons, chosen by a vote of
   where its places stand; a cell wholly outside them is not drawn. Returns a tester (lon, lat) -> bool, or null. */
let CPOLY = null;
function ownCountry(pts) {
  if (!CPOLY) { CPOLY = [];
    try { const topojson = __cr(import.meta.url)('topojson-client'), topo = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/natural_earth/countries-10m.json'), 'utf8')), fc = topojson.feature(topo, topo.objects.countries);
      for (const f of fc.features) { const g = f.geometry; if (!g) continue; const bands = new Map(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        const unwrap = (r) => { let off = 0, px = r[0][0]; return r.map(([x, y], k) => { if (k) { const d = x - px; if (d > 180) off -= 360; else if (d < -180) off += 360; } px = x; return [x + off, y]; }); };
        const add1 = (r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xa, ya] = r[j], [xb, yb] = r[i]; x0 = Math.min(x0, xa); x1 = Math.max(x1, xa); y0 = Math.min(y0, ya); y1 = Math.max(y1, ya); if (ya === yb) continue; const b0 = Math.floor(Math.min(ya, yb) * 10), b1 = Math.floor(Math.max(ya, yb) * 10); for (let b = b0; b <= b1; b++) { let L = bands.get(b); if (!L) bands.set(b, L = []); L.push(xa, ya, xb, yb); } } };
        const add = (r0) => { const r = unwrap(r0); let lo = Infinity, hi = -Infinity; for (const [x] of r) { lo = Math.min(lo, x); hi = Math.max(hi, x); } if (lo < -180) add1(r.map(([x, y]) => [x + 360, y])); if (hi > 180) add1(r.map(([x, y]) => [x - 360, y])); add1(r); };
        for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) for (const r of poly) add(r);
        CPOLY.push({ name: (f.properties || {}).name, bands, x0, x1, y0, y1 }); } } catch (e) { CPOLY = []; } }
  if (!CPOLY.length || !pts.length) return null;
  const inside = (P, lon, lat) => { if (lon < P.x0 || lon > P.x1 || lat < P.y0 || lat > P.y1) return false; const L = P.bands.get(Math.floor(lat * 10)); if (!L) return false; let o = false; for (let k = 0; k < L.length; k += 4) { const xa = L[k], ya = L[k + 1], xb = L[k + 2], yb = L[k + 3]; if ((ya > lat) !== (yb > lat) && lon < (xb - xa) * (lat - ya) / (yb - ya) + xa) o = !o; } return o; };
  const votes = new Map(), step = Math.max(1, Math.floor(pts.length / 400));
  for (let i = 0; i < pts.length; i += step) { const [lon, lat] = pts[i]; for (const P of CPOLY) if (inside(P, lon, lat)) { votes.set(P, (votes.get(P) || 0) + 1); break; } }
  const n = [...votes.values()].reduce((a, b) => a + b, 0); if (!n) return null;
  const own = [...votes].filter(([, v]) => v >= Math.max(2, n * 0.03)).map(([P]) => P); if (!own.length) return null;
  return (lon, lat) => own.some((P) => inside(P, lon, lat));
}
// share of a hexagon on land: 7 samples, offsets in drawing units converted by toLL(x, y) -> [lon, lat]
/* r42 (owner: "ugliness trigger :( remove in all hex maps the grey parts"): a country or group map draws land only inside
   its own countries (Natural Earth 1:10m country outlines, matched by ISO numeric code), so cells no longer spill over a
   border or stop at a straight edge where the fill pass ran out of room. */
const CMASK = new Map(); let ISON = null;
let NETOPO = null;
function inCountries(lon, lat, ccs) {
  if (!ISON) { try { ISON = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/iso_numeric.json'), 'utf8')); } catch (e) { ISON = {}; } }
  const key = ccs.join(' '); let M = CMASK.get(key);
  if (!M) { M = { bands: null }; CMASK.clear(); CMASK.set(key, M);   // one member set at a time: the build ran out of memory keeping all of them
    try { const topojson = __cr(import.meta.url)('topojson-client'), topo = NETOPO || (NETOPO = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/natural_earth/countries-10m.json'), 'utf8')));
      const ids = new Set(ccs.map((c) => ISON[c]).filter(Boolean)), geoms = topo.objects.countries.geometries.filter((g) => ids.has(g.id)); if (!geoms.length) throw new Error('no outline');
      const fc = topojson.feature(topo, { type: 'GeometryCollection', geometries: geoms }), bands = new Map();
      const add1 = (r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x1, y1] = r[j], [x2, y2] = r[i]; if (y1 === y2) continue; const b0 = Math.floor(Math.min(y1, y2) * 10), b1 = Math.floor(Math.max(y1, y2) * 10); for (let b = b0; b <= b1; b++) (bands.get(b) || bands.set(b, []).get(b)).push(x1, y1, x2, y2); } };
      for (const f of fc.features) { const g = f.geometry; if (!g) continue; for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) for (const r of poly) add1(r); }
      M.bands = bands; } catch (e) { M.bands = null; } }
  if (!M.bands) return true;   // no outline known: never drop land
  const L = M.bands.get(Math.floor(lat * 10)); if (!L) return false; let o = false;
  for (let k = 0; k < L.length; k += 4) { const x1 = L[k], y1 = L[k + 1], x2 = L[k + 2], y2 = L[k + 3]; if ((y1 > lat) !== (y2 > lat) && lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) o = !o; }
  return o;
}
function landShare(x, y, rad, toLL) { let n = 0; for (let k = -1; k < 6; k++) { const a = k < 0 ? 0 : Math.PI / 6 + k * Math.PI / 3, d = k < 0 ? 0 : rad * 0.62, [lo, la] = toLL(x + Math.cos(a) * d, y + Math.sin(a) * d); if (inLand(lo, la)) n++; } return n / 7; }
function inLake(lon, lat) {
  if (!LAKES) { try { LAKES = JSON.parse(fs.readFileSync(path.join(ROOTP, 'build/source/ne_10m_lakes_simple.json'), 'utf8')).rings.map((r) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; r.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return { r, x0, x1, y0, y1 }; }); } catch (e) { LAKES = []; } }
  for (const L of LAKES) { if (lon < L.x0 || lon > L.x1 || lat < L.y0 || lat > L.y1) continue; let ins = false; const r = L.r; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > lat) !== (r[j][1] > lat) && lon < (r[j][0] - r[i][0]) * (lat - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) ins = !ins; } if (ins) return true; }
  return false;
}
let NUTSN = null;
function nutsNames(ROOT) {
  if (NUTSN) return NUTSN; NUTSN = {};
  for (const lv of [1, 2]) { try { const t = JSON.parse(fs.readFileSync(path.join(ROOT, `build/source/nuts2021_20M_${lv}.topo.json`), 'utf8')); for (const g of Object.values(t.objects)[0].geometries) if (g.properties) NUTSN[g.properties.id] = g.properties.na; } catch (e) {} }
  return NUTSN;
}
let ROOTP = '.';
function regionOf(recs) {
  const names = [], idx = new Map(), add = (k, n) => { if (!idx.has(k)) { idx.set(k, names.length); names.push(n); } return idx.get(k); };
  const own = new Set(recs.map((r) => r.region)), N = nutsNames(ROOTP);
  let key = (r) => r.region, label = (r) => r.region;
  if (own.size < 3) {
    const n1 = new Set(recs.map((r) => r.n1)), n2 = new Set(recs.map((r) => r.n2));
    const lv = n1.size >= 8 || n2.size > 40 ? 'n1' : 'n2';
    if (new Set(recs.map((r) => r[lv])).size >= 2) { key = (r) => r[lv] || r.region; label = (r) => N[r[lv]] || r.region; }
  }
  const cache = new Map();
  return { names, of: (r) => { const k = key(r); if (!cache.has(k)) cache.set(k, add(k, String(label(r) || k).replace(/\s*\(.*\)$/, ''))); return cache.get(k); } };
}
function hexBin(recs, target) {
  const lat0 = recs.reduce((a, r) => a + r.lat, 0) / recs.length, kx = Math.cos(lat0 * Math.PI / 180);
  const P = recs.map((r) => [r.lon * kx, r.lat]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bin = (s) => { const m = new Map(); P.forEach(([x, y], i) => { const q = (Math.sqrt(3) / 3 * x - y / 3) / s, rr = (2 / 3 * y) / s; let cx = q, cz = rr, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz); const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz); if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry; const k = rx + ',' + rz; let o = m.get(k); if (!o) m.set(k, o = { q: rx, r: rz, i: [] }); o.i.push(i); }); return m; };
  let s = Math.sqrt(Math.max((x1 - x0) * (y1 - y0), 1e-6) / (target * 2.6)) || 0.1, m = bin(s);
  for (let it = 0; it < 6; it++) { const ratio = m.size / target; if (ratio > 0.85 && ratio < 1.15) break; s *= Math.sqrt(ratio); m = bin(s); }
  return { s, kx, m, P, bbox: [x0, y0, x1, y1] };
}

export function buildAtlas(H) {
  const { ROOT, page, esc, fmt, fmtInt, countries, flagImg, cslug, PAGES, SITE, engine, loadCountry } = H;
  const J = (p) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')); } catch (e) { return null; } };
  ROOTP = ROOT;
  const NAT = J('data/national.json') || { countries: {} }, DEBT = J('build/source/gov_debt_wdi.json') || { values: {} };
  const JS = fs.readFileSync(path.join(ROOT, 'src/atlas/atlas.js'), 'utf8');
  const jsName = 'atlas.js?v=' + crypto.createHash('sha256').update(JS).digest('hex').slice(0, 10);
  H.write('assets/atlas.js', JS);
  // r23: page data and the full roster ship gzipped beside each atlas page (GitHub Pages size budget); a content hash in
  // the URL makes every visitor fetch the current data after a release.
  const gzw = (dir, name, obj) => { const b = zlib.gzipSync(JSON.stringify(obj), { level: 9 }); H.write(dir + name, b); return '/' + dir + name + '?v=' + crypto.createHash('sha256').update(b).digest('hex').slice(0, 10); };
  const dataTag = (dir, obj) => `<script type="application/json" id="at-data" data-src="${gzw(dir, 'data.json.gz', obj)}"></script>`;
  const NEAR = {};   // NZ15-02: real place records for the world map's nearby lists
  const index = []; const WORLD = { m: new Map(), countries: [], cities: [], info: [] };
  /* r30 (owner: "when i select a country or cluster in hex, show me a granular hex map"): a country group is drawn by the same
     pipeline as a country, from its members' own places, cells and figures (scores stay compared within each country). */
  const GROUPS_A = [['benelux', 'Benelux', 'BE NL LU'], ['dach', 'DACH', 'DE AT CH LI'], ['nordics', 'Nordics', 'DK FI IS NO SE'], ['baltics', 'Baltics', 'EE LV LT'], ['iberia', 'Iberia', 'ES PT'], ['british_isles', 'British Isles', 'UK IE'], ['visegrad', 'Visegrád', 'CZ HU PL SK'], ['balkans', 'Balkans', 'AL BA BG HR ME MK RO RS SI'], ['north_america', 'North America', 'US CA'], ['latin_america', 'Latin America', 'AR BR CL CO CR DO EC MX PA PE UY'], ['east_asia', 'East Asia', 'CN HK JP KR TW'], ['southeast_asia', 'Southeast Asia', 'ID MY PH SG TH VN'], ['gulf', 'Gulf states', 'AE BH KW OM QA SA'], ['caucasus_central_asia', 'Caucasus and Central Asia', 'AM GE KZ UZ'], ['south_asia', 'South Asia', 'BD IN PK'], ['africa', 'Africa', 'CI EG ET GH KE MA NG ZA']];   // r37: Balkans, Latin America and four new groups with the countries added on 13 Dec 2026
  const GROUP_OUT = {};
  /* r36 (owner: "the hex map should also have focus areas with high user interest like greater new england or perlflussdelta or
     Moscow St Petersburg Kazan or Rio, Montevideo, Buenos Aires and other clusters"): a focus area is a frame (west, south, east,
     north in degrees) drawn by the same pipeline as a country group, from the places of its member countries inside the frame.
     The list is recorded in docs/ONTOLOGY.md (object type "focus area"). An area with fewer than 50 places is not published. */
  const FOCUS_A = [
    ['new_england', 'Greater New England', 'US CA', [-76.2, 40.4, -59.5, 47.6], 'From New York to Maine, with Montreal and the Maritimes.'],
    ['bos_wash', 'Boston to Washington', 'US', [-77.7, 38.5, -70.4, 42.9], 'The Northeast Corridor: Boston, New York, Philadelphia, Baltimore and Washington.'],
    ['great_lakes', 'Great Lakes', 'US CA', [-88.6, 41.0, -78.5, 44.6], 'Chicago, Detroit, Cleveland, Toronto and the Golden Horseshoe.'],
    ['cascadia', 'Cascadia', 'US CA', [-124.8, 45.2, -121.4, 49.6], 'Portland, Seattle and Vancouver.'],
    ['california', 'California coast', 'US', [-124.5, 32.4, -114.0, 39.2], 'From San Diego and Los Angeles to the Bay Area and Sacramento.'],
    ['mexico_city', 'Greater Mexico City', 'MX', [-100.6, 18.6, -97.7, 20.8], 'Mexico City with Puebla, Toluca and Querétaro.'],
    ['rio_plata', 'Rio to Buenos Aires', 'BR AR', [-61.0, -38.5, -40.0, -21.4], 'Rio de Janeiro, São Paulo, Porto Alegre and Buenos Aires. Uruguay (Montevideo) is not covered yet.'],
    ['pearl_river', 'Pearl River Delta', 'CN HK', [112.2, 21.5, 114.7, 23.95], 'Guangzhou, Shenzhen, Hong Kong and their neighbours.'],
    ['yangtze', 'Yangtze River Delta', 'CN', [118.0, 29.4, 122.5, 32.9], 'Shanghai, Suzhou, Hangzhou and Nanjing.'],
    ['tokyo_osaka', 'Tokyo to Osaka', 'JP', [134.6, 33.7, 140.95, 36.4], 'The Pacific belt: Tokyo, Yokohama, Nagoya, Kyoto, Osaka and Kobe.'],
    ['russia_core', 'Moscow, St Petersburg and Kazan', 'RU', [28.5, 53.6, 50.5, 61.0], 'The core of European Russia, from St Petersburg via Moscow to Nizhny Novgorod and Kazan.'],
    ['randstad_flanders', 'Randstad and Flanders', 'NL BE', [3.3, 50.65, 5.5, 52.6], 'Amsterdam, Rotterdam, The Hague, Utrecht, Antwerp, Ghent and Brussels.'],
    ['london', 'Greater London and the Thames', 'UK', [-1.6, 51.0, 1.5, 52.2], 'London with Oxford, Cambridge, Reading and the Thames estuary.'],
    ['upper_rhine', 'Upper Rhine', 'DE FR CH', [6.9, 47.25, 8.9, 49.3], 'Basel, Freiburg, Strasbourg, Karlsruhe and Mulhouse across three countries.'],
    ['lake_constance', 'Lake Constance', 'DE AT CH LI', [8.5, 47.15, 10.1, 47.95], 'Konstanz, St. Gallen, Bregenz, Friedrichshafen and Liechtenstein.'],
    ['lake_geneva', 'Lake Geneva', 'CH FR', [5.8, 46.0, 7.2, 46.7], 'Geneva, Lausanne, Montreux and French Genevois.'],
    ['oresund', 'Øresund', 'DK SE', [11.8, 55.25, 14.1, 56.25], 'Copenhagen and Malmö across the bridge.'],
    ['delhi', 'Delhi capital region', 'IN', [76.5, 27.9, 78.0, 29.2], 'Delhi with Gurugram, Noida, Faridabad and Ghaziabad.'],
    ['gulf_cities', 'Dubai and Abu Dhabi', 'AE', [54.0, 24.0, 56.0, 25.8], 'Dubai, Abu Dhabi, Sharjah and the northern emirates.'],
  ];
  const ONE = (c, full, G) => {
    const inC = (x) => G ? G.members.some((m) => ccIs(x, m)) : ccIs(x, c.cc);
    const MEMB = (G ? G.members : [c.cc]);   // r42: the countries whose outlines bound the land
    const recs = full.recs.filter((r) => fin(r.lat) && fin(r.lon) && !r.whole);
    const NP = recs.length === c.n ? fmtInt(c.n) + ' places' : fmtInt(recs.length) + ' mapped places';   // r30 (owner audit A7): the map's count is labelled when it differs from the country's ranked total
    if (recs.length < 3) return;
    // world map: every place also lands in a coarse world tile (Miller projection, about 0.55 degrees)
    const ci = G ? -1 : WORLD.countries.length; if (!G) WORLD.countries.push(c);
    for (const r of (G ? [] : recs)) {
      const x = r.lon, y = 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * r.lat * Math.PI / 180)) * 180 / Math.PI, s = 0.55;
      const q = (Math.sqrt(3) / 3 * x - y / 3) / s, rr = (2 / 3 * y) / s; let cx = q, cz = rr, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz); const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz); if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
      const k = rx + ',' + rz; let o = WORLD.m.get(k); if (!o) WORLD.m.set(k, o = { q: rx, r: rz, pop: 0, n: 0, area: 0, alt: 0, altN: 0, shore: Infinity, lake: 0, kg: {}, cc: {}, top: null, topP: -1 });
      const p = Math.max(1, r.popNow || r.population || 1), xx = r.x || {}, fr = r.factorRaw || {}; o.pop += p; o.n++; if (fin(r.area_km2)) o.area += r.area_km2; if (fin(xx.alt)) { o.alt += xx.alt; o.altN++; }
      const sh = fin(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km; if (fin(sh)) o.shore = Math.min(o.shore, sh); if (fin(xx.lake_km) && xx.lake_km < 1.5) o.lake++; if (xx.kg) o.kg[xx.kg] = (o.kg[xx.kg] || 0) + p;
      o.cc[ci] = (o.cc[ci] || 0) + p; if (p > o.topP) { o.topP = p; o.top = r.name; }
    }
    const EVP = {};   // r25: evidence per measure, filled while the roster is built
    const CATM = new Map(), catOf = (r) => { if (!CATM.has(r)) { let x; try { x = engine.categories(r); } catch (e) { x = {}; } CATM.set(r, x || {}); } return CATM.get(r); };
    const RG = regionOf(recs);   // r21b: regions (states, cantons, NUTS regions) for borders, names and the region panel
    const target = Math.max(60, Math.min(1800, Math.round(recs.length / 2)));
    const B = hexBin(recs, target);
    const tiles = [];
    for (const o of B.m.values()) {
      const rs = o.i.map((i) => recs[i]); let pop = 0, area = 0, top = rs[0], alt = 0, altN = 0, shore = Infinity, lake = 0, kgc = {}, g = 0, gw = 0;
      const cs = Object.fromEntries(CATS.map((k) => [k, [0, 0]]));
      for (const r of rs) {
        const p = Math.max(1, r.popNow || r.population || 1); pop += p; if (fin(r.area_km2)) area += r.area_km2;
        if ((r.popNow || r.population || 0) > (top.popNow || top.population || 0)) top = r;
        const x = r.x || {}; if (fin(x.alt)) { alt += x.alt; altN++; }
        const fr = r.factorRaw || {}, sh = fin(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km; if (fin(sh)) shore = Math.min(shore, sh);
        if (fin(x.lake_km) && x.lake_km < 1.5) lake++;
        if (x.kg) kgc[x.kg] = (kgc[x.kg] || 0) + p;
        const gr = (r.factorRaw || {}).common_population_growth_5y; if (fin(gr) && Math.abs(gr) < 40) { g += gr * p; gw += p; }
        const cat = catOf(r);
        for (const k of CATS) if (fin(cat[k])) { cs[k][0] += cat[k] * p; cs[k][1] += p; }
      }
      const kg = Object.entries(kgc).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
      const a = altN ? alt / altN : 0;
      const rc = {}; for (const r of rs) { const k = RG.of(r); rc[k] = (rc[k] || 0) + Math.max(1, r.popNow || r.population || 1); } const rgi = +Object.entries(rc).sort((a, b) => b[1] - a[1])[0][0];
      tiles.push([o.q, o.r, Math.round(pop), rs.length, terrainOf(a, shore, kg, lake > rs.length / 3, area > 0 ? pop / area : null), Math.round(a), area > 0 ? Math.round(pop / area) : -1, gw ? Math.round(g / gw * 10) / 10 : null,
        ...CATS.map((k) => cs[k][1] ? Math.round(cs[k][0] / cs[k][1]) : -1), String(top.name).slice(0, 40), rgi]);
    }
    const isFocus = !!(G && G.box);   // r36: a focus area is its own frame, without insets
    // r21: tiles far from the main land (Alaska and Hawaii, overseas islands) are drawn as insets, so the main land keeps its size
    { const key = (t) => t[0] + ',' + t[1], at = new Map(tiles.map((t, i) => [key(t), i])), comp = new Array(tiles.length).fill(-1); let nc = 0;
      for (let i = 0; i < tiles.length; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = nc; while (st.length) { const j = st.pop(), [q, r] = tiles[j]; for (let dq = -3; dq <= 3; dq++) for (let dr = Math.max(-3, -dq - 3); dr <= Math.min(3, -dq + 3); dr++) { const n = at.get((q + dq) + ',' + (r + dr)); if (n != null && comp[n] < 0) { comp[n] = nc; st.push(n); } } } nc++; }
      const C = Array.from({ length: nc }, () => ({ n: 0, pop: 0, x: 0, y: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }));
      tiles.forEach((t, i) => { const c = C[comp[i]], x = Math.sqrt(3) * (t[0] + t[1] / 2), y = 1.5 * t[1]; c.n++; c.pop += t[2]; c.x += x; c.y += y; c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); });
      C.forEach((c) => { c.x /= c.n; c.y /= c.n; });
      // r36 (owner: "this is philippines plus but not a good portrait of se asia. redraw better"): the main frame is no longer the
      // single largest land mass. Starting from it, the nearest land masses join the main frame until it holds 95% of the
      // residents, so an archipelago or a country group is drawn whole; only remote parts (Alaska, Hawaii, the Canaries,
      // overseas territories) still become insets.
      const main = C.indexOf(C.slice().sort((a, b) => b.pop - a.pop)[0]), M0 = C[main], PT = C.reduce((a, c) => a + c.pop, 0) || 1;
      // r42 (owner: "check the lower China hex map for the weird shape"): after 95% of residents, land near the main part (western
      // China) still joins the main map instead of becoming a cut-off inset; remote parts (Alaska, Hawaii) stay insets
      const M = { x0: M0.x0, x1: M0.x1, y0: M0.y0, y1: M0.y1 }, inMain = new Set([main]), SPAN0 = Math.max(M0.x1 - M0.x0, M0.y1 - M0.y0); { let cum = M0.pop;
        for (const i of C.map((c, i) => i).filter((i) => i !== main).sort((a, b) => Math.hypot(C[a].x - M0.x, C[a].y - M0.y) - Math.hypot(C[b].x - M0.x, C[b].y - M0.y))) {
          if (cum / PT >= 0.95 && Math.hypot(C[i].x - M0.x, C[i].y - M0.y) > 0.6 * SPAN0) break; const c = C[i]; inMain.add(i); cum += c.pop; M.x0 = Math.min(M.x0, c.x0); M.x1 = Math.max(M.x1, c.x1); M.y0 = Math.min(M.y0, c.y0); M.y1 = Math.max(M.y1, c.y1); } }
      // r42: a part joined to the main land by the country's own land (western China, Xinjiang) is drawn on the main map, not as a
      // cut-off inset; a part reached only across the sea or another country (Hawaii, Alaska) stays an inset
      for (let i = 0; i < C.length; i++) { if (inMain.has(i) || isFocus) continue; const c = C[i]; let ok = true;
        for (let k = 1; k < 32 && ok; k++) { const t = k / 32, x = c.x + (M0.x - c.x) * t, y = c.y + (M0.y - c.y) * t; if (!inCountries(x * B.s / B.kx, y * B.s, MEMB)) ok = false; }
        if (ok) { inMain.add(i); M.x0 = Math.min(M.x0, c.x0); M.x1 = Math.max(M.x1, c.x1); M.y0 = Math.min(M.y0, c.y0); M.y1 = Math.max(M.y1, c.y1); } }
      const pad = Math.max(M.x1 - M.x0, M.y1 - M.y0) * 0.12;
      const far = C.map((c, i) => !isFocus && !inMain.has(i) && !(c.x > M.x0 - pad && c.x < M.x1 + pad && c.y > M.y0 - pad && c.y < M.y1 + pad));
      // far parts close to each other form one inset; at most four insets, the largest by residents
      const grp = new Array(nc).fill(0), G = []; C.forEach((c, i) => { if (!far[i]) return; let g = G.find((o) => Math.hypot(o.x - c.x, o.y - c.y) < 40); if (!g) { g = { x: c.x, y: c.y, pop: 0, ids: [] }; G.push(g); } g.ids.push(i); g.pop += c.pop; });
      G.sort((a, b) => b.pop - a.pop).slice(0, 4).forEach((g, k) => g.ids.forEach((i) => { grp[i] = k + 1; }));
      const dropped = G.slice(4).reduce((a, g) => a.concat(g.ids), []);
      tiles.forEach((t, i) => { const rgi = t.pop(); t.push(dropped.includes(comp[i]) ? -1 : grp[comp[i]], rgi); });
      for (let i = tiles.length - 1; i >= 0; i--) if (tiles[i][GI] < 0) tiles.splice(i, 1); }
    // r22: the fine mesh, about ten times as many cells as tiles. Each cell shows the nearest place,
    // measured against that place's own size (a large municipality reaches further than a small one), so the cells follow
    // the real pattern of places. A cell shows that place's own figures; nothing is interpolated or estimated.
    const FINE = (() => {
      const S3 = Math.sqrt(3), tkey = new Map(tiles.map((t, i) => [t[0] + ',' + t[1], i])), grpOf = new Array(recs.length).fill(-1);
      for (const [k, o] of B.m) { const ti = tkey.get(k); if (ti != null) for (const i of o.i) grpOf[i] = tiles[ti][GI]; }
      const target = Math.min(32000, Math.max(1200, tiles.length * 20));   // r30 (owner: "2x as many tiles")
      const IDX = new Map(recs.map((r, i) => [r, i]));
      // distance to the nearest other place: where areas are not published (or places are sparse) a place reaches part-way to its neighbours
      const NN = new Float64Array(recs.length).fill(Infinity); { const g = B.s * 2, grid = new Map(); B.P.forEach(([x, y], i) => { const k = Math.floor(x / g) + ',' + Math.floor(y / g); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
        B.P.forEach(([x, y], i) => { const gx = Math.floor(x / g), gy = Math.floor(y / g); for (let ring = 1; ring <= 12 && NN[i] === Infinity; ring++) for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) { const L = grid.get((gx + a) + ',' + (gy + b)); if (L) for (const j of L) if (j !== i) NN[i] = Math.min(NN[i], Math.hypot(B.P[j][0] - x, B.P[j][1] - y)); } }); }
      const reach = (r, sf) => { const i = IDX.get(r), nn = fin(NN[i]) ? NN[i] : sf * 3, ar = fin(r.area_km2) && r.area_km2 > 0 ? Math.sqrt(r.area_km2 / Math.PI) / 111.2 * 1.3 : 0; return Math.min(60 / 111.2, Math.max(sf * 0.9, ar, nn * (ar ? 0.55 : 0.8))); };   // r37: a place reaches at most 60 km (was 150 km): one town no longer paints a 300 km hexagon

      const run = (sf) => { const cells = new Map();
        for (let i = 0; i < recs.length; i++) { const r = recs[i]; if (grpOf[i] < 0) continue; if (cells.size > target * 4) return null; const [x, y] = B.P[i], rad = reach(r, sf), qc = Math.round((S3 / 3 * x - y / 3) / sf), rc = Math.round((2 / 3 * y) / sf), n = Math.ceil(rad / sf / 0.86) + 1;
          for (let dr = -n; dr <= n; dr++) for (let dq = -n; dq <= n; dq++) { const q = qc + dq, rr = rc + dr, cx = sf * S3 * (q + rr / 2), cy = sf * 1.5 * rr, w = Math.hypot(cx - x, cy - y) / rad; if (w > 1) continue; if ((dq || dr) && !inCountries(cx / B.kx, cy, MEMB)) continue; const k = q + ',' + rr, e = cells.get(k); if (!e || w < e[1]) cells.set(k, [i, w, q, rr]); } }
        return cells; };
      let sf = B.s / Math.sqrt(20); { let A = 0; recs.forEach((r, i) => { if (grpOf[i] >= 0) A += Math.PI * reach(r, sf) ** 2; }); sf = Math.max(sf, Math.sqrt(A / (2.598 * target * 1.6))); }
      let cells = run(sf);
      for (let it = 0; it < 6 && (!cells || cells.size > target * 1.15); it++) { sf *= cells ? Math.sqrt(cells.size / target) : 1.8; cells = run(sf); }
      // gaps inside the land (between the reach of neighbouring places) join the place most of their neighbours belong to
      { const ND = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
        for (const need of [5, 4, 4, 3, 3]) { const add = [];
          const seen = new Set(); for (const [, c] of cells) for (const [a, b] of ND) { const q = c[2] + a, rr = c[3] + b, k = q + ',' + rr; if (cells.has(k) || seen.has(k)) continue; seen.add(k);
            const cnt = new Map(); let n = 0; for (const [a2, b2] of ND) { const e = cells.get((q + a2) + ',' + (rr + b2)); if (e) { n++; cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); } }
            if (n >= need) add.push([k, [[...cnt].sort((x, y) => y[1] - x[1])[0][0], 2, q, rr]]); }
          for (const [k, v] of add) cells.set(k, v); } }
      // larger enclosed gaps (no place reaches them) are land, not water, unless a lake lies there (Natural Earth lakes)
      { const ND = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]; let q0 = Infinity, q1 = -Infinity, r0 = Infinity, r1 = -Infinity;
        for (const [, c] of cells) { q0 = Math.min(q0, c[2]); q1 = Math.max(q1, c[2]); r0 = Math.min(r0, c[3]); r1 = Math.max(r1, c[3]); }
        const seen = new Set(), S3b = Math.sqrt(3);
        for (const [, c] of [...cells]) for (const [a, b] of ND) { const sq = c[2] + a, sr = c[3] + b, sk0 = sq + ',' + sr; if (cells.has(sk0) || seen.has(sk0)) continue;
          const comp = [], st = [[sq, sr]]; let open = false; seen.add(sk0);
          while (st.length && comp.length <= 60000) { const [q, r] = st.pop(); comp.push([q, r]); if (q <= q0 - 1 || q >= q1 + 1 || r <= r0 || r >= r1) { open = true; }
            for (const [a2, b2] of ND) { const qn = q + a2, rn = r + b2; if (qn < q0 - 2 || qn > q1 + 2 || rn < r0 - 1 || rn > r1 + 1) { open = true; continue; } const k2 = qn + ',' + rn; if (!cells.has(k2) && !seen.has(k2)) { seen.add(k2); st.push([qn, rn]); } } }   // r38: never walk outside the frame (the set stays bounded)
          if (open || comp.length > 60000) continue;
          const dry = comp.filter(([q, r]) => !inLake(sf * S3b * (q + r / 2) / B.kx, sf * 1.5 * r) && inLand(sf * S3b * (q + r / 2) / B.kx, sf * 1.5 * r) && inCountries(sf * S3b * (q + r / 2) / B.kx, sf * 1.5 * r, MEMB));   // r42: never fill sea or a neighbour's land
          /* r38 (owner: "never these holes again"): an enclosed gap of any size is filled outward from its rim at the same speed
             from every side (a breadth-first Voronoi), so each cell takes the place nearest along the map and no streaks form */
          const want = new Set(dry.map(([q, r]) => q + ',' + r)), Q = [];
          for (const [q, r] of dry) for (const [a2, b2] of ND) { const e = cells.get((q + a2) + ',' + (r + b2)); if (e && !want.has((q + a2) + ',' + (r + b2))) { Q.push([q, r, e[0]]); break; } }
          for (let h = 0; h < Q.length; h++) { const [q, r, o] = Q[h], k = q + ',' + r; if (!want.has(k)) continue; want.delete(k); cells.set(k, [o, 3, q, r]);
            for (const [a2, b2] of ND) { const k2 = (q + a2) + ',' + (r + b2); if (want.has(k2)) Q.push([q + a2, r + b2, o]); } } } }
      /* r38 (owner: "not so much empty shit areas", California and Nevada; "never these holes again", Moscow-St Petersburg-Kazan):
         every land cell inside the frame that no place reaches yet is given to the NEAREST place by plain distance. That is a
         Voronoi split, so a lone town gets a natural polygon (no 300 km hexagon, no streak of one town spread along a valley),
         and the country has no holes. Lakes stay water; the country-border and sea steps below remove anything outside the
         country, so the neighbours' land stays plain hatched ground. FILL_KM is only a safety bound. */
      { const FILL = FILL_KM / 111.2, S3e = Math.sqrt(3), g = Math.max(sf * 4, 0.1), grid = new Map();   // places in a grid; rings grow until the nearest is certain
        for (let i = 0; i < recs.length; i++) { if (grpOf[i] < 0) continue; const [x, y] = B.P[i], k = Math.floor(x / g) + ',' + Math.floor(y / g); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
        let q0 = Infinity, q1 = -Infinity, r0 = Infinity, r1 = -Infinity; for (const [, c] of cells) { const xq = c[2] + c[3] / 2; q0 = Math.min(q0, xq); q1 = Math.max(q1, xq); r0 = Math.min(r0, c[3]); r1 = Math.max(r1, c[3]); }
        const pad = 3, add = [], RMAX = Math.ceil(FILL / g);
        if ((q1 - q0 + 2 * pad) * (r1 - r0 + 2 * pad) < 6e5) for (let rr = r0 - pad; rr <= r1 + pad; rr++) for (let q = Math.floor(q0 - pad - rr / 2); q <= Math.ceil(q1 + pad - rr / 2); q++) { const k = q + ',' + rr; if (cells.has(k)) continue;
          const cx = sf * S3e * (q + rr / 2), cy = sf * 1.5 * rr, lon = cx / B.kx, lat = cy; if (!inLand(lon, lat) || inLake(lon, lat) || !inCountries(lon, lat, MEMB)) continue;
          const gx = Math.floor(cx / g), gy = Math.floor(cy / g); let bi = -1, bd = FILL;
          for (let ring = 0; ring <= RMAX; ring++) { if (bi >= 0 && bd < (ring - 1) * g) break;
            const look = (a, b) => { const L = grid.get((gx + a) + ',' + (gy + b)); if (L) for (const i of L) { const d = Math.hypot(B.P[i][0] - cx, B.P[i][1] - cy); if (d < bd) { bd = d; bi = i; } } };
            if (!ring) look(0, 0); else { for (let a = -ring; a <= ring; a++) { look(a, -ring); look(a, ring); } for (let b = 1 - ring; b < ring; b++) { look(-ring, b); look(ring, b); } } }
          if (bi >= 0) add.push([k, [bi, 4, q, rr]]); }
        for (const [k, v] of add) cells.set(k, v);
        if (add.length) console.log('  fill: ' + add.length + ' land cells given to their nearest place'); }
      // r26 (owner: "settlements in the water", Baltic coast): cells whose centre lies in the sea are not drawn, unless a place stands in it
      { const S3c = Math.sqrt(3), home = new Set(); recs.forEach((r, i) => { if (grpOf[i] < 0) return; const [x, y] = B.P[i]; let fq = (S3c / 3 * x - y / 3) / sf, fr = (2 / 3 * y) / sf, fs3 = -fq - fr, rq = Math.round(fq), rr = Math.round(fr), rs = Math.round(fs3); const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs - fs3); if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; home.add(rq + ',' + rr); });
        const per = new Map(); for (const [, c] of cells) per.set(c[0], (per.get(c[0]) || 0) + 1);
        let cut = 0; for (const [k, c] of [...cells]) { if (home.has(k) || per.get(c[0]) <= 1) continue; if (landShare(sf * S3c * (c[2] + c[3] / 2), sf * 1.5 * c[3], sf, (x, y) => [x / B.kx, y]) < 3 / 7) { cells.delete(k); per.set(c[0], per.get(c[0]) - 1); cut++; } }
        if (cut) console.log('  coast: ' + cut + ' sea cells left out'); }
      { const S3d = Math.sqrt(3), ptsOf = (f) => recs.filter((r, i) => grpOf[i] >= 0 && f(r)).map((r) => [r.lon, r.lat]).filter(([a, b]) => fin(a) && fin(b)), own = G ? (() => { const T = G.members.map((m) => ownCountry(ptsOf((r) => String(r.id).slice(0, 2) === m || r.country === m))).filter(Boolean); return T.length ? (lon, lat) => T.some((t) => t(lon, lat)) : null; })() : ownCountry(ptsOf(() => true));   /* r32 (owner: Balkans map, Albania and North Macedonia as scattered dots): in a group each member keeps its own country polygons; a small member no longer falls under the 3% vote */
        if (own) { const home2 = new Set(); recs.forEach((r, i) => { if (grpOf[i] < 0) return; const [x, y] = B.P[i]; home2.add(Math.round((S3d / 3 * x - y / 3) / sf) + ',' + Math.round((2 / 3 * y) / sf)); });
          let out = 0; for (const [k, c] of [...cells]) { if (home2.has(k)) continue; const cx = sf * S3d * (c[2] + c[3] / 2), cy = sf * 1.5 * c[3]; let hit = false;
            for (let a2 = -1; a2 < 6 && !hit; a2++) { const ang = a2 < 0 ? 0 : Math.PI / 6 + a2 * Math.PI / 3, d = a2 < 0 ? 0 : sf * 0.62; if (own((cx + Math.cos(ang) * d) / B.kx, cy + Math.sin(ang) * d)) hit = true; }
            if (!hit) { cells.delete(k); out++; } }
          if (out) console.log('  border: ' + out + ' cells outside the country left out'); } }
      // NZ13-01: the complete roster of every place is built first and is what search, filters, ranks, look-alikes, catchments and
      // exports use; the mesh only refers to it (fi: roster index of each drawn place). Drawing choices never remove a place from analysis.
      /* r25 (evidence view): what stands behind each measure of each place, read from the engine's own provenance of the
         category: L = every input recorded as municipal, U = geographic support not recorded for its inputs (never shown as municipal),
         P = some inputs from a region or the whole country, B = every input from a region or the whole country, E = contains an estimate or proxy, M = a model or derived score with no direct input, '-' = no score. */
      CATS.forEach((k) => { EVP[k] = { y0: 9999, y1: 0, src: new Map(), n: { L: 0, U: 0, P: 0, B: 0, E: 0, M: 0, '-': 0 } }; });
      const evc = (r, k, v) => { let code; if (!fin(v)) code = '-'; else { let pv = null; try { pv = engine.categoryProvenance(r, k, null); } catch (e) { pv = null; }
          if (!pv || pv.kind === 'derived-model' || !pv.inputs || !pv.inputs.length) code = 'M';
          else { code = pv.kind === 'contains-estimates' || pv.kind === 'proxy' ? 'E' : pv.inputs.every((x) => x.support === 'local') ? 'L' : pv.inputs.every((x) => x.support === 'regional' || x.support === 'national') ? 'B' : pv.inputs.some((x) => x.support === 'regional' || x.support === 'national') ? 'P' : 'U';
            const ep = EVP[k]; for (const x of pv.inputs) { for (const y of String(x.period || '').match(/(19|20)\d\d/g) || []) { const n = +y; if (n < ep.y0) ep.y0 = n; if (n > ep.y1) ep.y1 = n; } if (x.sourceName) { const sn = String(x.sourceName).replace(/ \(as above\)$/, ''); ep.src.set(sn, (ep.src.get(sn) || 0) + 1); } } } }
        EVP[k].n[code]++; return code; };
      const entry = (i) => { const r = recs[i], x = r.x || {}, fr = r.factorRaw || {}, sh = fin(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km, cat = catOf(r), gr = fr.common_population_growth_5y, pop = r.popNow || r.population || 0; return [String(r.name).slice(0, 40), pop, terrainOf(fin(x.alt) ? x.alt : null, sh, x.kg, fin(x.lake_km) && x.lake_km < 1.5, fin(r.density) ? r.density : (fin(r.area_km2) && r.area_km2 > 0 ? pop / r.area_km2 : null)), fin(x.alt) ? Math.round(x.alt) : null, fin(r.density) ? Math.round(r.density) : (fin(r.area_km2) && r.area_km2 > 0 ? Math.round(pop / r.area_km2) : -1), fin(gr) && Math.abs(gr) < 40 ? Math.round(gr * 10) / 10 : null, String(x.kg || '').slice(0, 1), Math.round(B.P[i][0] / B.s * 100) / 100, Math.round(B.P[i][1] / B.s * 100) / 100, RG.of(r), grpOf[i], PAGES[r.id] ? (PAGES[r.id] === '/places/' + c.cc.toLowerCase() + '/' + encodeURIComponent(String(r.oid)) + '/' ? String(r.oid) : PAGES[r.id]) : 0, ...CATS.map((k) => fin(cat[k]) ? Math.round(cat[k]) : -1), String(r.oid), CATS.map((k) => evc(r, k, cat[k])).join(''), fin(r.lat) ? Math.round(r.lat * 1e4) / 1e4 : null, fin(r.lon) ? Math.round(r.lon * 1e4) / 1e4 : null]; };   // NZ15-01: true latitude and longitude, for distances (drawing coordinates are for drawing only)   // r24: the place's own id, for the shortlist; r25: then one evidence letter per measure
      /* r32 (owner: neighbouring countries were drawn as sea): land around the country that is not its own (Czechia beside
         Saxony, Bosnia inside the Balkans group) is sent as plain land cells without data, so the sea only shows where there is sea */
      /* r32 (owner: "london is not really on the hex map"): where places are small and close together (the London boroughs, many
         English towns) a larger neighbour could take every cell, so the place was not drawn at all. Each place now keeps at least
         the cell it stands in, taken from a neighbour that keeps others; failing that, the nearest free or shareable cell around it. */
      { const S3e = Math.sqrt(3), per = new Map(); for (const [, c] of cells) per.set(c[0], (per.get(c[0]) || 0) + 1);
        const hexOf = (x, y) => { const fq = (S3e / 3 * x - y / 3) / sf, fr = (2 / 3 * y) / sf, fs = -fq - fr; let rq = Math.round(fq), rr = Math.round(fr); const rs = Math.round(fs), dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs - fs); if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; return [rq, rr]; };
        const ring = [[0, 0], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1], [2, 0], [2, -1], [2, -2], [1, -2], [0, -2], [-1, -1], [-2, 0], [-2, 1], [-2, 2], [-1, 2], [0, 2], [1, 1]];
        const order = recs.map((r, i) => i).filter((i) => grpOf[i] >= 0 && !per.get(i)).sort((a, b) => (recs[b].popNow || recs[b].population || 0) - (recs[a].popNow || recs[a].population || 0));
        let fixed = 0; for (const i of order) { const [hq, hr] = hexOf(B.P[i][0], B.P[i][1]);
          for (const [a, b] of ring) { const q = hq + a, rr = hr + b, k = q + ',' + rr, e = cells.get(k); if (e && (per.get(e[0]) || 0) <= 1) continue; if (e) per.set(e[0], per.get(e[0]) - 1); cells.set(k, [i, 0, q, rr]); per.set(i, 1); fixed++; break; } }
        if (fixed) console.log('  small places given their own cell: ' + fixed); }
      const ghost = (() => { let X0 = Infinity, X1 = -Infinity, r0 = Infinity, r1 = -Infinity; for (const [, c] of cells) { const xq = c[2] + c[3] / 2; X0 = Math.min(X0, xq); X1 = Math.max(X1, xq); r0 = Math.min(r0, c[3]); r1 = Math.max(r1, c[3]); }
        if (!isFinite(X0)) return []; const mx = Math.max(8, Math.round((X1 - X0) * 0.14)), mr = Math.max(8, Math.round((r1 - r0) * 0.14)), S3g = Math.sqrt(3), out = [];
        for (let rr = r0 - mr; rr <= r1 + mr; rr++) { const row = [rr]; let run = 0, start = null, last = null;
          const flush = () => { if (run) { row.push(last == null ? start : start - last, run); last = start + run; } run = 0; start = null; };
          for (let q = Math.floor(X0 - mx - rr / 2); q <= Math.ceil(X1 + mx - rr / 2); q++) { const land = !cells.has(q + ',' + rr) && (() => { const x = sf * S3g * (q + rr / 2), y = sf * 1.5 * rr, lon = x / B.kx; return inLand(lon, y) && !inLake(lon, y); })();
            if (land) { if (!run) start = q; run++; } else flush(); }
          flush(); if (row.length > 1) out.push(row); }
        return out; })();
      const ROSTER = recs.map((_, i) => entry(i));
      const pal = new Map(), PL = [], FI = [];
      const rows = new Map(); for (const [, [i, , q, rr]] of cells) { if (!pal.has(i)) { pal.set(i, PL.length); PL.push(ROSTER[i]); FI.push(i); }
        let row = rows.get(rr); if (!row) rows.set(rr, row = []); row.push([q, pal.get(i)]); }
      const enc = [...rows.keys()].sort((a, b) => a - b).map((rr) => { const c = rows.get(rr).sort((a, b) => a[0] - b[0]), out = [rr, c[0][0]]; let q = c[0][0]; for (const [cq, pi] of c) { if (cq > q) out.push(-(cq - q)); out.push(pi); q = cq + 1; } return out; });
      // r23: roads drawn only over the country's own mainland cells, in the page's map units (one unit = one tile step)
      const onLand = (x, y) => { const e = cells.get(Math.round((S3 / 3 * x - y / 3) / sf) + ',' + Math.round((2 / 3 * y) / sf)); return !!e && grpOf[e[0]] === 0; };
      const roads = []; { const [bx0, by0, bx1, by1] = B.bbox, q2 = (v) => Math.round(v / B.s * 100) / 100;
        for (const l of roadsIn(bx0 / B.kx - 0.5, by0 - 0.5, bx1 / B.kx + 0.5, by1 + 0.5)) { let run = [];
          const flush = () => { if (run.length >= 4) roads.push([l[0], ...run]); run = []; };
          for (let j = 1; j + 1 < l.length; j += 2) { const x = l[j] * B.kx, y = l[j + 1]; if (onLand(x, y)) run.push(q2(x), q2(y)); else flush(); }
          flush(); } }
      // r24: railways the same way as the roads, and the points of interest that lie on the country's own cells
      const rail = []; { const [bx0, by0, bx1, by1] = B.bbox, q2 = (v) => Math.round(v / B.s * 100) / 100;
        for (const l of railIn(bx0 / B.kx - 0.5, by0 - 0.5, bx1 / B.kx + 0.5, by1 + 0.5)) { let run = [];
          const flush = () => { if (run.length >= 4) rail.push([l[0], ...run]); run = []; };
          for (let j = 1; j + 1 < l.length; j += 2) { const x = l[j] * B.kx, y = l[j + 1]; if (onLand(x, y)) run.push(q2(x), q2(y)); else flush(); }
          flush(); } }
      // r27 (beauty): lakes (Natural Earth 1:10m, with the 1:10m Europe supplement; r28) drawn as water over the cells, and rivers (Natural Earth 1:50m, as on the world map)
      const lakes = [], rivers = []; { const [bx0, by0, bx1, by1] = B.bbox, q2 = (v) => Math.round(v / B.s * 100) / 100, lx0 = bx0 / B.kx - 0.2, lx1 = bx1 / B.kx + 0.2;
        inLake(0, 0); for (const L of LAKES) { if (L.x1 < lx0 || L.x0 > lx1 || L.y1 < by0 - 0.2 || L.y0 > by1 + 0.2) continue; if (!L.r.some(([lo, la]) => onLand(lo * B.kx, la))) continue; lakes.push(L.r.flatMap(([lo, la]) => [q2(lo * B.kx), q2(la)])); }
        const um = (y) => (Math.atan(Math.exp(y * Math.PI / 180 / 1.25)) - Math.PI / 4) / 0.4 * 180 / Math.PI;
        for (const rv of (poiSources().WG.rivers || [])) { let run = []; const flush = () => { if (run.length >= 4) rivers.push([rv[0], ...run]); run = []; };
          for (let j = 1; j + 1 < rv.length; j += 2) { const lo = rv[j], la = um(rv[j + 1]); if (lo < lx0 || lo > lx1 || la < by0 - 0.2 || la > by1 + 0.2) { flush(); continue; } const x = lo * B.kx; if (onLand(x, la)) run.push(q2(x), q2(la)); else flush(); } flush(); } }
      const GHOSTOK = ghost.length > 0, MB = [Infinity, -Infinity, Infinity, -Infinity]; for (const [, c] of cells) if (grpOf[c[0]] === 0) { const cx = sf * S3 * (c[2] + c[3] / 2), cy = sf * 1.5 * c[3]; if (cx < MB[0]) MB[0] = cx; if (cx > MB[1]) MB[1] = cx; if (cy < MB[2]) MB[2] = cy; if (cy > MB[3]) MB[3] = cy; }
      const inCells = (lon, lat) => { const x = lon * B.kx, y = lat, q = Math.round((S3 / 3 * x - y / 3) / sf), r0 = Math.round((2 / 3 * y) / sf); for (const [a, b] of [[0, 0], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) { const e = cells.get((q + a) + ',' + (r0 + b)); if (e && grpOf[e[0]] === 0) return true; } return GHOSTOK && lon * B.kx >= MB[0] && lon * B.kx <= MB[1] && lat >= MB[2] && lat <= MB[3] && inLand(lon, lat) && !inLake(lon, lat); };   // r37: plain land without places counts too (the Jungfrau, high Alps), on maps that draw such land   // the mainland map (insets are drawn apart), or right beside its coast
      const PS = poiSources(), q3 = (v) => Math.round(v / B.s * 1000) / 1000, PLB = [], plb = (t) => { let i = PLB.indexOf(t); if (i < 0) { i = PLB.length; PLB.push(t); } return i; };
      const whs = PS.whs.filter((w) => (!PS.wcc[w.id] || !PS.wcc[w.id].length || PS.wcc[w.id].some((x) => inC(x))) && inCells(w.lon, w.lat)).map((w) => [w.id, w.name, w.cat, q3(w.lon * B.kx), q3(w.lat), w.year]);
      const poi = PS.pts.filter((x) => (!x.cc || inC(x.cc)) && inCells(x.lon, x.lat)).map((x) => [x.k, x.name, q3(x.lon * B.kx), q3(x.lat), plb(x.label), x.detail]);
      return { f: Math.round(sf / B.s * 1e5) / 1e5, n: cells.size, rows: enc, ghost, pl: PL, fi: FI, nall: ROSTER.length, rail, whs, poi, fk: FK, plb: PLB, roster: ROSTER, roads, lakes, rivers };
    })();
    const big = recs.slice().sort((a, b) => (b.popNow || b.population || 0) - (a.popNow || a.population || 0)).slice(0, 18);
    // r21: 60 largest places with their scores, for the city markers (first 18) and the daily games
    const GC = ['family', 'jobs', 'affordability', 'safety', 'health', 'environment'];
    const pool = recs.slice().sort((a, b) => (b.popNow || b.population || 0) - (a.popNow || a.population || 0)).slice(0, 60);
    /* r32: a metropolitan area that is not itself a place (Greater London is 33 boroughs) gets one banner with its combined residents */
    const MET = new Map(); for (const r of recs) { const m = r.x && r.x.metro; if (!m || !fin(r.lat) || !fin(r.lon)) continue; const p = r.popNow || r.population || 0, o = MET.get(m) || { n: 0, p: 0, x: 0, y: 0, top: r }; o.n++; o.p += p; o.x += r.lon * p; o.y += r.lat * p; if (p > (o.top.popNow || o.top.population || 0)) o.top = r; MET.set(m, o); }
    const names = new Set(recs.map((r) => String(r.name).toLowerCase())), metroBan = [...MET].filter(([m, o]) => o.n >= 5 && o.p > 0 && !names.has(m.toLowerCase()) && o.p > 2.5 * (o.top.popNow || o.top.population || 0)).map(([m, o]) => [m, Math.round(o.x / o.p * B.kx * 1e4) / 1e4, Math.round(o.y / o.p * 1e4) / 1e4, o.p, null]);
    const cities = pool.map((r) => { let cat = {}; try { cat = engine.categories(r); } catch (e) {} return [r.name, Math.round(r.lon * B.kx * 1e4) / 1e4, Math.round(r.lat * 1e4) / 1e4, r.popNow || r.population || 0, PAGES[r.id] || null, ...GC.map((k) => fin(cat[k]) ? Math.round(cat[k]) : -1), RG.of(r)]; });
    for (const m of metroBan) cities.push([...m, ...GC.map(() => -1), -1]); cities.sort((a, b) => b[3] - a[3]);
    const totPop = recs.reduce((a, r) => a + (r.popNow || r.population || 0), 0);
    // wonders: records that stand out on this map (each a real place with its own page)
    const by = (f, ok = () => true) => recs.filter((r) => ok(r) && fin(f(r))).sort((a, b) => f(b) - f(a))[0];
    const altOf = (r) => (r.x || {}).alt, grOf = (r) => (r.factorRaw || {}).common_population_growth_5y;
    const W = [];
    const hi = by(altOf); if (hi && altOf(hi) > 0) W.push(['Highest place', hi, fmtInt(altOf(hi)) + ' m above sea level']);
    W.push(['Largest place', big[0], fmtInt(big[0].popNow || big[0].population) + ' residents']);
    const fast = by(grOf, (r) => (r.popNow || r.population) >= 5000 && Math.abs(grOf(r)) < 40); if (fast && grOf(fast) > 0) W.push(['Fastest growing (5,000+ residents)', fast, '+' + fmt(grOf(fast), 1) + '% in about five years']);
    const fam = by((r) => { try { return engine.categories(r).family; } catch (e) { return NaN; } }, (r) => (r.popNow || r.population) >= 5000); if (fam) W.push(['Strongest for families (5,000+ residents)', fam, 'family score ' + Math.round(engine.categories(fam).family)]);
    const dense = by((r) => r.density, (r) => (r.popNow || r.population) >= 2000); if (dense) W.push(['Most densely settled', dense, fmtInt(dense.density) + ' people per km²']);
    // national sheet
    const nv = (NAT.countries[c.cc] || {}).values || {}, v = (k) => nv[k] && fin(nv[k][0]) ? nv[k] : null;
    const hd = J('data/h/' + c.cc + '.json'), railKm = hd && (hd.series || []).find((s) => s.id === 'rail_km');
    const sheet = [
      ['people', 'Residents in its places', fmtInt(totPop), 'Nestlyzer place data'],
      ['places', 'Places on the map', fmtInt(recs.length), 'municipalities and districts'],
      v('gni_pc_ppp') && ['coin', 'Income per person', '$' + fmtInt(Math.round(v('gni_pc_ppp')[0])) + ' PPP', 'World Bank, ' + v('gni_pc_ppp')[1]],
      fin(DEBT.values[c.cc]) && ['scroll', 'Government debt', fmt(DEBT.values[c.cc], 0) + '% of GDP', (DEBT.by || {})[c.cc] === 'eurostat' ? 'Eurostat, 2025' : 'World Bank, latest year'],
      (() => { const P = (J('build/source/rail_punctuality.json') || { rows: [] }).rows.filter((r) => r.cc === c.cc).sort((a, b) => b.year - a.year)[0]; return P && ['rail', 'Trains on time', fmt(P.pct, 1) + '%', P.who + ', ' + P.year + ' (' + P.rule + ')']; })(),
      railKm && railKm.y.length && ['rail', 'Railway lines', fmtInt(railKm.y[railKm.y.length - 1][1]) + ' km', 'World Bank, ' + railKm.y[railKm.y.length - 1][0]],
      v('life_expectancy') && ['heart', 'Life expectancy', fmt(v('life_expectancy')[0], 1) + ' years', 'World Bank, ' + v('life_expectancy')[1]],
      v('renewable_power') && ['leaf', 'Renewable power', fmt(v('renewable_power')[0], 0) + '% of electricity', 'World Bank, ' + v('renewable_power')[1]],
      v('broadband') && ['wifi', 'Fixed broadband', fmt(v('broadband')[0], 0) + ' per 100 people', 'World Bank, ' + v('broadband')[1]],
      v('unemployment') && ['tools', 'Unemployment', fmt(v('unemployment')[0], 1) + '%', 'World Bank, ' + v('unemployment')[1]],
      v('homicide') && ['shield', 'Homicides', fmt(v('homicide')[0], 1) + ' per 100,000', 'World Bank, ' + v('homicide')[1]],
    ].filter(Boolean);
    const has = (k) => k === 'terrain' || (k === 'people' ? tiles.some((t) => t[6] > 0) : k === 'growth' ? tiles.some((t) => t[7] != null) : tiles.some((t) => t[8 + CATS.indexOf(k)] >= 0));
    if (!G) WORLD.cities.push(...big.slice(0, 10).map((r) => [r.name, r.lon, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * r.lat * Math.PI / 180)) * 180 / Math.PI, r.popNow || r.population || 0, PAGES[r.id] || null]));
    for (const r of (G ? [] : recs)) if (fin(r.lat) && fin(r.lon)) { const key = Math.floor(r.lon / 10) + '_' + Math.floor(r.lat / 10); (NEAR[key] = NEAR[key] || []).push([String(r.name).slice(0, 40), Math.round(r.lat * 1e4) / 1e4, Math.round(r.lon * 1e4) / 1e4, ci, String(r.oid), r.popNow || r.population || 0]); }
    if (!G) WORLD.info[ci] = { href: '/' + cslug(c.cc) + '/atlas/', n: recs.length, pop: totPop, v: { income: v('gni_pc_ppp') ? v('gni_pc_ppp')[0] : null, debt: fin(DEBT.values[c.cc]) ? DEBT.values[c.cc] : null, life: v('life_expectancy') ? v('life_expectancy')[0] : null, renew: v('renewable_power') ? v('renewable_power')[0] : null, broadband: v('broadband') ? v('broadband')[0] : null, unemp: v('unemployment') ? v('unemployment')[0] : null, homicide: v('homicide') ? v('homicide')[0] : null } };
    // NZ12-02: region figures come straight from the records of each region, never from the drawing grid
    const RST = RG.names.map(() => ({ pop: 0, n: 0, s: CATS.map(() => [0, 0]) }));
    recs.forEach((r) => { const o = RST[RG.of(r)]; if (!o) return; const pop = r.popNow || r.population || 0; o.pop += pop; o.n++; const cat = catOf(r); CATS.forEach((k, j) => { if (fin(cat[k])) { o.s[j][0] += cat[k] * pop; o.s[j][1] += pop; } }); });
    const rstat = RST.map((o) => [Math.round(o.pop), o.n, ...o.s.map(([a, b]) => b > 0 ? Math.round(a / b * 10) / 10 : -1)]);
    const FINEPAGE = Object.assign({}, FINE); delete FINEPAGE.roster;
    const data = { regions: RG.names, cc: c.cc, name: c.name, s: B.s, kx: B.kx, gc: GC, shown: Math.min(18, cities.length), ni: NI, layers: LAYERS.filter((l) => has(l[0])).map((l) => [l[0], l[1], l[2]]), cats: CATS, tiles, cities, fine: FINEPAGE, rstat, atl: countries.filter((x) => (x.n || 0) >= 3).map((x) => [x.cc, x.name, '/' + cslug(x.cc) + '/atlas/']).sort((a, b) => a[1].localeCompare(b[1])), evp: Object.fromEntries(CATS.map((k) => { const e = EVP[k]; return [k, { y: e.y1 ? (e.y0 === e.y1 ? String(e.y1) : e.y0 + '\u2013' + e.y1) : '', src: [...e.src.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]), n: e.n }]; })) };
    if (G) { data.members = G.members; const RI = 12 + CATS.length; FINE.roster.forEach((e, i) => { if (recs[i]) e[RI] = recs[i].id; }); }   // group rosters carry full place ids (CC:oid)
    const slug = G ? '' : cslug(c.cc), p = G ? '/atlas/groups/' + G.id + '/' : '/' + slug + '/atlas/';
    data.fine.rsrc = gzw(p.replace(/^\//, ''), 'places.json.gz', { v: 1, cc: c.cc, n: FINE.roster.length, rows: FINE.roster }); // the complete roster
    if (G) { GROUP_OUT[G.id] = { name: c.name, members: G.members, n: recs.length, data: gzw(p.replace(/^\//, ''), 'data.json.gz', data) }; return; }
    // crawlable text: what the map shows, in figures
    const bestPlace = (k) => recs.filter((r) => (r.popNow || r.population || 0) >= 5000 && fin(catOf(r)[k])).sort((a, b) => catOf(b)[k] - catOf(a)[k])[0];
    const bf = bestPlace('family'), bj = bestPlace('jobs'), ba = bestPlace('affordability'), TN17 = (r) => r.name;
    const intro = `${NP} in ${fmtInt(FINE.n)} map cells, home to ${fmtInt(totPop)} people. Among places of 5,000 residents or more, `
      + [bf && `${TN17(bf)} scores highest for families`, bj && `${TN17(bj)} for jobs`, ba && `${TN17(ba)} for costs`].filter(Boolean).join(', ') + '. Switch the map to any measure below, tap a cell for its place, or filter, compare and search.';
    const ico = (n) => `<svg class="at-i" viewBox="0 0 24 24" aria-hidden="true"><use href="#at-${n}"/></svg>`;
    const SYM = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="at-people" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2" fill="currentColor"/><circle cx="16.5" cy="9" r="2.6" fill="currentColor" opacity=".7"/><path d="M3 19c0-3.5 2.7-6 6-6s6 2.5 6 6zM13.5 19c.3-2.6 1.6-4.4 3.5-4.9 2.4.3 4 2.2 4 4.9z" fill="currentColor"/></symbol>
<symbol id="at-places" viewBox="0 0 24 24"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="currentColor"/><circle cx="12" cy="10" r="2.6" fill="#fff"/></symbol>
<symbol id="at-coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M12 6.5v11M15 9c-.6-1-1.7-1.5-3-1.5-1.8 0-3 .9-3 2.2 0 3 6 1.5 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.2-1.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></symbol>
<symbol id="at-scroll" viewBox="0 0 24 24"><path d="M6 3h11a3 3 0 0 1 0 6h-1v9a3 3 0 0 1-3 3H6a3 3 0 0 1 0-6h1V6a3 3 0 0 1-1-3z" fill="currentColor"/><path d="M9.5 8.5h4M9.5 12h4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></symbol>
<symbol id="at-rail" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="13" rx="3" fill="currentColor"/><rect x="8.3" y="5.6" width="7.4" height="4" rx="1" fill="#fff"/><path d="M8 21l2-4M16 21l-2-4M7 19h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="at-heart" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" fill="currentColor"/></symbol>
<symbol id="at-leaf" viewBox="0 0 24 24"><path d="M5 19C5 10 11 5 20 5c0 9-5 15-14 15z" fill="currentColor"/><path d="M5 19l8-8" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></symbol>
<symbol id="at-wifi" viewBox="0 0 24 24"><path d="M3 9.5a13 13 0 0 1 18 0M6.3 13a8.3 8.3 0 0 1 11.4 0M9.4 16.4a3.8 3.8 0 0 1 5.2 0" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="12" cy="19.4" r="1.6" fill="currentColor"/></symbol>
<symbol id="at-tools" viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="12" rx="2.5" fill="currentColor"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8" stroke="currentColor" stroke-width="2" fill="none"/></symbol>
<symbol id="at-shield" viewBox="0 0 24 24"><path d="M12 2.5l8 3v6.2c0 4.8-3.4 8.4-8 9.8-4.6-1.4-8-5-8-9.8V5.5z" fill="currentColor"/></symbol>
<symbol id="at-star" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" fill="currentColor"/></symbol>
</defs></svg>`;
    const layerBtns = LAYERS.filter((l) => has(l[0])).map((l, i) => `<button type="button" class="at-l" data-layer="${l[0]}" aria-pressed="${i === 0}" title="${esc(l[2])}">${esc(l[1])}</button>`).join('');
    // r24: what the map shows, as crawlable text with its sources: World Heritage with the nearest Nestlyzer place, the regions in
    // figures, the infrastructure layers and every source with its licence. Nothing here is estimated; distances are straight lines.
    const seoBlock = (() => {
      const PS = poiSources(), ids = new Set(FINE.whs.map((w) => w[0])), wl = PS.whs.filter((w) => ids.has(w.id)).sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
      const hk = (a1, o1, a2, o2) => { const r = Math.PI / 180, d = Math.sin((a2 - a1) * r / 2), e = Math.sin((o2 - o1) * r / 2); return 12742 * Math.asin(Math.min(1, Math.sqrt(d * d + Math.cos(a1 * r) * Math.cos(a2 * r) * e * e))); };
      const nearest = (lat, lon) => { let best = null, bd = Infinity; for (const r of recs) { if (!fin(r.lat) || !fin(r.lon) || Math.abs(r.lat - lat) > 1 || Math.abs(r.lon - lon) > 1.5) continue; const d = hk(lat, lon, r.lat, r.lon); if (d < bd) { bd = d; best = r; } } return best && bd <= 40 ? [best, bd] : null; };
      const CATN = { c: 'Cultural', n: 'Natural', m: 'Cultural and natural' };
      let h = '';
      if (wl.length) h += `<h2>UNESCO World Heritage in ${esc(c.name)}</h2><p>${fmtInt(wl.length)} World Heritage ${wl.length === 1 ? 'site lies' : 'sites lie'} on this map (reference positions on the country's own map cells; overseas areas outside the map are not listed). Each row names the Nestlyzer place whose centre lies nearest, as a straight line.</p><div class="at-tw"><table class="at-tab"><thead><tr><th>Site</th><th>Type</th><th class="num">Inscribed</th><th>Nearest Nestlyzer place</th></tr></thead><tbody>${wl.map((w) => { const n = nearest(w.lat, w.lon); return `<tr><td><a href="https://whc.unesco.org/en/list/${w.id}" rel="noopener">${esc(w.name)}</a></td><td>${CATN[w.cat] || 'Cultural'}</td><td class="num">${w.year}</td><td>${n ? (PAGES[n[0].id] ? `<a href="${PAGES[n[0].id]}">${esc(n[0].name)}</a>` : esc(n[0].name)) + ` <small>${Math.max(1, Math.round(n[1]))} km</small>` : '<small>none within 40 km</small>'}</td></tr>`; }).join('')}</tbody></table></div>`;
      const cnt = {}; FINE.poi.forEach((f) => { cnt[FK[f[0]]] = (cnt[FK[f[0]]] || 0) + 1; });
      const air = PS.pts.filter((x) => x.k === FK.indexOf('airport') && FINE.poi.some((f) => f[0] === x.k && f[1] === x.name)).sort((a, b) => (b.big ? 1 : 0) - (a.big ? 1 : 0) || a.name.localeCompare(b.name)).slice(0, 8).map((x) => x.name);
      const LBL = [['airport', 'airports with scheduled service', 'airport with scheduled service'], ['seaport', 'seaports', 'seaport'], ['terminal', 'inland terminals and dry ports', 'inland terminal or dry port'], ['zone', 'free and special economic zones', 'free or special economic zone'], ['nuclear', 'nuclear power stations', 'nuclear power station'], ['coal', 'coal power stations', 'coal power station'], ['chemical', 'chemical parks and refineries', 'chemical park or refinery'], ['learning', 'UNESCO Learning Cities', 'UNESCO Learning City']].filter((x) => cnt[x[0]]).map((x) => [x[0], cnt[x[0]] === 1 ? x[2] : x[1]]);
      if (LBL.length || FINE.rail.length || FINE.roads.length) h += `<h2>Infrastructure on the map</h2><p>The map layers for ${esc(c.name)} hold ${LBL.map((x) => fmtInt(cnt[x[0]]) + ' ' + x[1]).join(', ')}${FINE.roads.length ? ', the motorways, highways and main roads' : ''}${FINE.rail.length ? ' and the railway network' : ''}.${air.length ? ' Airports include ' + air.map(esc).join(', ') + '.' : ''} Each point is a reference position from its source, not a hazard, pollution or safety assessment, and distances on the map are straight lines, not travel times.</p>`;
      const rows = RG.names.map((n, i) => [n, RST[i]]).filter((x) => x[1].n > 0).sort((a, b) => b[1].pop - a[1].pop);
      if (rows.length > 1) h += `<h2>Regions of ${esc(c.name)} in figures</h2><div class="at-tw"><table class="at-tab"><thead><tr><th>Region</th><th class="num">Residents</th><th class="num">Places</th></tr></thead><tbody>${rows.map(([n, o]) => `<tr><td>${esc(n)}</td><td class="num">${fmtInt(o.pop)}</td><td class="num">${fmtInt(o.n)}</td></tr>`).join('')}</tbody></table></div><p class="small muted">Residents and places add up each region's own Nestlyzer records, not the map cells.</p>`;
      h += `<h2>Sources of this map</h2><ul class="at-src"><li><b>Places, residents and scores:</b> Nestlyzer's own records for ${NP} of ${esc(c.name)} from the national statistics listed on each place page; scores compare places within ${esc(c.name)} only.</li><li><b>World Heritage:</b> UNESCO World Heritage Centre, World Heritage List, CC BY-SA 3.0 IGO.</li><li><b>Roads and railways:</b> Natural Earth 1:10m roads and railroads, public domain.</li><li><b>Airports:</b> OurAirports, public domain (large and medium airports with scheduled service).</li><li><b>Power, industry, ports and zones:</b> ${esc([...new Set(PS.pts.filter((x) => FINE.poi.some((f) => f[0] === x.k && f[1] === x.name) && x.k !== FK.indexOf('airport')).map((x) => x.by).filter(Boolean))].slice(0, 6).join('; ') || 'the sources named in each card')}.</li><li><b>Internet exchanges and data centres:</b> exchange points by city from Wikipedia's list of internet exchange points by size (CC BY-SA 4.0), at the town position; data centres from Wikidata (CC0).</li><li><b>Map style:</b> climate groups of Beck et al. (2018), Köppen-Geiger maps at 1 km (CC BY 4.0), with altitude, coast and density; a stylised picture, not measured land cover.</li><li><b>National figures:</b> World Bank World Development Indicators (CC BY 4.0) </li></ul>`;
      return h;
    })();
    const body = `${SYM}<div class="at-wrap"><div class="at-head"><p class="at-kick">Country atlas</p><h1>${flagImg(c.cc, 30)} ${esc(c.name)} as a strategy map</h1><p class="lede">Every place of ${esc(c.name)} on one illustrated map: tap a cell for its place, choose a measure, add overlays.</p></div>
<div class="at-ui" id="at-ui"><div class="at-top"><span class="at-title">${flagImg(c.cc, 22)} ${esc(c.name.toUpperCase())}</span><ul class="at-yields">${sheet.map((s) => `<li title="${esc(s[1] + ' (' + s[3] + ')')}">${ico(s[0])}<b>${esc(s[2])}</b><span class="at-k">${esc(s[1])}</span></li>`).join('')}</ul></div>
<div class="at-main"><section class="at-stage" aria-label="Map of ${esc(c.name)}"><canvas id="at-canvas" role="img" tabindex="0" aria-label="Hexagon map of ${esc(c.name)}: ${fmtInt(FINE.n)} cells. Drag to move, scroll or pinch to zoom, tap a cell for its place. Keyboard: arrow keys move, plus and minus zoom, Enter opens the place in the middle of the map; every region is also listed under the Place tab."></canvas><div class="at-tip" id="at-tip" hidden></div>
<div class="at-zoom"><button type="button" data-zoom="1" aria-label="Zoom in">+</button><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="0" aria-label="Show the whole country">⤢</button></div></section>
<aside class="at-panel" id="at-panel" aria-live="polite"><canvas class="at-mini" id="at-mini" aria-label="Overview: tap to move the map there"></canvas><div id="at-home"><p class="at-pk">Country</p><h2>${esc(c.name)}</h2><p class="small">${fmtInt(totPop)} people in ${NP} and ${RG.names.length} regions. Tap any cell for that place's dossier, or search for a place above the map.</p>
<h3>National sheet</h3><ul class="at-sheet">${sheet.map((s) => `<li>${ico(s[0])}<span class="at-k">${esc(s[1])}</span><b>${esc(s[2])}</b><small>${esc(s[3])}</small></li>`).join('')}</ul>
<h3>Wonders</h3><ul class="at-won">${W.map((w) => `<li>${ico('star')}<span><span class="at-k">${esc(w[0])}</span>${PAGES[w[1].id] ? `<a href="${PAGES[w[1].id]}">${esc(w[1].name)}</a>` : `<b>${esc(w[1].name)}</b>`}<small>${esc(w[2])}</small></span></li>`).join('')}</ul></div><div id="at-region" hidden></div></aside></div>
<div class="at-bar"><div class="at-layers" role="group" aria-label="Lenses">${layerBtns}</div><div class="at-legend" id="at-legend" aria-live="polite"></div></div></div>
<p class="at-note at-intro">${esc(intro)}</p>
<p class="at-note" id="at-note">The map is cut into ${fmtInt(FINE.n)} small cells. Each cell shows the place whose centre is nearest, with larger places reaching further: a stylised display of where places are, not their municipal boundaries. Every colour is one real place's own figure, never a blend; search, filters, ranks and exports use all ${fmtInt(FINE.nall)} places, including those too small to win a cell of their own. Dashed lines are region borders; banners mark the ${Math.min(18, cities.length)} largest places, and close in every town carries its name. Tap a cell for the place's dossier, set limits under Filter, pin places to Compare, or cross two measures in one map.</p>
<div class="at-play" id="at-play"><h2>Play ${esc(c.name)}</h2><p class="small muted">Three short games on the real map, new every day and the same for everyone. Your results stay on this device.</p>
<div class="at-modes" role="group" aria-label="Games"><button type="button" class="at-l" data-game="pin">Pinpoint</button><button type="button" class="at-l" data-game="duel">Higher or lower</button><button type="button" class="at-l" data-game="lens">Map detective</button></div>
<div class="at-game" id="at-game" aria-live="polite"><p>Pick a game. <b>Pinpoint</b>: tap where a place lies. <b>Higher or lower</b>: which of two places scores higher. <b>Map detective</b>: name the measure that colours the map.</p></div></div>
${seoBlock}<h2>The largest places on the map</h2><ol class="at-cities">${big.map((r) => `<li>${PAGES[r.id] ? `<a href="${PAGES[r.id]}">${esc(r.name)}</a>` : esc(r.name)} <small>${fmtInt(r.popNow || r.population)}</small></li>`).join('')}</ol>
<p class="small muted">Scores compare each place with the other places of ${esc(c.name)} (0 = weakest, 100 = strongest). The terrain is a stylised picture drawn from each place's climate zone, altitude, distance to the sea and lakes, and population density; it is not measured land cover, and a place without those inputs is shown as not classified. Roads: Natural Earth 1:10m roads (public domain), motorways in gold, highways and main roads in cream, drawn where the country's own cells lie. Region figures add up the places of each region directly. National figures: World Bank World Development Indicators (CC BY 4.0)  <a href="/atlas/">All country atlases</a> · <a href="/${slug}/">Best places to live in ${esc(c.name)}</a></p></div>
${dataTag(p.replace(/^\//, ''), data)}<script defer src="/assets/${jsName}"></script>`;
    page({ p, title: [`${c.name} atlas: map of ${NP}, World Heritage and infrastructure`, `${c.name} atlas: map of ${NP} and World Heritage`, `${c.name} atlas: ${NP} and World Heritage`, `${c.name} atlas: map of ${NP}`].find((t) => t.length <= 60) || `${c.name} atlas | Nestlyzer`, desc: `Interactive map of all ${NP} in ${c.name} with their scores for families, jobs, costs, safety and health, ${fmtInt(FINE.whs.length)} UNESCO World Heritage sites, airports, railways, ports and power stations, with sources for every layer.`,
      body: ATLAS_CSS + body, cc: c.cc, crumbs: [['Atlas', '/atlas/'], [c.name, p]],
      jsonld: [{ '@context': 'https://schema.org', '@type': 'Map', name: c.name + ' atlas', url: SITE + p, mapType: 'https://schema.org/VenueMap', description: intro, inLanguage: 'en', isAccessibleForFree: true, publisher: { '@type': 'Organization', name: 'Nestlyzer', url: SITE + '/' }, spatialCoverage: { '@type': 'Country', name: c.name }, keywords: [c.name + ' map', 'places to live in ' + c.name, 'UNESCO World Heritage ' + c.name, c.name + ' railways', c.name + ' airports'].join(', '), isBasedOn: [{ '@type': 'Dataset', name: 'UNESCO World Heritage List', url: 'https://whc.unesco.org/en/list/', license: 'https://creativecommons.org/licenses/by-sa/3.0/igo/' }, { '@type': 'Dataset', name: 'Natural Earth 1:10m roads and railroads', url: 'https://www.naturalearthdata.com/', license: 'https://www.naturalearthdata.com/about/terms-of-use/' }, { '@type': 'Dataset', name: 'OurAirports', url: 'https://ourairports.com/data/', license: 'https://ourairports.com/data/' }, { '@type': 'Dataset', name: 'World Bank World Development Indicators', url: 'https://databank.worldbank.org/source/world-development-indicators', license: 'https://creativecommons.org/licenses/by/4.0/' }] }] });
    index.push({ c, p, tiles: tiles.length, n: recs.length, whs: FINE.whs.length, poi: FINE.poi.length, mini: (() => { const main = tiles.filter((t) => !t[GI]), f = Math.max(1, Math.ceil(Math.sqrt(main.length / 240))), m = new Map();
      for (const t of main) { const x = Math.sqrt(3) * (t[0] + t[1] / 2) / f, y = 1.5 * t[1] / f, k = Math.round(x / Math.sqrt(3)) + ',' + Math.round(y / 1.5); const o = m.get(k) || { x: Math.round(x / Math.sqrt(3)) * Math.sqrt(3), y: Math.round(y / 1.5) * 1.5, c: {} }; o.c[t[4]] = (o.c[t[4]] || 0) + 1; m.set(k, o); }
      return [...m.values()].map((o) => [o.x, o.y, +Object.entries(o.c).sort((a, b) => b[1] - a[1])[0][0]]); })() });
  };
  for (const c of countries) { let full; try { full = loadCountry(c.cc); } catch (e) { continue; } ONE(c, full, null); }
  for (const [id, name, mem] of GROUPS_A) { const members = mem.split(' ').filter((m) => countries.some((c) => c.cc === m)); const fulls = []; for (const m of members) { try { fulls.push(loadCountry(m)); } catch (e) {} }
    if (fulls.length < 2) continue; ONE({ cc: 'G-' + id, name, n: members.reduce((a, m) => a + (countries.find((c) => c.cc === m).n || 0), 0) }, { recs: fulls.flatMap((f) => f.recs) }, { id, members }); console.log('  group ' + id + ': ' + (GROUP_OUT[id] ? GROUP_OUT[id].n + ' places' : 'skipped')); }
  for (const [id, name, mem, box, note] of FOCUS_A) { const members = mem.split(' ').filter((m) => countries.some((c) => c.cc === m)); const fulls = []; for (const m of members) { try { fulls.push(loadCountry(m)); } catch (e) {} }
    const inBox = (r) => fin(r.lat) && fin(r.lon) && r.lon >= box[0] && r.lon <= box[2] && r.lat >= box[1] && r.lat <= box[3];
    const recs = fulls.flatMap((f) => f.recs.filter(inBox)); if (recs.length < 50) { console.log('  focus ' + id + ': skipped (' + recs.length + ' places)'); continue; }
    ONE({ cc: 'G-' + id, name, n: recs.length }, { recs }, { id, members, box });
    if (GROUP_OUT[id]) Object.assign(GROUP_OUT[id], { kind: 'focus', box, note }); console.log('  focus ' + id + ': ' + (GROUP_OUT[id] ? GROUP_OUT[id].n + ' places' : 'skipped')); }
  H.write('atlas/groups/index.json', JSON.stringify(GROUP_OUT));
  // index with a small terrain thumbnail per country (inline SVG, a sample of its tiles)
  const TC = ['#E6D39A', '#8DBF62', '#4F8F55', '#A3A86A', '#8B8A86', '#EEF1F4', '#D9B66D', '#C9B776', '#2F7D49', '#4C7A63', '#B9C5C0', '#93C4A2', '#B8B2A2'];
  const thumb = (o) => { const pts = o.mini; if (!pts.length) return ''; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); const w = x1 - x0 + 2, h = y1 - y0 + 2, k = 100 / Math.max(w, h); return `<svg viewBox="0 0 100 100" aria-hidden="true">${pts.map(([x, y, t]) => `<circle cx="${((x - x0 + 1) * k + (100 - w * k) / 2).toFixed(1)}" cy="${(100 - ((y - y0 + 1) * k + (100 - h * k) / 2)).toFixed(1)}" r="${Math.max(1.2, Math.min(6, k * 0.95)).toFixed(1)}" fill="${TC[t]}"/>`).join('')}</svg>`; };
  // r21b: one big world map of every place Nestlyzer holds, coloured by terrain, people or national figures (country by country)
  const wt = [...WORLD.m.values()].map((o) => { const kg = Object.entries(o.kg).sort((x, y) => y[1] - x[1])[0]?.[0] || '', a = o.altN ? o.alt / o.altN : 0, cc = +Object.entries(o.cc).sort((x, y) => y[1] - x[1])[0][0];
    return [o.q, o.r, Math.round(o.pop), o.n, terrainOf(a, o.shore, kg, o.lake > o.n / 3, o.area > 0 ? o.pop / o.area : null), Math.round(a), o.area > 0 ? Math.round(o.pop / o.area) : -1, null, String(o.top).slice(0, 40), 0, cc]; });
  const NATL = [['income', 'Income', 'Income per person, PPP dollars (World Bank)', 0], ['debt', 'Public debt', 'Government debt, % of GDP (Eurostat 2025 for EU members, World Bank latest year elsewhere); lower is lighter', 1], ['life', 'Life expectancy', 'Years at birth (World Bank)', 0], ['renew', 'Renewables', 'Renewable share of electricity (World Bank)', 0], ['broadband', 'Broadband', 'Fixed broadband per 100 people (World Bank)', 0], ['unemp', 'Unemployment', 'Share of the labour force (World Bank); lower is better', 1], ['homicide', 'Safety', 'Homicides per 100,000 (World Bank); fewer is safer', 1]];
  // r23: the whole Earth as fine hexagons (build/make_world_grid.py), with rivers, physical names, World Heritage and facilities
  const WG = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/world_grid.json'), 'utf8'));
  const CCI = new Map(WORLD.countries.map((c, i) => [c.cc, i]));
  { // r27: world cells that are mostly sea at 1:10m are left out (never a country's last cell)
    const S3w = Math.sqrt(3), cells = [], per = new Map();
    for (const row of WG.rows) { const r = row[0]; let q = row[1]; for (let k = 2; k < row.length; k++) { const v = row[k]; if (v < 0) { q += -v; continue; } cells.push([q, r, v]); per.set(WG.pal[v][0], (per.get(WG.pal[v][0]) || 0) + 1); q++; } }
    const keep = cells.filter(([q, r, v]) => { const ci = WG.pal[v][0]; if (per.get(ci) <= 2) return true; if (landShare(WG.s * S3w * (q + r / 2), WG.s * 1.5 * r, WG.s, (x, y) => [x, (Math.atan(Math.exp(y * Math.PI / 180 / 1.25)) - Math.PI / 4) / 0.4 * 180 / Math.PI]) >= 3 / 7) return true; per.set(ci, per.get(ci) - 1); return false; });
    const rows = new Map(); keep.forEach(([q, r, v]) => { let L = rows.get(r); if (!L) rows.set(r, L = []); L.push([q, v]); });
    WG.rows = [...rows.keys()].sort((a, b) => a - b).map((r) => { const c = rows.get(r).sort((a, b) => a[0] - b[0]), out = [r, c[0][0]]; let q = c[0][0]; for (const [cq, v] of c) { if (cq > q) out.push(-(cq - q)); out.push(v); q = cq + 1; } return out; });
    console.log('  world coast: ' + (cells.length - keep.length) + ' mostly-sea cells left out of ' + cells.length); WG.n = keep.length; }
  const wfine = { f: Math.round(WG.s / 0.55 * 1e5) / 1e5, n: WG.n, rows: WG.rows, ctry: WG.ctry.map((c) => c[1]), cc: WG.ctry.map((c) => c[0]),   // NZX-08: stable country codes for uncovered selections

    pl: WG.pal.map(([ci, t]) => { const cc = WG.ctry[ci][0], ri = CCI.has(cc) ? CCI.get(cc) : -1; return [WG.ctry[ci][1], 0, t, null, -1, null, '', 0, 0, ri, 0, 0, ci]; }) };
  const PS = poiSources(), FAC = PS.FAC;
  const MILLER = (lat) => Math.round(1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * Math.PI / 180)) * 180 / Math.PI * 1000) / 1000;
  // r23: motorways and major highways on the world map (finer roads belong to the country atlases); points closer than 0.04 degrees are merged
  const wroads = roadsIn(-180, -56, 180, 84).filter((l) => l[0] <= 1).map((l) => { const o = [l[0]]; let px = 1e9, py = 1e9; for (let j = 1; j + 1 < l.length; j += 2) { const x = l[j], y = l[j + 1]; if (j + 2 < l.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 0.04) continue; o.push(Math.round(x * 100) / 100, Math.round(MILLER(y) * 100) / 100); px = x; py = y; } return o; }).filter((o) => o.length >= 5);
  const PLB = [], plb = (t) => { t = String(t || '').slice(0, 60); let i = PLB.indexOf(t); if (i < 0) { i = PLB.length; PLB.push(t); } return i; };
  const poi = PS.pts.filter((x) => x.lat > -56 && !x.ev && (x.k !== FK.indexOf('airport') || x.big)).map((x) => [x.k, x.name, Math.round(x.lon * 100) / 100, Math.round(MILLER(x.lat) * 100) / 100, plb(x.label), x.detail]);
  // r24: main railway lines on the world map, merged like the roads
  const wrail = railIn(-180, -56, 180, 84).filter((l) => l[0] === 0).map((l) => { const o = [l[0]]; let px = 1e9, py = 1e9; for (let j = 1; j + 1 < l.length; j += 2) { const x = l[j], y = l[j + 1]; if (j + 2 < l.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 0.04) continue; o.push(Math.round(x * 100) / 100, Math.round(MILLER(y) * 100) / 100); px = x; py = y; } return o; }).filter((o) => o.length >= 5);
  const pbys = {}; PS.pts.forEach((x) => { (pbys[FK[x.k]] = pbys[FK[x.k]] || new Set()).add(x.by); });
  const NEARU = {}; for (const k of Object.keys(NEAR).sort()) NEARU[k] = gzw('atlas/near/', k + '.json.gz', NEAR[k]);
  const wdata = { mode: 'world', name: 'World', s: 0.55, near: NEARU, kx: 1, cats: [], gc: [], ni: 8, shown: WORLD.cities.length, regions: WORLD.countries.map((c) => c.name), info: WORLD.info, nat: NATL, fine: wfine, rivers: WG.rivers, roads: wroads, plabels: WG.labels, whs: WG.whs, poi, fk: FK, rail: wrail, plb: PLB, rstat: WORLD.info.map((i) => i ? [Math.round(i.pop), i.n] : [0, 0]),
    layers: [['terrain', 'Terrain', 'Stylised from the climate group (Beck et al. 2018) and Natural Earth mountains, plateaus, deserts, wetlands and glaciers; not measured land cover'], ['people', 'People', 'Residents per km² where Nestlyzer holds places']].concat(NATL.map((n) => [n[0], n[1], n[2]])), tiles: wt, cities: WORLD.cities.sort((x, y) => y[3] - x[3]) };
  const wpop = WORLD.info.reduce((a2, i) => a2 + (i ? i.pop : 0), 0), wn = WORLD.info.reduce((a2, i) => a2 + (i ? i.n : 0), 0);
  const wbtn = wdata.layers.map((l, i) => `<button type="button" class="at-l" data-layer="${l[0]}" aria-pressed="${i === 0}" title="${esc(l[2])}">${esc(l[1])}</button>`).join('');
  const ibody = `<div class="at-wrap"><p class="at-kick">Atlas</p><h1>The world of Nestlyzer as one strategy map</h1><p class="lede">Every place Nestlyzer covers on one illustrated map of the Earth: choose a measure, add overlays such as World Heritage, railways or ports, and open any country's own atlas.</p>
<div class="at-ui" id="at-ui"><div class="at-top"><span class="at-title">THE WORLD</span><ul class="at-yields"><li title="Residents in Nestlyzer's places"><svg class="at-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.4" fill="currentColor"/><path d="M5 20c0-4 3-7 7-7s7 3 7 7z" fill="currentColor"/></svg><b>${fmtInt(wpop)}</b></li><li title="Places"><b>${fmtInt(wn)}</b> places</li><li title="Countries"><b>${index.length}</b> countries</li></ul></div>
<div class="at-main"><section class="at-stage" aria-label="World map"><canvas id="at-canvas" role="img" tabindex="0" aria-label="Hexagon map of ${index.length} countries. Drag to move, scroll or pinch to zoom, tap a country. Keyboard: arrow keys move, plus and minus zoom, Enter opens the country in the middle; every country is also listed under the Country tab."></canvas><div class="at-tip" id="at-tip" hidden></div>
<div class="at-zoom"><button type="button" data-zoom="1" aria-label="Zoom in">+</button><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="0" aria-label="Show the whole world">⤢</button></div></section>
<aside class="at-panel" id="at-panel" aria-live="polite"><canvas class="at-mini" id="at-mini" aria-label="Overview: tap to move the map there"></canvas><div id="at-home"><p class="at-pk">Atlas</p><h2>${index.length} countries</h2><p class="small">Tap a country on the map for its figures, or pick one below. National lenses colour a whole country by one figure; place scores live in each country's own atlas, because they compare places within a country.</p></div><div id="at-region" hidden></div></aside></div>
<div class="at-bar"><div class="at-layers" role="group" aria-label="Lenses">${wbtn}</div><div class="at-legend" id="at-legend" aria-live="polite"></div></div></div>
<p class="at-note">${fmtInt(wn)} mapped places in ${index.length} countries (every ranked place with a map position), home to ${fmtInt(wpop)} people, the whole Earth drawn as ${fmtInt(WG.n)} hexagons. Zoom from the globe down to single valleys: mountain ranges, deserts, rivers, the ${fmtInt(WG.whs.length)} UNESCO World Heritage sites as wonders, power stations, chemical parks, ports and free zones. Switch lenses for people and the national figures of every country, and tap a country to open its own atlas with regions, scores and daily games.</p>
${(() => { const L = index.filter((o) => o.whs > 0).sort((a2, b2) => b2.whs - a2.whs || a2.c.name.localeCompare(b2.c.name)); const tot = WG.whs.length, cc = { c: 0, n: 0, m: 0 }; WG.whs.forEach((w) => { cc[w[2]] = (cc[w[2]] || 0) + 1; }); return `<h2>UNESCO World Heritage on the map</h2><p>The world map holds all ${fmtInt(tot)} sites of the UNESCO World Heritage List after the 2026 session: ${fmtInt(cc.c)} cultural, ${fmtInt(cc.n)} natural and ${fmtInt(cc.m)} mixed. Every country atlas shows the sites on its own map with the nearest Nestlyzer place for each.</p>${L.length ? `<div class="at-tw"><table class="at-tab"><thead><tr><th>Country atlas</th><th class="num">World Heritage sites</th><th class="num">Other mapped points</th><th class="num">Places</th></tr></thead><tbody>${L.map((o) => `<tr><td><a href="${o.p}">${esc(o.c.name)}</a></td><td class="num">${fmtInt(o.whs)}</td><td class="num">${fmtInt(o.poi)}</td><td class="num">${fmtInt(o.n)}</td></tr>`).join('')}</tbody></table></div>` : ''}`; })()}
<h2>Every country atlas</h2><ul class="at-idx">${index.sort((a2, b2) => a2.c.name.localeCompare(b2.c.name)).map((o) => `<li><a href="${o.p}">${thumb(o)}<span>${flagImg(o.c.cc, 20)} ${esc(o.c.name)}</span><small>${fmtInt(o.n)} places · ${fmtInt(o.tiles)} tiles</small></a></li>`).join('')}</ul>
<p class="small muted">National figures: World Bank World Development Indicators (CC BY 4.0)  Map style: a stylised picture, not measured land cover, from the climate group of Beck et al. (2018), Köppen-Geiger maps at 1 km, Scientific Data 5:180214 (CC BY 4.0), and Natural Earth 1:50m mountain ranges, plateaus, deserts, wetlands, glaciers, lakes, rivers and country shapes (public domain); Antarctica is not drawn. Roads: motorways and major highways from Natural Earth 1:10m roads (public domain), shown once you zoom in. Wonders: the UNESCO World Heritage List, ${fmtInt(WG.whs.length)} sites after the 2026 session (UNESCO World Heritage Centre, CC BY-SA 3.0 IGO). Facilities: ${esc([...new Set(Object.values(pbys).flatMap((x) => [...x]))].filter(Boolean).slice(0, 8).join('; '))}. Country figures add up each country's own places.</p></div>
${dataTag('atlas/', wdata)}<script defer src="/assets/${jsName}"></script>`;
  page({ p: '/atlas/', title: `World atlas: ${fmtInt(wn)} mapped places, ${fmtInt(WG.whs.length)} heritage sites`, desc: `Interactive world map of ${fmtInt(wn)} mapped places in ${index.length} countries with all ${fmtInt(WG.whs.length)} UNESCO World Heritage sites, airports, railways, roads, ports, power stations and national figures, and an atlas for every country.`, body: ATLAS_CSS + ibody, crumbs: [['Atlas', '/atlas/']], jsonld: [{ '@context': 'https://schema.org', '@type': 'Map', name: 'Nestlyzer world atlas', url: SITE + '/atlas/', mapType: 'https://schema.org/VenueMap', inLanguage: 'en', isAccessibleForFree: true, publisher: { '@type': 'Organization', name: 'Nestlyzer', url: SITE + '/' }, spatialCoverage: { '@type': 'Place', name: 'World' }, description: `${fmtInt(wn)} mapped places in ${index.length} countries on one map, with ${fmtInt(WG.whs.length)} UNESCO World Heritage sites and infrastructure layers.`, isBasedOn: [{ '@type': 'Dataset', name: 'UNESCO World Heritage List', url: 'https://whc.unesco.org/en/list/', license: 'https://creativecommons.org/licenses/by-sa/3.0/igo/' }, { '@type': 'Dataset', name: 'Natural Earth', url: 'https://www.naturalearthdata.com/' }, { '@type': 'Dataset', name: 'OurAirports', url: 'https://ourairports.com/data/' }, { '@type': 'Dataset', name: 'World Bank World Development Indicators', url: 'https://databank.worldbank.org/source/world-development-indicators', license: 'https://creativecommons.org/licenses/by/4.0/' }] }] });
  return index.length;
}

const ATLAS_CSS = `<style>
.at-wrap{--at-gold:#E8B53A;--at-panel:#f7f3e8;--at-edge:#d9cfb6}
@media (prefers-color-scheme:dark){.at-wrap{--at-panel:#1c2530;--at-edge:#33414f}}
.at-kick{margin:0;color:var(--muted);font-weight:600;letter-spacing:.02em}
/* the game frame: dark navy and gold, like a strategy game's interface; the page around it keeps the site design */
.at-ui{--ui:#0f1e2e;--ui2:#16293d;--uiline:#2b425a;--uitext:#e9eef3;--uimute:#9fb2c4;margin:14px 0 10px;border-radius:16px;overflow:hidden;background:var(--ui);color:var(--uitext);border:1px solid #c9a24a55;box-shadow:0 14px 36px rgba(6,18,30,.35)}
.at-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;padding:9px 14px;background:linear-gradient(#152a40,#0f1e2e);border-bottom:1px solid #c9a24a66}
.at-title{font-family:var(--font-display);font-weight:700;letter-spacing:.14em;font-size:1rem;display:inline-flex;align-items:center;gap:8px;color:#f4ead0}
.at-yields{display:flex;flex-wrap:wrap;gap:4px 14px;list-style:none;margin:0;padding:0}
.at-yields li{display:inline-flex;align-items:center;gap:5px;font-size:.86rem}.at-yields .at-i{width:16px;height:16px;color:#E8B53A}.at-yields b{color:#fff;font-weight:700}
.at-yields .at-k{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.at-main{display:grid;grid-template-columns:minmax(0,1fr) 360px;min-height:0}
@media (max-width:980px){.at-main{grid-template-columns:minmax(0,1fr)}}
.at-stage{position:relative;min-width:0;background:radial-gradient(120% 90% at 30% 20%,#1d5a85 0%,#123a5a 55%,#0b2438 100%)}
#at-canvas{display:block;width:100%;touch-action:none;cursor:grab;outline:none}#at-canvas:active{cursor:grabbing}
#at-canvas:focus-visible{box-shadow:inset 0 0 0 3px #E8B53A}
.at-zoom{position:absolute;top:10px;right:10px;display:flex;flex-direction:column;gap:6px}
.at-zoom button{width:38px;height:38px;border-radius:10px;border:1px solid #c9a24a88;background:rgba(15,30,46,.88);color:#f4ead0;font:700 18px/1 var(--font-ui);cursor:pointer}
.at-zoom button:focus-visible{outline:3px solid #E8B53A;outline-offset:2px}
.at-mini{display:block;width:170px;height:110px;margin:0 0 10px;border-radius:10px;border:1px solid #c9a24a88;background:#0b2438;cursor:pointer}
@media (max-width:640px){.at-mini{display:none}}
.at-tip{position:absolute;pointer-events:none;max-width:260px;padding:8px 10px;border-radius:10px;background:rgba(10,24,38,.94);color:#fff;font-size:.86rem;line-height:1.35;box-shadow:0 6px 18px rgba(0,0,0,.35);border:1px solid #c9a24a55;z-index:2}
.at-tip b{display:block;font-size:.95rem}
.at-panel{background:var(--ui2);border-left:1px solid var(--uiline);padding:12px 14px;max-height:78vh;overflow-y:auto}
@media (max-width:980px){.at-panel{border-left:0;border-top:1px solid var(--uiline);max-height:none}}
.at-panel h2{font-family:var(--font-display);letter-spacing:.06em;font-size:1.35rem;margin:0 0 4px;color:#f4ead0}.at-panel h3{font-size:.78rem;letter-spacing:.14em;text-transform:uppercase;color:#c9a24a;margin:14px 0 6px;font-weight:700}
.at-panel .small{color:var(--uimute)}.at-pk{margin:0;font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--uimute)}
.at-panel a{color:#9cc3f5}
.at-sheet,.at-won,.at-rl{list-style:none;padding:0;margin:0}
.at-sheet li{display:grid;grid-template-columns:28px 1fr;column-gap:8px;padding:6px 0;border-bottom:1px dashed var(--uiline)}.at-sheet li:last-child{border-bottom:0}
.at-i{width:22px;height:22px;color:#E8B53A;grid-row:1/3;align-self:center}
.at-sheet .at-k{font-size:.8rem;color:var(--uimute)}.at-sheet b{font-size:1rem;grid-column:2}.at-sheet small{grid-column:2;font-size:.72rem;color:var(--uimute)}
.at-won li{display:flex;gap:8px;padding:6px 0}.at-won span{display:flex;flex-direction:column}.at-won .at-k{font-size:.78rem;color:var(--uimute)}.at-won small{font-size:.78rem;color:var(--uimute)}
.at-yg{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px}.at-yg div{background:#0f1e2e;border:1px solid var(--uiline);border-radius:10px;padding:7px 6px;text-align:center}
.at-yg b{display:block;font-size:1.15rem;color:#fff}.at-yg span{display:block;font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;color:var(--uimute)}.at-yg small{display:block;font-size:.7rem;color:#E8B53A}
.at-rl li{display:flex;justify-content:space-between;gap:8px;padding:7px 8px;margin:0 0 5px;background:#0f1e2e;border:1px solid var(--uiline);border-radius:8px}.at-rl small{color:var(--uimute)}
.at-back{font:inherit;font-size:.85rem;padding:5px 10px;border-radius:8px;border:1px solid var(--uiline);background:#0f1e2e;color:var(--uitext);cursor:pointer;margin:0 0 8px}
.at-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:9px 12px;background:linear-gradient(#0f1e2e,#152a40);border-top:1px solid #c9a24a66}
.at-layers{display:flex;flex-wrap:wrap;gap:5px}
.at-l{font:inherit;font-size:.86rem;font-weight:600;padding:6px 11px;border-radius:9px;border:1px solid #c9a24a77;background:#16293d;color:#f4ead0;cursor:pointer;min-height:36px}
.at-l[aria-pressed="true"]{background:#E8B53A;border-color:#E8B53A;color:#13202d}
.at-l:focus-visible{outline:3px solid #E8B53A;outline-offset:2px}
html.at-embed,html.at-embed body{margin:0;padding:0;background:#0f1e2e;overflow-x:hidden}html.at-embed body>:not(#at-ui){display:none!important}html.at-embed .at-ui{margin:0;border-radius:0;border:0}
.at-lp{padding:10px 12px 12px;background:linear-gradient(#152a40,#0f1e2e);border-top:1px solid #c9a24a44}.at-lph{margin:0 0 8px;font-family:var(--font-display);font-weight:700;font-size:.95rem;color:#f4ead0}
.at-lp .at-poi{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px 14px}.at-lg{display:flex;flex-direction:column;gap:5px;min-width:0}.at-lgh{font-size:.74rem;font-weight:600;color:#c9b78a;margin:0 0 1px}
.at-lc{display:grid;grid-template-columns:26px minmax(0,1fr) auto;align-items:center;gap:8px;width:100%;text-align:left;font:inherit;font-size:.86rem;font-weight:600;padding:4px 10px 4px 5px;border-radius:10px;border:1px solid #c9a24a40;background:#13263a;color:#cdd6df;cursor:pointer;min-height:38px}
.at-lc img{display:block;width:26px;height:26px;filter:grayscale(1) brightness(.75);opacity:.6;transition:filter .15s,opacity .15s}.at-lc span{min-width:0;overflow-wrap:anywhere}.at-lc small{font-size:.74rem;font-weight:600;color:#8fa1b3;font-variant-numeric:tabular-nums}
.at-lc[aria-pressed="true"]{background:#1d3550;border-color:#E8B53A;color:#fff}.at-lc[aria-pressed="true"] img{filter:none;opacity:1}.at-lc[aria-pressed="true"] small{color:#E8B53A}.at-lc:hover{border-color:#E8B53A99}.at-lc:focus-visible{outline:3px solid #E8B53A;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.at-lc img{transition:none}}
.at-legend{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;font-size:.84rem;color:var(--uimute)}
.at-legend b{color:#fff}.at-legend .ramp{display:inline-flex;height:10px;width:160px;border-radius:6px;overflow:hidden}.at-legend .ramp i{flex:1}.at-legend .sw{display:inline-flex;align-items:center;gap:5px}.at-legend .sw i{width:12px;height:12px;border-radius:3px;display:inline-block}
.at-note{font-size:.86rem;color:var(--muted);margin:8px 0 0;max-width:75ch}
.at-play{margin:16px 0 0;padding:14px 16px;border:1px solid var(--at-edge);border-radius:16px;background:var(--at-panel)}.at-play h2{font-size:1.05rem;margin:0 0 4px}
.at-play .at-l{background:var(--surface);color:var(--ink);border-color:var(--line)}.at-play .at-l[aria-pressed="true"]{background:#E8B53A;color:#13202d;border-color:#E8B53A}
.at-modes{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.at-game{font-size:.95rem}.at-game .opts{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.at-game .opt{font:inherit;font-weight:600;padding:8px 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer;min-height:44px}
.at-game .opt.ok{background:#2f7d4a;border-color:#2f7d4a;color:#fff}.at-game .opt.no{background:#b2443a;border-color:#b2443a;color:#fff}
.at-game .score{font-weight:700}.at-game .share{margin-top:8px}
.at-cities{columns:3 180px;column-gap:20px;padding-left:20px}.at-cities li{break-inside:avoid;margin:0 0 4px}
.at-idx{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,170px),1fr));gap:12px}
.at-idx a{display:flex;flex-direction:column;gap:4px;padding:10px;border:1px solid var(--line);border-radius:14px;background:var(--surface);text-decoration:none;color:var(--ink);font-weight:600}
.at-idx a:hover{border-color:#123a5a}
.at-idx svg{width:100%;aspect-ratio:1;border-radius:10px;background:radial-gradient(120% 90% at 30% 20%,#1d5a85 0%,#123a5a 60%,#0b2438 100%)}
.at-idx small{font-weight:400;color:var(--muted)}
.at-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:4px;margin:0 0 12px;padding:4px;border-radius:12px;background:#0f1e2e;border:1px solid var(--uiline)}
.at-tabs .n{display:inline-grid;place-items:center;min-width:1.3em;height:1.3em;margin-left:3px;border-radius:999px;background:#0c1c2c;color:#E8B53A;font-size:.72rem}
.at-tabs button{font:inherit;font-size:.82rem;font-weight:600;padding:7px 4px;border:0;border-radius:9px;background:transparent;color:var(--uimute);cursor:pointer;min-height:34px;white-space:nowrap}
.at-tabs button[aria-selected="true"]{background:#E8B53A;color:#0c1c2c}
.at-tabs button:focus-visible,.at-btn:focus-visible,.at-go:focus-visible,.at-go2:focus-visible,.at-go3:focus-visible,.at-panel h2:focus-visible{outline:3px solid #E8B53A;outline-offset:2px}
.at-search{position:relative;margin-left:auto;min-width:min(260px,100%)}
.at-search input{width:100%;font:inherit;font-size:.9rem;padding:7px 12px;border-radius:10px;border:1px solid #c9a24a88;background:#0b1825;color:#fff}
.at-search input::placeholder{color:var(--uimute)}
.at-search ul{position:absolute;z-index:6;left:0;right:0;top:calc(100% + 4px);list-style:none;margin:0;padding:4px;border-radius:10px;background:#0b1825;border:1px solid #c9a24a88;box-shadow:0 10px 24px rgba(0,0,0,.4)}
.at-search li button{display:flex;justify-content:space-between;gap:10px;width:100%;font:inherit;font-size:.88rem;text-align:left;padding:7px 9px;border:0;border-radius:7px;background:transparent;color:#fff;cursor:pointer}
.at-search li button:hover,.at-search li button:focus-visible{background:#16293d}
.at-search li small{color:var(--uimute)}
.at-search li.none{padding:7px 9px;color:var(--uimute);font-size:.86rem}
.at-x{display:inline-flex;align-items:center;gap:6px;font-size:.84rem;color:var(--uimute)}
.at-x select{font:inherit;font-size:.84rem;padding:5px 8px;border-radius:8px;border:1px solid #c9a24a77;background:#16293d;color:#f4ead0}
.at-legend .biv{display:inline-grid;grid-template-columns:repeat(3,12px);gap:1px;vertical-align:middle;margin-right:8px}
.at-legend .biv i{width:12px;height:12px;display:block}
.at-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin:8px 0}
.at-facts div{background:#0f1e2e;border:1px solid var(--uiline);border-radius:10px;padding:7px 8px}
.at-facts b{display:block;font-size:1rem;color:#fff}
.at-facts span{display:block;font-size:.7rem;letter-spacing:.06em;text-transform:uppercase;color:var(--uimute)}
.at-facts small{display:block;font-size:.7rem;color:#E8B53A}
.at-bars{list-style:none;margin:0;padding:0}
.at-bars li{display:grid;grid-template-columns:7.2em 1fr 2.2em;grid-template-rows:auto auto;column-gap:8px;align-items:center;padding:4px 0}
.at-bars li span{font-size:.84rem}
.at-bars li i{display:block;height:8px;border-radius:4px;background:#0b1825;overflow:hidden}
.at-bars li em{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#2f8a8f,#9fcf6e,#f2d65c)}
.at-bars li b{text-align:right;color:#fff}
.at-bars li small{grid-column:2/4;font-size:.7rem;color:var(--uimute)}
.at-acts{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 6px}
.at-btn{display:inline-flex;align-items:center;font:inherit;font-size:.86rem;font-weight:700;padding:8px 13px;border-radius:999px;border:1px solid #E8B53A;background:#E8B53A;color:#0c1c2c;cursor:pointer;text-decoration:none}
.at-panel a.at-btn{color:#0c1c2c}
.at-btn.ghost{background:transparent;color:#f4ead0}
.at-btn[disabled]{opacity:.5;cursor:default}
.at-go,.at-go2,.at-go3{font:inherit;font-size:.9rem;padding:0;border:0;background:none;color:#9cc3f5;cursor:pointer;text-align:left;text-decoration:underline;text-underline-offset:2px}
.at-sl{display:grid;gap:6px;margin:10px 0}
.at-sl label{display:grid;grid-template-columns:7.4em 1fr 3.6em;align-items:center;gap:8px;font-size:.84rem}
.at-sl input{width:100%;accent-color:#E8B53A}
.at-sl b{font-size:.78rem;color:#E8B53A;text-align:right;font-weight:700}
.at-match{padding:9px 10px;border-radius:10px;background:#0f1e2e;border:1px solid var(--uiline);font-size:.9rem}
.at-match b{color:#fff}
.at-cmpw{overflow-x:auto;margin:8px 0}
.at-cmpt{width:100%;border-collapse:collapse;font-size:.8rem;table-layout:fixed}
.at-cmpt th,.at-cmpt td{padding:5px 4px;border-bottom:1px solid var(--uiline);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.at-cmpt col.l{width:6.6em}
.at-cmpt th:first-child{text-align:left;color:var(--uimute);font-weight:600}
.at-cmpt thead th{color:#fff;vertical-align:bottom;white-space:normal;overflow-wrap:anywhere;font-size:.76rem;line-height:1.25}
.at-cmpt td.best{color:#0c1c2c;background:#E8B53A;font-weight:700;border-radius:6px}
.at-cmpt .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.at-cmpt .x{margin-left:4px;border:0;background:none;color:var(--uimute);font-size:1rem;cursor:pointer;padding:0 2px}
@media (max-width:640px){.at-search{margin-left:0;min-width:100%}.at-bars li{grid-template-columns:6.4em 1fr 2em}.at-sl label{grid-template-columns:6.6em 1fr 3.2em}}
/* r24: on brand. The frame around the map uses the site's own tokens (surfaces, lines, navy, restrained yellow) and follows the
   light and dark settings; the map keeps its illustrated sea and land. Measures are a navy segmented choice, overlays are
   checkable rows with their map symbol, yellow marks only selection and focus. */
.at-ui{--ui:var(--surface);--ui2:var(--surface);--uiline:var(--line);--uitext:var(--ink);--uimute:var(--ink-2);background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:var(--radius-l);box-shadow:var(--shadow)}
.at-top{background:var(--surface);border-bottom:1px solid var(--line)}.at-title{color:var(--brand-ink);letter-spacing:.04em}.at-yields .at-i{color:var(--ink-3)}.at-yields b{color:var(--ink)}
.at-crumb{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;margin:0 0 8px;padding:0;list-style:none;font-size:.8rem;color:var(--ink-2)}.at-crumb li+li::before{content:"›";margin-right:6px;color:var(--ink-3)}.at-crumb button{font:inherit;padding:0;border:0;background:none;color:var(--blue);cursor:pointer;text-decoration:underline;text-underline-offset:2px}.at-crumb [aria-current]{color:var(--ink);font-weight:600}
.at-panel{background:var(--surface);border-left:1px solid var(--line)}@media (max-width:980px){.at-panel{border-top:1px solid var(--line)}}
.at-panel h2{font-family:var(--font-display);letter-spacing:0;font-size:1.45rem;line-height:1.15;color:var(--ink)}.at-panel h3{color:var(--ink-2);letter-spacing:.02em;text-transform:none;font-size:.84rem}
.at-panel .small,.at-pk{color:var(--ink-2)}.at-pk{letter-spacing:.04em;text-transform:none;font-size:.78rem;font-weight:600}.at-panel a{color:var(--blue)}
.at-yg div,.at-rl li,.at-facts div,.at-match{background:var(--surface-2);border-color:var(--line)}.at-yg b,.at-facts b,.at-match b,.at-bars li b,.at-cmpt thead th{color:var(--ink)}.at-yg small,.at-facts small,.at-sl b{color:var(--mid)}.at-i{color:var(--ink-3)}
.at-back{background:var(--surface);border-color:var(--line);color:var(--ink)}
.at-bars li i{background:var(--surface-2);border:1px solid var(--line)}
.at-bar{background:var(--surface-2);border-top:1px solid var(--line)}
.at-bar>.at-layers:first-child::before{content:"Measure";flex:0 0 auto;align-self:center;margin-right:4px;font-size:.78rem;font-weight:600;color:var(--ink-2)}
.at-l{background:var(--surface);border:1px solid var(--line);color:var(--ink);border-radius:999px;min-height:34px;padding:5px 12px}.at-l:hover{border-color:var(--line-2)}
.at-l[aria-pressed="true"]{background:var(--brand-ink);border-color:var(--brand-ink);color:var(--surface)}
.at-l:focus-visible,.at-lc:focus-visible,.at-tabs button:focus-visible,.at-btn:focus-visible,.at-go:focus-visible,.at-go2:focus-visible,.at-go3:focus-visible,.at-panel h2:focus-visible,.at-zoom button:focus-visible{outline:3px solid var(--sun);outline-offset:2px}
.at-legend{color:var(--ink-2)}.at-legend b{color:var(--ink)}
.at-x select{background:var(--surface);border:1px solid var(--line);color:var(--ink)}
.at-lp{background:var(--surface);border-top:1px solid var(--line)}.at-lph{color:var(--ink);font-size:1rem}.at-lgh{color:var(--ink-2)}
.at-lc{background:var(--surface);border:1px solid var(--line);color:var(--ink-2);border-radius:12px}.at-lc small{color:var(--ink-3)}.at-lc:hover{border-color:var(--line-2)}
.at-lc[aria-pressed="true"]{background:var(--surface-2);border-color:var(--line-2);color:var(--ink)}.at-lc[aria-pressed="true"] small{color:var(--ink-2)}
.at-lc::after{content:"";grid-column:3;grid-row:1;justify-self:end;width:16px;height:16px;border-radius:5px;border:1.5px solid var(--line-2);margin-left:6px}.at-lc{grid-template-columns:26px minmax(0,1fr) auto 16px}.at-lc small{grid-column:3}.at-lc::after{grid-column:4}
.at-lc[aria-pressed="true"]::after{background:var(--brand-ink) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.5l3 3 6-7' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/12px no-repeat;border-color:var(--brand-ink)}
.at-tabs{background:var(--surface-2);border-color:var(--line)}.at-tabs button{color:var(--ink-2)}.at-tabs button[aria-selected="true"]{background:var(--surface);color:var(--ink);box-shadow:0 1px 3px rgba(19,34,56,.18)}.at-tabs .n{background:var(--brand-ink);color:var(--surface)}
.at-search input{background:var(--surface);border:1px solid var(--line-2);color:var(--ink)}.at-search input::placeholder{color:var(--ink-3)}
.at-search ul{background:var(--surface);border-color:var(--line);box-shadow:var(--shadow)}.at-search li button{color:var(--ink)}.at-search li button:hover,.at-search li button:focus-visible{background:var(--surface-2)}.at-search li small,.at-search li.none{color:var(--ink-2)}
.at-btn{background:var(--brand-ink);border-color:var(--brand-ink);color:var(--surface)}.at-panel a.at-btn{color:var(--surface)}.at-btn.ghost{background:transparent;color:var(--ink);border-color:var(--line-2)}.at-panel a.at-btn.ghost{color:var(--ink)}
.at-go,.at-go2,.at-go3{color:var(--blue)}
.at-sl input{accent-color:var(--brand-ink)}
.at-cmpt th,.at-cmpt td{border-color:var(--line)}.at-cmpt td.best{background:var(--sun);color:#132238}
.at-zoom button{background:var(--surface);color:var(--ink);border:1px solid var(--line);box-shadow:var(--shadow)}
.at-mini{border-color:var(--line)}
.at-play .at-l[aria-pressed="true"]{background:var(--brand-ink);color:var(--surface);border-color:var(--brand-ink)}
html.at-embed,html.at-embed body{background:var(--surface)}
/* the selected object: a compact card; on phones the panel is a sheet under the map that opens on demand */
.at-near{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:4px}.at-near li{display:flex;justify-content:space-between;gap:8px;font-size:.88rem}.at-near small{color:var(--ink-2);white-space:nowrap}
.at-save[aria-pressed="true"]{background:var(--surface-2);color:var(--ink);border-color:var(--line-2)}
.at-sheetbtn{display:none}
.at-tw{margin:8px 0 6px;max-width:100%}
/* r25: phones. The map stays pinned in view; one of three panels (Measure, Layers, Details) shows beneath it; sideways, map and panel sit side by side */
.at-mt{display:none}
.at-ui.at-m{overflow:visible}
.at-m .at-stage{position:sticky;top:var(--at-hh,0px);z-index:4;border-radius:var(--radius-l) var(--radius-l) 0 0;overflow:hidden}
.at-m .at-mt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:5px;background:var(--surface-2);border-bottom:1px solid var(--line);position:sticky;top:calc(var(--at-hh,0px) + var(--at-sh,0px));z-index:4}
.at-m .at-mt button{font:inherit;font-size:.9rem;font-weight:650;min-height:40px;border:0;border-radius:10px;background:transparent;color:var(--ink-2);cursor:pointer}
.at-m .at-mt button[aria-selected="true"]{background:var(--surface);color:var(--ink);box-shadow:0 1px 3px rgba(19,34,56,.18)}
.at-m .at-mt button:focus-visible{outline:3px solid var(--sun);outline-offset:1px}
.at-m[data-mt="m"] .at-panel,.at-m[data-mt="m"] .at-lp,.at-m[data-mt="l"] .at-panel,.at-m[data-mt="l"] .at-bar,.at-m[data-mt="d"] .at-bar,.at-m[data-mt="d"] .at-lp{display:none}
.at-m .at-panel{max-height:none!important;overflow:visible}.at-m .at-sheetbtn{display:none!important}
.at-m .at-bar,.at-m .at-lp,.at-m .at-panel{min-height:calc(100vh - var(--at-hh,0px) - var(--at-sh,0px) - 52px)}
.at-m .at-zoom button{min-width:40px;min-height:40px}
.at-m.at-land{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:start}
.at-m.at-land>.at-main{display:contents}
.at-m.at-land>.at-top{grid-column:2;grid-row:1}
.at-m.at-land .at-stage{grid-column:1;grid-row:1/span 6;border-radius:var(--radius-l) 0 0 var(--radius-l)}
.at-m.at-land .at-mt{grid-column:2;top:var(--at-hh,0px)}
.at-m.at-land .at-panel,.at-m.at-land .at-bar,.at-m.at-land .at-lp,.at-m.at-land .at-sheetbtn{grid-column:2;min-width:0}
.at-m.at-land .at-bar,.at-m.at-land .at-lp,.at-m.at-land .at-panel{min-height:calc(100vh - var(--at-hh,0px) - 52px)}
.at-m.at-land .at-top{flex-wrap:wrap}
.at-m.at-land .at-yields li:nth-child(n+4){display:none}.at-m.at-land .at-top .at-title{display:none}.at-m.at-land .at-share .at-sx{display:none}
.at-share .at-sx{margin-left:.3em}
.at-cty{display:inline-flex;align-items:center;gap:6px;min-width:0;font-size:.85rem;color:var(--ink-2)}.at-cty select{font:inherit;font-weight:700;color:var(--ink);min-height:36px;max-width:min(60vw,260px);padding:4px 26px 4px 10px;border:1px solid var(--line-2);border-radius:10px;background:var(--surface)}
.at-m .at-top{flex-wrap:nowrap;align-items:center;gap:6px}.at-m .at-cty{flex:0 1 auto}.at-m .at-ctyl{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.at-m .at-cty select{max-width:30vw}.at-m .at-yields{display:none}.at-m .at-top .at-search{flex:1 1 0;min-width:0}.at-m.at-land .at-top{flex-wrap:wrap}.at-m.at-land .at-cty select{max-width:none}.at-m.at-land .at-top .at-search{flex:1 1 100%;order:3}.at-m .at-top .at-title{display:none}.at-m .at-mini{display:none}

/* r25: your profile, the decision card, home comparison and the evidence view */
.at-l.at-mine{border-style:dashed}a.at-l.at-mine{text-decoration:none;display:inline-flex;align-items:center}.at-l.at-mine[aria-pressed="true"]{border-style:solid}
.at-fit{margin:4px 0 8px;font-size:var(--step-0)}.at-fit b{font-family:var(--display,inherit);font-size:1.6rem;color:var(--brand-ink,var(--navy));margin-right:4px}.at-fit small{display:block;color:var(--ink-2)}
.at-why{list-style:none;padding:0;margin:0 0 8px;display:grid;gap:5px}.at-why li{padding:6px 9px;border-radius:8px;background:var(--surface-2);border-left:3px solid var(--line-2);overflow-wrap:break-word}.at-why li.up{border-left-color:#2e8b57}.at-why li.dn{border-left-color:#d98a1c}.at-why li.unk{border-left-color:#78848f}
.at-home td.up{color:#1f7a45;font-weight:650}.at-home td.dn{color:#b3541e;font-weight:650}.at-hint{margin:6px 0}
.at-ph{margin:8px 0;max-width:100%}.at-ph img{display:block;width:100%;height:auto;max-height:260px;object-fit:cover;border-radius:10px;background:var(--surface-2)}.at-ph figcaption{font-size:.75rem;color:var(--ink-2);margin-top:4px;overflow-wrap:anywhere}
.at-ph{margin:8px 0;max-width:100%}.at-ph img{display:block;width:100%;height:auto;max-height:260px;object-fit:cover;border-radius:10px;background:var(--surface-2)}.at-ph figcaption{font-size:.75rem;color:var(--ink-2);margin-top:4px;overflow-wrap:anywhere}
.at-evb{font:inherit;font-size:.8rem;font-weight:600;padding:5px 10px;border-radius:999px;border:1px solid var(--line-2);background:var(--surface);color:var(--ink);cursor:pointer;min-height:32px}.at-evb[aria-pressed="true"]{background:var(--brand-ink,var(--navy));color:var(--surface);border-color:transparent}.at-evb:focus-visible{outline:3px solid var(--sun);outline-offset:2px}.at-legl{font-size:.8rem}
/* r25: phones open on the map: the advice note shrinks to its title and link (the full limits are one tap away), the heading is compact, search and the view link share one row */
@media (max-width:600px),(max-height:500px) and (orientation:landscape){main:has(>.at-wrap)>.nz-note{font-size:0;max-width:none;width:auto;line-height:1.3;padding-top:6px;padding-bottom:6px;margin-bottom:8px}main:has(>.at-wrap)>.nz-note b,main:has(>.at-wrap)>.nz-note a{font-size:.78rem}main:has(>.at-wrap)>.nz-note a{margin-left:.3em}.at-wrap>.at-kick,.at-head .at-kick{display:none}.at-wrap>h1,.at-head h1{margin:0 0 4px;font-size:clamp(1.3rem,6vw,1.7rem)}.at-wrap>.lede,.at-head .lede{display:none}.at-yields{font-size:.85rem}.at-top .at-title{display:none}.at-top{flex-wrap:wrap}.at-top .at-search{flex:1 1 0}.at-share{flex:0 0 auto;white-space:nowrap}.at-share .at-sx{display:none}main:has(>.at-wrap)>.crumbs{margin-bottom:4px}}
@media (max-width:560px){.at-tab th,.at-tab td{padding:6px 5px}.at-tab th.num{white-space:normal;overflow-wrap:normal}}.at-tab{width:100%;border-collapse:collapse;font-size:var(--step--1);overflow-wrap:anywhere}.at-tab th,.at-tab td{text-align:left;padding:7px 9px;border-bottom:1px solid var(--line);vertical-align:top}.at-tab th{color:var(--ink-2);font-weight:650;border-bottom:2px solid var(--line-2)}.at-tab .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.at-tab small{color:var(--ink-2)}.at-src{padding-left:1.1em}.at-src li{margin:0 0 6px}
@media (max-width:700px){.at-yields li:nth-child(n+4){display:none}.at-top{gap:6px 10px}.at-top .at-search{flex:1 1 55%;min-width:0;margin-left:0}.at-share{font-size:.8rem;padding:6px 10px}.at-wrap h1{font-size:clamp(1.6rem,7vw,2.2rem)}}
.at-ui.at-full{position:fixed;inset:0;z-index:2147483000;margin:0;border-radius:0;border:0;overflow-y:auto;overscroll-behavior:contain;max-width:none;width:100%;height:100%}.at-ui:fullscreen{background:var(--surface)}html.at-fullpage,html.at-fullpage body{overflow:hidden}.at-full .at-panel{max-height:none}.at-zoom button[data-full]{display:grid;place-items:center}
@media (max-width:980px){.at-panel{max-height:46vh;overflow-y:auto;position:relative}.at-panel.open{max-height:none}.at-sheetbtn{display:flex;width:100%;justify-content:center;align-items:center;gap:6px;margin:0;padding:7px 0;border:0;border-top:1px solid var(--line);background:var(--surface-2);color:var(--ink);font:inherit;font-size:.86rem;font-weight:600;cursor:pointer;min-height:40px}}
</style>`;
