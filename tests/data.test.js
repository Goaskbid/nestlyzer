// Data integrity checks for the built shards.
const fs = require('fs'), path = require('path'); const D = require('../src/data.js');
const root = path.join(__dirname, '..'); const meta = JSON.parse(fs.readFileSync(path.join(root, 'data/meta.json')));
let n = 0, act = 0, located = 0, nuts = 0, fail = 0, sup = 0; const by = {};
let nw = 0, nw2 = 0, nw3 = 0, nw4 = 0; const NEW214 = ['RU',  'TR',  'VN',  'TH',  'SA',  'PH',  'AR',  'CO',  'EG'];
const NEW237 = ['UY', 'CL', 'PE', 'EC', 'CR', 'PA', 'DO', 'QA', 'KW', 'OM', 'BH', 'JO', 'KZ', 'UZ', 'GE', 'AM', 'ET', 'KE', 'NG', 'GH', 'CI', 'IR', 'BD', 'PK', 'ME', 'BA'];   // r37, 13 Dec 2026
for (const c of meta.countries) { const r = D.hydrate(JSON.parse(fs.readFileSync(path.join(root, `data/c/${c.cc}.json`)))); if (c.world) { if (['US', 'CA', 'JP', 'KR', 'TW', 'HK', 'SG', 'AU', 'NZ', 'IL'].includes(c.cc)) nw += r.length; else if (NEW214.includes(c.cc)) nw3 += r.length; else if (NEW237.includes(c.cc)) nw4 += r.length; else nw2 += r.length; } else n += r.length; r.forEach(x => { if (x.superseded) { sup++; return; } by[x.name + '|' + x.country] = x; act++; if (Number.isFinite(x.lat)) located++; if (x.n3) nuts++; }); if (r.length !== c.nAll || r.filter(x => !x.superseded).length !== c.n) { fail++; console.log('FAIL count', c.cc); } }
function ok(cond, msg) { if (!cond) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); }
ok(n === 99995, `all 99,993 legacy records plus 2 added successors (BCP, Dorset) present (${n}), ${sup} flagged as superseded`);
ok(nw === 29939, `the 10 countries outside Europe hold 29,939 places (${nw}; 31 Tokyo neighbourhoods are inside the corrected ward entries)`);
ok(nw2 === 10538, `the 9 countries added in 2.12.1 hold 10,538 places (${nw2})`);
ok(nw4 === 4355 && NEW237.every((cc) => meta.countries.some((c) => c.cc === cc && c.world)), `the 26 countries added in r37 hold 4,355 places (${nw4})`);
ok(nw3 === 6591 && NEW214.every((cc) => meta.countries.some((c) => c.cc === cc && c.world)), `the 9 countries added in 2.14 hold 6,591 places (Tabuk, Philippines, was listed twice) (${nw3})`);
ok(sup === 1531, 'superseded: older generations of the same municipality (455), the 2.8 roster repair from official change records (1013), the Swiss mergers 2021-2026 from the BFS register (62, Turgi-Baden included) and Ostrowice, Poland (abolished 2019)');
ok(located <= act && located / act > 0.98, `located share ${(100 * located / act).toFixed(2)}% of ${act} active places (all ${meta.countries.length} countries)`);
ok(nuts >= n + nw - sup - 1, `NUTS3 or region assigned to ${nuts} of ${n + nw}`);
const z = by['Zürich|CH'], nice = by['Nice|FR'], mei = by['Meilen|CH'];
ok(z.factorRaw.geo_hub_airport_km < 15, `Zürich hub airport ${z.factorRaw.geo_hub_airport_km} km`);
ok(nice.factorRaw.geo_coast_km < 3, `Nice coast ${nice.factorRaw.geo_coast_km} km`);
ok(mei.factorRaw.geo_major_city_km > 10 && mei.factorRaw.geo_major_city_km < 20, `Meilen to 100k city ${mei.factorRaw.geo_major_city_km} km`);
ok(z.factorScores.single_income_tax_100k != null && z.trend && z.trend.annual_population.length >= 6, `Swiss tax factors and the ${z.trend.annual_population[0].year}-${z.trend.annual_population.slice(-1)[0].year} trend kept`);
console.log(fail ? `${fail} FAIL` : 'data checks: all pass'); process.exitCode = fail ? 1 : 0;
