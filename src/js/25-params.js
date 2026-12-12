/* Parameters beyond the score: one catalogue for facts, filters, map layers, compare rows and the place story.
   Every parameter says where it comes from. None of them changes a standard profile's score. */
var KOPPEN = {
  Csa: ['Mediterranean, hot summer', 'med'],
  Csb: ['Mediterranean, warm summer', 'med'],
  Csc: ['Mediterranean, cool summer', 'med'],
  Cfa: ['Humid subtropical', 'mild'],
  Cfb: ['Oceanic', 'mild'],
  Cfc: ['Subpolar oceanic', 'cool'],
  Cwa: ['Monsoon-influenced subtropical', 'mild'],
  Cwb: ['Subtropical highland', 'mild'],
  Dfa: ['Continental, hot summer', 'cont'],
  Dfb: ['Continental, warm summer', 'cont'],
  Dfc: ['Subarctic', 'cold'],
  Dfd: ['Extreme subarctic', 'cold'],
  Dsa: ['Continental Mediterranean', 'cont'],
  Dsb: ['Continental, dry warm summer', 'cont'],
  Dsc: ['Subarctic, dry summer', 'cold'],
  Dwb: ['Continental, dry winter', 'cont'],
  BSh: ['Hot semi-arid', 'dry'],
  BSk: ['Cold semi-arid', 'dry'],
  BWh: ['Hot desert', 'dry'],
  BWk: ['Cold desert', 'dry'],
  ET: ['Alpine tundra', 'cold'],
  EF: ['Ice cap', 'cold'],
  Af: ['Tropical rainforest', 'trop'],
  Am: ['Tropical monsoon', 'trop'],
  Aw: ['Tropical savanna', 'trop'],
  As: ['Tropical, dry summer', 'trop'],
  Cwc: ['Subtropical highland, cool summer', 'cool'],
  Dsd: ['Subarctic, dry summer, very cold winter', 'cold'],
  Dwa: ['Continental, hot summer, dry winter', 'cont'],
  Dwc: ['Subarctic, dry winter', 'cold'],
  Dwd: ['Extreme subarctic, dry winter', 'cold']
};
var KOPPEN_T = null; // descriptions: /data/koppen.json, loaded once on first use

var CLIMATE_GROUPS = [['med', 'Mediterranean'], ['mild', 'Mild and oceanic'], ['cont', 'Continental'], ['cool', 'Cool and damp'], ['cold', 'Cold, subarctic or alpine'], ['dry', 'Dry or semi-arid'], ['trop', 'Tropical']];
function climateOf(r) { var k = r.x && r.x.kg; if (k && KOPPEN[k] && !KOPPEN_T) { KOPPEN_T = {}; getJSON('/data/koppen.json?v=' + VERSION).then(function (d) { KOPPEN_T = d || {}; }, function () {}); } return k && KOPPEN[k] ? { code: k, name: KOPPEN[k][0], text: (KOPPEN_T && KOPPEN_T[k]) || '', group: KOPPEN[k][1] } : null; }
function terrainOf(r) {
  var x = r.x || {}; if (!fin(x.alt)) return null;
  var a = x.alt, rel = x.relief || 0;
  var cls = a > 1300 || rel > 1500 ? 'alpine' : a > 700 || rel > 800 ? 'mountains' : a > 350 || rel > 300 ? 'hills' : 'flat';
  var name = { alpine: 'High mountains', mountains: 'Mountainous', hills: 'Hilly', flat: 'Flat or gently rolling' }[cls];
  return { cls: cls, name: name, alt: a, relief: rel };
}
/* daylight and sunset, computed from latitude and longitude (NOAA solar formulas, accurate to a few minutes) */
var TZ = { PT: 0, IE: 0, UK: 0, IS: 0, FI: 2, EE: 2, LV: 2, LT: 2, RO: 2, BG: 2, EL: 2, CY: 2 };
function tzOf(r) { var z = tzOffsetAt(r, false); if (z != null) return z; if (r.country === 'PT' && r.lon < -20) return -1; if (r.country === 'ES' && r.lon < -13) return 0; return TZ[r.country] != null ? TZ[r.country] : 1; }
/* outside Europe every place carries its IANA time zone (GeoNames); the browser knows the offset on any date, summer time included */
var TZOFF = {};
function tzOffsetAt(r, summer) {
  var tz = r && r.x && r.x.tz; if (!tz || typeof Intl === 'undefined') return null;
  var key = tz + (summer ? 'S' : 'W'); if (key in TZOFF) return TZOFF[key];
  var v = null;
  try {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date(Date.UTC(2026, summer ? 5 : 11, 21, 12)));
    var t = (p.filter(function (x) { return x.type === 'timeZoneName'; })[0] || {}).value || '', m = /GMT([+-])(\d+)(?::(\d+))?/.exec(t);
    v = t === 'GMT' ? 0 : m ? (m[1] === '-' ? -1 : 1) * (+m[2] + (+m[3] || 0) / 60) : null;
  } catch (e) { v = null; }
  TZOFF[key] = v; return v;
}
function sunDay(r, summer) {
  if (!fin(r.lat)) return null;
  var d = (summer ? 23.44 : -23.44) * (r.lat < 0 ? -1 : 1) * Math.PI / 180, f = r.lat * Math.PI / 180, h0 = -0.833 * Math.PI / 180;   // 2.15.24: winter is June south of the equator (audit: Sydney)
  var c = (Math.sin(h0) - Math.sin(f) * Math.sin(d)) / (Math.cos(f) * Math.cos(d));
  var len = c <= -1 ? 24 : c >= 1 ? 0 : 2 * Math.acos(c) * 180 / Math.PI / 15;
  var eot = summer ? -1.8 : 1.6; // minutes, equation of time at the solstices
  var exact = tzOffsetAt(r, summer), noonUtc = 12 - r.lon / 15 - eot / 60, tz = exact != null ? exact : tzOf(r) + (summer && r.country !== 'IS' ? 1 : 0);
  return { len: len, set: len >= 24 || len <= 0 ? null : noonUtc + len / 2 + tz, rise: len >= 24 || len <= 0 ? null : noonUtc - len / 2 + tz };
}
function clock(h) { if (!fin(h)) return '–'; h = (h + 24) % 24; var m = Math.round(h * 60); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
function growth5(r) { var t = r.trend, fr = r.factorRaw || {}; var v = t && fin(t.population_5y_pct) ? t.population_5y_pct : fr.common_population_growth_5y; return fin(v) ? v : null; }

/* the catalogue: k, label, unit, value getter, direction for "near is nice" (-1) or "more is more" (1), source id */
var PARAMS = [
  { k: 'pop', label: 'Residents', unit: '', get: function (r) { return r.popNow; }, dir: 1, src: 'stat', group: 'people' },
  { k: 'dens', label: 'Residents per km²', unit: '', get: function (r) { return r.area_km2 > 0 && r.popNow ? r.popNow / r.area_km2 : r.density; }, dir: 1, src: 'stat', group: 'people' },
  { k: 'area', label: 'Land area', unit: 'km²', get: function (r) { return r.area_km2; }, dir: 1, src: 'stat', group: 'people', d: 1 },
  { k: 'g5', label: 'Population change, 5 years', unit: '%', get: growth5, dir: 1, src: 'stat', group: 'people', d: 1, signed: true },
  { k: 'pop10', label: 'Residents within 10 km', unit: '', get: function (r) { return (r.x || {}).pop10; }, dir: 1, src: 'own', group: 'people' },
  { k: 'nb10', label: 'Neighbouring places within 10 km', unit: '', get: function (r) { return (r.x || {}).nb10; }, dir: 1, src: 'own', group: 'people' },
  { k: 'c30', label: 'Residents within 30 km', unit: '', get: function (r) { return (r.factorRaw || {}).geo_catchment_30km; }, dir: 1, src: 'geo', group: 'people' },
  { k: 'city', label: 'Nearest city of 100,000+', unit: 'km', get: function (r) { return (r.factorRaw || {}).geo_major_city_km; }, dir: -1, src: 'geo', group: 'access', d: 0 },
  { k: 'air', label: 'Nearest hub airport', unit: 'km', get: function (r) { return (r.factorRaw || {}).geo_hub_airport_km; }, dir: -1, src: 'geo', group: 'access', d: 0, name: function (r) { return (r.geo || {}).hubAirport; } },
  { k: 'rail', label: 'Nearest main railway line', unit: 'km', get: function (r) { return (r.x || {}).rail_km; }, dir: -1, src: 'ne', group: 'access', d: 1 },
  { k: 'mway', label: 'Nearest motorway', unit: 'km', get: function (r) { return (r.x || {}).mway_km; }, dir: -1, src: 'ne', group: 'access', d: 1 },
  { k: 'cap', label: 'Distance to the capital', unit: 'km', get: function (r) { return (r.x || {}).cap_km; }, dir: -1, src: 'ne', group: 'access', d: 0, name: function (r) { return capitalOf(r.country); } },
  { k: 'border', label: 'Nearest land border', unit: 'km', get: function (r) { return (r.x || {}).border_km; }, dir: -1, src: 'ne', group: 'access', d: 0, name: function (r) { return (r.x || {}).border; } },
  { k: 'coast', label: 'Distance to the sea', unit: 'km', get: function (r) { return seaKm(r); }, dir: -1, src: 'geo', group: 'nature', d: 0 },
  { k: 'lake', label: 'Nearest large lake', unit: 'km', get: function (r) { return (r.x || {}).lake_km; }, dir: -1, src: 'ne', group: 'nature', d: 1, name: function (r) { return (r.x || {}).lake; } },
  { k: 'river', label: 'Nearest major river', unit: 'km', get: function (r) { return (r.x || {}).river_km; }, dir: -1, src: 'ne', group: 'nature', d: 1, name: function (r) { return (r.x || {}).river; } },
  { k: 'port', label: 'Nearest seaport', unit: 'km', get: function (r) { return (r.x || {}).port_km; }, dir: -1, src: 'ne', group: 'nature', d: 0, name: function (r) { return (r.x || {}).port; } },
  { k: 'alt', label: 'Surrounding terrain height', unit: 'm', get: function (r) { return (r.x || {}).alt; }, dir: 1, src: 'terrain', group: 'nature', d: 0 },
  { k: 'relief', label: 'Height range within 15 km', unit: 'm', get: function (r) { return (r.x || {}).relief; }, dir: 1, src: 'terrain', group: 'nature', d: 0 },
  { k: 'metro', label: 'Distance to the centre of its greater area', unit: 'km', get: function (r) { return (r.x || {}).metro_km; }, dir: -1, src: 'ne', group: 'access', d: 0, name: function (r) { return (r.x || {}).metro ? 'Greater ' + r.x.metro : null; } },
  { k: 'dayw', label: 'Daylight on the shortest day', unit: 'h', get: function (r) { var a = sunDay(r, false), b = sunDay(r, true); return a && b ? Math.min(a.len, b.len) : null; }, dir: 1, src: 'sun', group: 'sky' },
  { k: 'days', label: 'Daylight on the longest day', unit: 'h', get: function (r) { var a = sunDay(r, false), b = sunDay(r, true); return a && b ? Math.max(a.len, b.len) : null; }, dir: 1, src: 'sun', group: 'sky' },
  { k: 'setw', label: 'Sunset in late December', unit: 'clock', get: function (r) { var s = sunDay(r, false); return s && s.set; }, dir: 1, src: 'sun', group: 'sky' },
  { k: 'sets', label: 'Sunset in late June', unit: 'clock', get: function (r) { var s = sunDay(r, true); return s && s.set; }, dir: 1, src: 'sun', group: 'sky' },
  /* r28: Finland, price per m² of older homes in housing companies (Statistics Finland 13mx) */
  { k: 'fim2', label: 'Older flats and terraced houses, price per m²', unit: 'eur', get: function (r) { return (r.x || {}).fi_m2; }, dir: -1, src: 'statfi', group: 'people', name: function (r) { return (r.x || {}).fi_m2_y ? 'sales in ' + r.x.fi_m2_y : null; } },
  /* r29: official prices, Austria, Belgium, Netherlands (facts; never scored) */
  { k: 'atland', label: 'Building land, price per m²', unit: 'eur', get: function (r) { return (r.x || {}).at_land_m2; }, dir: -1, src: 'statat', group: 'people' },
  { k: 'atflat', label: 'Newer flats in the district, price per m²', unit: 'eur', get: function (r) { return (r.x || {}).at_flat_m2; }, dir: -1, src: 'statat', group: 'people' },
  { k: 'behouse', label: 'Houses sold, median price', unit: 'eur', get: function (r) { return (r.x || {}).be_house_med; }, dir: -1, src: 'statbel', group: 'people' },
  { k: 'beflat', label: 'Flats sold, median price', unit: 'eur', get: function (r) { return (r.x || {}).be_flat_med; }, dir: -1, src: 'statbel', group: 'people' },
  { k: 'nlwoz', label: 'Average home value (WOZ)', unit: 'eur', get: function (r) { return (r.x || {}).nl_woz; }, dir: -1, src: 'cbswoz', group: 'people' },
  /* r28: fixed broadband (France: Arcep, June 2026) */
  { k: 'bb100', label: 'Homes and premises that can get 100 Mbit/s', unit: '%p', get: function (r) { return (r.x || {}).bb100_pct; }, dir: 1, src: 'arcep', group: 'access' },
  { k: 'ftth', label: 'Homes and premises that can get fibre', unit: '%p', get: function (r) { return (r.x || {}).ftth_pct; }, dir: 1, src: 'arcep', group: 'access' },
  /* r35: one definition across Europe: EU Census 2021 per municipality, degree of urbanisation, GISCO hospitals and schools, DVF (France) */
  { k: 'c21kids', label: 'Children under 15 (Census 2021)', unit: '%', get: function (r) { return (r.x || {}).c21_kids; }, dir: 0, src: 'c21', group: 'people' },
  { k: 'c21old', label: 'Residents aged 65 and over (Census 2021)', unit: '%', get: function (r) { return (r.x || {}).c21_old; }, dir: 0, src: 'c21', group: 'people' },
  { k: 'c21moved', label: 'New arrivals within a year (Census 2021)', unit: '%', get: function (r) { return (r.x || {}).c21_moved; }, dir: 0, src: 'c21', group: 'people' },
  { k: 'c21born', label: 'Residents born abroad (Census 2021)', unit: '%', get: function (r) { return (r.x || {}).c21_foreign; }, dir: 0, src: 'c21', group: 'people' },
  { k: 'c21work', label: 'In work per 100 aged 15 to 64 (Census 2021)', unit: '', get: function (r) { return (r.x || {}).c21_work; }, dir: 1, src: 'c21', group: 'people' },
  { k: 'hospkm', label: 'Nearest hospital', unit: 'km', get: function (r) { return (r.x || {}).hosp_km; }, dir: -1, src: 'gisco', group: 'access' },
  { k: 'school2km', label: 'Nearest secondary school', unit: 'km', get: function (r) { return (r.x || {}).school2_km; }, dir: -1, src: 'gisco', group: 'access' },
  { k: 'dvfm2', label: 'Homes sold since 2021, median price per m²', unit: 'eur', get: function (r) { return (r.x || {}).dvf_m2; }, dir: -1, src: 'dvf', group: 'people' },
  /* r28: measured climate normals 1970-2000 (WorldClim 2.1, about 18 km grid) */
  { k: 'wchi', label: 'Warmest month, average daily high', unit: '°C', get: function (r) { return (r.x || {}).wc_hi; }, dir: 1, src: 'wc', group: 'sky' },
  { k: 'wclo', label: 'Coldest month, average nightly low', unit: '°C', get: function (r) { return (r.x || {}).wc_lo; }, dir: 1, src: 'wc', group: 'sky' },
  { k: 'wcpr', label: 'Rain and snow in a year', unit: 'mm', get: function (r) { return (r.x || {}).wc_pr; }, dir: -1, src: 'wc', group: 'sky' },
  { k: 'wcsun', label: 'Solar energy, average day', unit: 'kWh', get: function (r) { var v = (r.x || {}).wc_sun; return fin(v) ? v / 10 : null; }, dir: 1, src: 'wc', group: 'sky' }
];
var PARAM = {}; PARAMS.forEach(function (p) { PARAM[p.k] = p; });
var PARAM_SOURCES = {
  stat: 'Official statistics (Eurostat LAU statistics, Swiss FSO, Statistics Austria)',
  world: 'GeoNames places and population (CC BY 4.0)',
  ne: 'Computed from Natural Earth 1:10m (public domain)',
  terrain: 'Mapzen terrain, 5 arc-minute grid (coarse: describes the surroundings, not the village itself)',
  sun: 'Computed from latitude, longitude and the local time zone (NOAA solar formulas)',
  statat: 'STATISTIK AUSTRIA, Immobiliendurchschnittspreise 2025 (sales 2021–2025 at 2025 prices)',
  statbel: 'Statbel, real estate prices by municipality (CC BY 4.0)',
  cbswoz: 'CBS, average WOZ value of homes on 1 January, table 85036NED (CC BY 4.0)',
  statfi: 'Statistics Finland, prices of dwellings in housing companies, table 13mx (CC BY 4.0)',
  arcep: 'Arcep, Ma connexion internet, status June 2026 (Licence Ouverte 2.0)',
  c21: 'Eurostat, EU Census 2021 population grids, summed per municipality',
  gisco: 'Eurostat GISCO healthcare and education facilities, from national registers',
  dvf: 'DGFiP, Demandes de valeurs foncières (DVF), sales since 2021 (Licence Ouverte 2.0)',
  wc: 'WorldClim 2.1 climate normals 1970–2000, about 18 km grid (Fick and Hijmans 2017, CC BY 4.0)'
};
function capitalOf(cc) { var sh = SHARDS[cc]; return sh && sh.extra && sh.extra.capital; }
function pval(r, k) { var p = PARAM[k]; if (!p) return null; var v = p.get(r); return fin(v) ? v : null; }
function pfmt(k, v) {
  var p = PARAM[k]; if (!fin(v)) return '–';
  if (p.unit === 'km') return v < 1 ? 'under 1 km' : fmt(v, v < 10 ? 1 : 0) + ' km';
  if (p.unit === '%') return signed(v, 1) + '%';
  if (p.unit === 'm') return fmt(Math.round(v / 10) * 10) + ' m';
  if (p.unit === 'eur') return 'EUR ' + fmt(v);
  if (p.unit === '%p') return fmt(v) + '%';
  if (p.unit === '°C') return (v < 0 ? '−' : '') + fmt(Math.abs(v)) + ' °C';
  if (p.unit === 'mm') return fmt(v) + ' mm';
  if (p.unit === 'kWh') return fmt(v, 1) + ' kWh/m²';
  if (p.unit === 'km²') return fmt(v, v < 10 ? 1 : 0) + ' km²';
  if (p.unit === 'h') { if (v >= 24) return '24 h (midnight sun)'; if (v <= 0) return 'none (polar night)'; var hm = Math.round(v * 60); return Math.floor(hm / 60) + ' h ' + ('0' + hm % 60).slice(-2) + ' min'; }
  if (p.unit === 'clock') return clock(v);
  return fmtInt(v);
}
/* percentile within the place's own country (0 = lowest value, 100 = highest) */
function pctOf(r, k) {
  var sh = SHARDS[r.country]; if (!sh) return null;
  sh._pct = sh._pct || {};
  var arr = sh._pct[k];
  if (!arr) { arr = []; sh.records.forEach(function (o) { var v = pval(o, k); if (v != null) arr.push(v); }); arr.sort(function (a, b) { return a - b; }); sh._pct[k] = arr; }
  var v = pval(r, k); if (v == null || !arr.length) return null;
  var lo = 0, hi = arr.length; while (lo < hi) { var m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; }
  var lo2 = lo, hi2 = arr.length; while (lo2 < hi2) { var m2 = (lo2 + hi2) >> 1; if (arr[m2] <= v) lo2 = m2 + 1; else hi2 = m2; }
  return Math.round(100 * ((lo + lo2) / 2) / arr.length);
}
function valueAtPct(cc, k, pct) { var sh = SHARDS[cc]; if (!sh) return null; pctOf(sh.records[0] || {}, k); var arr = sh._pct && sh._pct[k]; if (!arr || !arr.length) return null; return arr[Math.min(arr.length - 1, Math.floor(pct / 100 * arr.length))]; }

/* map layers for parameters: colour by position within the country; "near is nice" layers are inverted */
var PLAYERS = [['p:city', 'Close to a big city', 'city'], ['p:rail', 'Close to a railway', 'rail'], ['p:lake', 'Close to a lake', 'lake'], ['p:coast', 'Close to the sea', 'coast'], ['p:alt', 'Terrain height', 'alt'], ['p:relief', 'Mountainous terrain', 'relief'], ['p:pop10', 'Residents within 10 km', 'pop10'], ['p:g5', 'Population growth', 'g5'], ['p:border', 'Close to a border', 'border'], ['p:cap', 'Close to the capital', 'cap'], ['p:dayw', 'Winter daylight', 'dayw'], ['p:setw', 'Late winter sunsets', 'setw'], ['p:wclo', 'Mild winters', 'wclo'], ['p:wchi', 'Warm summers', 'wchi'], ['p:wcpr', 'Dry climate', 'wcpr'], ['p:wcsun', 'Sunny climate', 'wcsun'], ['p:bb100', 'Fast broadband', 'bb100'], ['p:fim2', 'Home prices (Finland)', 'fim2'], ['p:atland', 'Building land (Austria)', 'atland'], ['p:behouse', 'House prices (Belgium)', 'behouse'], ['p:nlwoz', 'Home values (Netherlands)', 'nlwoz']];
function playerKey(layer) { var m = /^p:(.+)$/.exec(layer || ''); return m ? m[1] : null; }
function paramSurface(r, k) { var pc = pctOf(r, k); if (pc == null) return null; return PARAM[k].dir < 0 ? 100 - pc : pc; }

/* filters on parameters (in addition to the original ones) */
var XFILTERS = [
  { k: 'railKm', label: 'Railway line within', max: 30, step: 1, unit: 'km', test: function (r, v) { var x = pval(r, 'rail'); return x != null && x <= v; } },
  { k: 'mwayKm', label: 'Motorway within', max: 40, step: 1, unit: 'km', test: function (r, v) { var x = pval(r, 'mway'); return x != null && x <= v; } },
  { k: 'lakeKm', label: 'Large lake within', max: 60, step: 1, unit: 'km', test: function (r, v) { var x = pval(r, 'lake'); return x != null && x <= v; } },
  { k: 'borderKm', label: 'Land border within', max: 100, step: 5, unit: 'km', test: function (r, v) { var x = pval(r, 'border'); return x != null && x <= v; } },
  { k: 'pop10Min', label: 'Residents within 10 km, at least', max: 500000, step: 10000, unit: '', test: function (r, v) { var x = pval(r, 'pop10'); return x != null && x >= v; } },
  { k: 'daywMin', label: 'Winter daylight, at least', max: 10, step: 0.5, unit: 'h', test: function (r, v) { var x = pval(r, 'dayw'); return x != null && x >= v; } },
  /* r28: measured climate; the slider spans the country's own range, the end marked 'any' switches the filter off; temperatures are stored +100 so that 0 °C stays a real choice */
  { k: 'loMin', label: 'Winter nights, coldest month at least', p: 'wclo', off: 'min', enc: 100, step: 1, unit: '°C', test: function (r, v) { var x = pval(r, 'wclo'); return x != null && x >= v - 100; } },
  { k: 'hiMax', label: 'Summer days, warmest month at most', p: 'wchi', off: 'max', enc: 100, step: 1, unit: '°C', test: function (r, v) { var x = pval(r, 'wchi'); return x != null && x <= v - 100; } },
  { k: 'prMax', label: 'Rain and snow a year, at most', p: 'wcpr', off: 'max', enc: 0, step: 50, unit: 'mm', test: function (r, v) { var x = pval(r, 'wcpr'); return x != null && x <= v; } }
];
var XF = {}; XFILTERS.forEach(function (f) { XF[f.k] = f; });
function terrainPass(r) { if (!S.terrain) return true; var t = terrainOf(r); return !!t && S.terrain.split(',').indexOf(t.cls) >= 0; }
function climatePass(r) { if (!S.climate) return true; var c = climateOf(r); return !!c && S.climate.split(',').indexOf(c.group) >= 0; }
function xfiltersPass(r) {
  for (var i = 0; i < XFILTERS.length; i++) { var f = XFILTERS[i], v = S.f[f.k]; if (v && !f.test(r, v)) return false; }
  return terrainPass(r) && climatePass(r);
}
function xfilterCount() { return XFILTERS.filter(function (f) { return S.f[f.k]; }).length + (S.terrain ? 1 : 0) + (S.climate ? 1 : 0); }
