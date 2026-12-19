import {validateEmblems} from './validate_emblems.mjs';
import { withArticles } from './prose.mjs';
import { AUDIENCE } from './audience.mjs';
import {placeStory, rankingTake, countryStory, regionStory} from './voice.mjs';
import {placeStoryRich} from './voice_place.mjs';
// Nestlyzer static site build: bundles the app shell and renders the SEO pages.
//   node build/build_site.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildInsights } from './insights.mjs';
import { buildAtlas } from './atlas.mjs';
import { worldPage } from './world_page.mjs';
import { policyPages } from './policy_pages.mjs';
import { megaZones, megaMembership } from './megazones.mjs';
import { evidenceDepth } from './evidence_depth.mjs';
import { regionMapper, MAPS, worldMap } from './region_maps.mjs';
import { outcomeChecks } from './outcome_checks.mjs';
import { borders } from './borders.mjs';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
require('./apply_evidence_policy.cjs')(ROOT);
{const {spawnSync}=await import('node:child_process');const c=spawnSync('python3',['build/ingest_measured_climate.py','--root',ROOT],{cwd:ROOT,stdio:'inherit'});if(c.status!==0)throw Error('Measured climate context ingestion failed');}
// The native builder and the all-place expansion run in separate processes.
// This bounds peak memory on 4 GiB machines and prevents the parent retaining every rank.
const needFullSEO=process.env.NZ_FULL_SEO==='1'||(process.env.NZ_FULL_SEO!=='0'&&fs.existsSync(path.join(ROOT,'build/seo.enabled')));
if(needFullSEO&&process.env.NZ_NATIVE_ONLY!=='1'&&process.env.NZ_BUNDLES_ONLY!=='1'){
 const {spawnSync}=await import('node:child_process');
 const steps=[{args:['--expose-gc',fileURLToPath(import.meta.url)],env:{...process.env,NZ_NATIVE_ONLY:'1'}},{args:['--expose-gc','build/seo_expand.mjs','--root','.','--out','.','--cache','.cache/seo'],env:process.env},{args:['build/fingerprint_data.mjs'],env:process.env}];
 for(const step of steps){const r=spawnSync(process.execPath,step.args,{cwd:ROOT,stdio:'inherit',env:step.env});if(r.status!==0){console.error('Build stage failed',step.args[0],r.signal||r.status);process.exit(r.status||1);}}
 process.exit(0);
}
validateEmblems(ROOT);
const OFFLINE_BUILD = process.env.NZ_OFFLINE_BUILD === '1';
const offlineTools = OFFLINE_BUILD ? require('./offline_tools.cjs') : null;
const terser = OFFLINE_BUILD ? offlineTools.terser : require('terser');
const esbuild = OFFLINE_BUILD ? offlineTools.esbuild : require('esbuild');
const topojson = OFFLINE_BUILD ? require('../vendor/topojson-client.min.js') : require('topojson-client');
if (OFFLINE_BUILD) console.log('Build backend: audited token-preserving offline tools; no mangling; original geometry retained.');
// The Lab is rebuilt from the exact release inputs, before public pages use its claims.
require('./build_evidence_lab.js').generate({ifNeeded:true});
const Engine = require(path.join(ROOT, 'src/engine.js'));
const NestData = require(path.join(ROOT, 'src/data.js'));

const VERSION = process.env.NZ_VERSION || JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;   // 2.15.24: one source of truth (audit: 2.15.23 shipped with 2.15.22 asset identity)
const SITE = 'https://nestlyzer.com';
// r14 SEO: Wikidata item per place from the coat-of-arms collection (matched by official code), named as sameAs in Place markup
const PLACE_QID = (() => { try { return JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(ROOT, 'build/source/arms/place_wikidata.json.gz'))).toString()); } catch (e) { return {}; } })();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
/* Static pages: emoji in text become our inline line icons at build time (2.10.1); the app swaps the rest at run time. */
const EMOJI_ALL = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/icons/emoji_icons.json'), 'utf8'));
const EMOJI_RX = new RegExp('(' + Object.keys(EMOJI_ALL.map).join('|') + ')️?', 'g');
const emojiSvg = (html, lazy) => {
  const keep = []; // scripts, styles, titles, options and textareas stay exactly as written
  const h = html.replace(/<(script|style|title|option|textarea)\b[\s\S]*?<\/\1>/gi, (m) => '\u0000' + (keep.push(m) - 1) + '\u0000');
  const out = h.split(/(<[^>]*>)/).map((part) => part.charAt(0) === '<' ? part : part.replace(EMOJI_RX, (m, e) => lazy ? m : `<span class="ei" aria-hidden="true"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${EMOJI_ALL.icons[EMOJI_ALL.map[e]]}</svg></span>`)).join('');
  return out.replace(/\u0000(\d+)\u0000/g, (m, n) => keep[+n]);
};
const write = (p, s) => { const f = path.join(ROOT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (s) => NestData.translit(String(s || '')).replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[łŁ]/g, 'l').replace(/[đĐð]/g, 'd').replace(/þ/g, 'th').replace(/œ/g, 'oe').replace(/ı/g, 'i').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmtInt = (v) => Number.isFinite(v) ? Math.round(v).toLocaleString('en-GB') : '–';
const fmt = (v, d = 0) => Number.isFinite(v) ? Number(v).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }) : '–';
const signed = (v, d = 1) => Number.isFinite(v) ? (v > 0 ? '+' : '') + fmt(v, d) : '–';
const FLAG = { EL: 'GR', UK: 'GB' };
const PICON = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, 'build/icons/icons.json'), 'utf8')))
  .map(([k, v]) => [k, String(v).replace(/\s*\/>\s*/g, '/>').replace(/>\s+</g, '><')]));  // same SVG, no whitespace between elements
// stroke styling for .pico lives in base.css (every built page loads it), so each icon carries only its paths
const ico = (k, size = 20) => `<svg class="pico" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${PICON[k] || PICON.self_fit}</svg>`;
const flagImg = (cc, h = 14) => `<img class="flag" src="/assets/flags/${cc.toLowerCase()}.png" alt="" width="${(cc.toUpperCase() === 'CH' ? h : Math.round(h * 4 / 3))}" height="${h}" loading="lazy" decoding="async">`;
const flag = (cc) => { cc = FLAG[cc] || cc; return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65); };
const km = (a, b) => { const R = 6371, la1 = a[1] * Math.PI / 180, la2 = b[1] * Math.PI / 180, dl = la2 - la1, dn = (b[0] - a[0]) * Math.PI / 180; const h = Math.sin(dl / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const stripParen = (s) => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/,\s*(Stadt|Markt|Gemeinde|Landeshauptstadt|Hansestadt)$/i, '').trim();
const TODAY = new Date().toISOString().slice(0, 10);

// ------------------------------------------------------------------ data
const meta = JSON.parse(read('data/meta.json'));
const DEPTHC = [['local', 'own place', '#1e6fd9'], ['district', 'district', '#35a6a3'], ['region', 'region', '#86c9a2'], ['national', 'national', '#e8b53a'], ['est', 'modelled', '#c9ced3']];
const depthBar = (d) => { const t = DEPTHC.reduce((a, [k]) => a + (d[k] || 0), 0); if (!t) return ''; return `<span class="dd-bar" role="img" aria-label="${DEPTHC.filter(([k]) => d[k]).map(([k, l]) => d[k] + ' ' + l).join(', ')}">${DEPTHC.filter(([k]) => d[k]).map(([k, l, c]) => `<i style="width:${(100 * d[k] / t).toFixed(1)}%;background:${c}" title="${d[k]} ${l}"></i>`).join('')}</span>`; };
let RMX = null; const RM = () => RMX || (RMX = regionMapper({ ROOT, topojson, meta, loadRecs: (cc) => loadCountry(cc).recs, esc }));   // r34 region maps, built once on first use
const engine = new Engine(meta, { method: 'v2' });
// Immutable build-time memoization only; the browser retains content-sensitive invalidation.
{const fn=engine.categories.bind(engine),memo=new WeakMap();engine.categories=r=>{if(!memo.has(r))memo.set(r,fn(r));return memo.get(r);};}
const cfg = meta.config;
const countries = meta.countries.slice().sort((a, b) => a.name.localeCompare(b.name));   // 2.15: no country pinned first (global site)
const SH = {};
const KG = { Csa: 'Mediterranean, hot summer', Csb: 'Mediterranean, warm summer', Cfa: 'Humid subtropical', Cfb: 'Oceanic', Cfc: 'Subpolar oceanic', Dfa: 'Continental, hot summer', Dfb: 'Continental, warm summer', Dfc: 'Subarctic', Dsb: 'Continental, dry warm summer', Dsc: 'Subarctic, dry summer', BSh: 'Hot semi-arid', BSk: 'Cold semi-arid', BWh: 'Hot desert', BWk: 'Cold desert', ET: 'Alpine tundra', EF: 'Ice cap' };
let loadedCountry=null;
const thinCountries=Object.create(null);
function thinRecord(r) {
 const z={};for(const k of ['id','oid','official_id','country','countryName','name','officialName','latin','rc','n1','n2','n3','population','popNow','popYear','area_km2','density','lat','lon','sourceConfidence','availableFactorCount','dataReadiness','canton','cantonName','region_code','region','whole','geo','x','trend'])if(r[k]!==undefined)z[k]=r[k];return z;
}
function thinRows(rows, lookup){return rows.map(x=>({id:x.id,r:lookup.get(x.r.id),rank:x.rank,overall:x.overall,coverage:x.coverage,upper:x.upper,thin:x.thin}));}
function loadCountry(cc) {
  if (loadedCountry?.cc === cc) return loadedCountry.value;
  const c = countries.find(x=>x.cc===cc);
  const sh = JSON.parse(read(`data/c/${c.cc}.json`)), all = NestData.hydrate(sh);
  const xs = JSON.parse(read(`data/x/${c.cc}.json`));
  if (!xs || !xs.cols || !Array.isArray(xs.strs) || Object.values(xs.cols).some(a => !Array.isArray(a) || a.length !== all.length)) throw Error('Invalid required supplement: '+c.cc);
  if (xs) { const NM = { kg: 1, lake: 1, river: 1, port: 1, iport: 1, mport: 1, chem: 1, border: 1, metro: 1, land: 1, sea: 1, shore: 1 }; all.forEach((r, i) => { const o = {}; for (const k in xs.cols) { const v = xs.cols[k][i]; if (v != null) o[k] = NM[k] ? xs.strs[v] : v; } r.x = o; NestData.fixShore(r); }); }
  if (sh.world && sh.world.whole) { const wh = new Set(sh.world.whole.map(String)); all.forEach((r) => { if (wh.has(String(r.oid))) r.whole = true; }); }
  const value = { sh: {nuts:sh.nuts}, recs: all.filter((r) => !r.superseded), capital: xs && xs.capital };
  loadedCountry={cc,value};return value;
}
for(const c of countries) Object.defineProperty(SH,c.cc,{enumerable:true,get(){return thinCountries[c.cc]||loadCountry(c.cc);}});

const profiles = [...cfg.order, ...(cfg.hhDormant || []).filter((k) => k === 'single')].filter((k) => engine.profiles[k]);   // 2.15.5: 'single' was merged but its country pages stay (their URLs are indexed)
const WORLD = cfg.worldCountries || [];
const CONTINENTS = [['North America', ['CA', 'MX', 'US']], ['Central America and the Caribbean', ['CR', 'DO', 'PA']], ['South America', ['AR', 'BR', 'CL', 'CO', 'EC', 'PE', 'UY']], ['Asia', ['BD', 'CN', 'HK', 'IN', 'ID', 'JP', 'KZ', 'MY', 'PK', 'PH', 'KR', 'SG', 'TW', 'TH', 'UZ', 'VN']], ['Oceania', ['AU', 'NZ']], ['Middle East', ['BH', 'IR', 'IL', 'JO', 'KW', 'OM', 'QA', 'SA', 'AE']], ['Africa', ['CI', 'EG', 'ET', 'GH', 'KE', 'MA', 'NG', 'ZA']]];
function countryGroupsB() {
  const used = new Set(), out = CONTINENTS.map(([g, ccs]) => [g, countries.filter((c) => ccs.includes(c.cc) && used.add(c.cc))]).filter(([, cs]) => cs.length);
  return [['Europe', countries.filter((c) => !used.has(c.cc))], ...out];
}

/* the landing picture holds eight profiles; the others show the closest of those (by weights) */
function heroNear(k, list) {
  const w = engine.profiles[k].weights || {}, cats = [...new Set([...Object.keys(w), ...list.flatMap((h) => Object.keys(engine.profiles[h].weights || {}))])];
  const v = (o) => cats.map((c) => o[c] || 0), a = v(w), na = Math.hypot(...a);
  let best = list[0], bs = -1;
  for (const h of list) { const b = v(engine.profiles[h].weights || {}), s = a.reduce((t, x, i) => t + x * b[i], 0) / (na * Math.hypot(...b) || 1); if (s > bs) { bs = s; best = h; } }
  return best;
}
const WHO8 = ['young_family', 'pensioner', 'remote', 'student', 'commuter', 'single_parent', 'expat_professional', 'coastal'];
// the globe on the start page holds these ten; the other households light it with the closest of them
const HERO_PROFILES = [...WHO8, 'business_owner', 'digital_native'];
const WHO_MORE = () => SHOWN.filter((k) => !WHO8.includes(k) && k !== 'self_fit').map((k) => [k, engine.profiles[k].name, heroNear(k, HERO_PROFILES)]);
// ------------------------------------------------------------------ the data catalogue (app modal and method page)
// SEO brief A9/R10: one clean URL per source (notes split off), readable names instead of internal IDs, no fake links
const srcURL = (u) => { u = String(u || '').trim().split(/[;\s]+(?:copy:|CC |licen)/i)[0].split(/;\s*/)[0].trim(); return /^https?:\/\/[^\s"<>]+$/.test(u) ? u : ''; };
const srcName = (n) => { n = String(n || '').trim(); if (!n) return ''; if (/^[A-Za-z0-9]+(_[A-Za-z0-9+]+)+$/.test(n) || /^[a-z0-9_+]+$/.test(n)) { const m = meta.sources[n]; return m && m.name ? m.name : n.replace(/[_+]+/g, ' ').replace(/\b(\w)/g, (c) => c.toUpperCase()); } return n; };
function buildCatalogue() {
  const C = JSON.parse(read('build/content/catalogue.json'));
  const scored = meta.factors.filter((x) => x.score_role === 'scored' || x.score_role === 'scored_access_proxy');
  const cover = {};
  for (const c of countries) for (const r of SH[c.cc].recs) { const fr = r.factorRaw || {}, fs = r.factorScores || {}; for (const f of scored) if (Number.isFinite(fr[f.id]) || Number.isFinite(fs[f.id])) (cover[f.id] = cover[f.id] || new Set()).add(c.cc); }
  const items = C.items.slice().map((x) => Object.assign({}, x, { src: srcName(x.src), url: srcURL(x.url) }));
  for (const f of scored) {
    const cs = cover[f.id] ? [...cover[f.id]] : []; if (!cs.length) continue;
    items.push({ g: 'factors', label: f.name, level: 'Varies by observation; inspect place evidence', cover: cs.length >= countries.length ? 'All ' + countries.length + ' countries' : cs.map((cc) => (countries.find((c) => c.cc === cc) || {}).name || cc).sort().join(', '), src: srcName(f.source_name), url: srcURL(f.source_url), period: f.source_period || '', score: 'yes (' + (meta.categoryLabels[f.category] || f.category).replace('Environment and climate', 'Green space').toLowerCase() + ')' });
  }
  return { note: C.note, items, missing: C.missing || [] };
}
const CATALOGUE = buildCatalogue();
function catalogueTable() {
  const py = (meta.population || {}).year || 2024, by = (meta.population || {}).base_year || py - 5;
  const per = (x) => String(x || '').replace('BASEYEAR', by).replace('POPYEAR', py);
  const heads = [['built', 'Built in, for every municipality'], ['factors', 'Scored factors'], ['country', 'Country facts'], ['live', 'Loaded live when you open a place']];
  return heads.map(([g, h]) => { const it = CATALOGUE.items.filter((o) => o.g === g); if (!it.length) return ''; return `<h3>${esc(h)}</h3><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>What</th><th>Level</th><th>Countries</th><th>Source and year</th><th>In the score</th></tr></thead><tbody>${it.map((o) => `<tr><td>${esc(o.label)}</td><td>${esc(o.level)}</td><td>${esc(o.cover)}</td><td>${o.url ? `<a href="${esc(o.url)}" rel="noopener">${esc(srcLabel(o.src))}</a>` : esc(srcLabel(o.src))}${o.period ? ', ' + esc(per(o.period)) : ''}</td><td>${esc(o.score)}</td></tr>`).join('')}</tbody></table></div>`; }).join('') +
    (CATALOGUE.missing.length ? `<h3>Coming next</h3><ul>${CATALOGUE.missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '');
}
const TOTAL = fmtInt(countries.reduce((a, c) => a + c.n, 0));
const EVD = evidenceDepth(ROOT, countries);   // r16 (audit NZ-AUD-12)
const MEGA_OF = megaMembership(SH);   // r18: place -> world-city district map
const PROFILE_COPY = {"young_family": "Families with young children: safe streets, schools and childcare nearby, room to grow and costs that leave something over.", "low_income": "Households on a tight budget: low housing pressure, modest taxes, basic services and a job market within reach.", "low_income_family": "Families on a tight budget: a solid family base and safety first, then the lowest costs that still work day to day.", "single_parent": "One parent, one income: childcare, safety, short everyday trips and costs that stay manageable.", "pensioner": "Couples after work: good health care, calm, safety, easy daily errands and a fair tax burden.", "single_pensioner": "Living alone in retirement: doctors close by, safety, services within walking distance and manageable costs.", "early_retiree": "Stopping work early: a pleasant setting, good health care, sensible taxes and a city within reach, without needing a local job market.", "single": "One working adult: jobs, a real centre, services and safety; a low tax rate alone does not win.", "young_professional": "Early in a career: access to a big job market, city services and transport at a cost that still works.", "dinks": "Two incomes, no children: job depth, restaurants and culture, quick connections to a larger centre.", "remote": "Working from home: calm surroundings, reasonable costs, good local services and a station or airport within reach.", "commuter": "Daily trips to work: a big job centre close by, plus calm and costs at home. Distances are straight lines, not timetables.", "car_free": "Life without a car: dense services, a centre within reach and public transport; remote places cannot win on scenery.", "student": "Studying: a university within reach, the right language area, affordable living and young services.", "first_home": "Buying a first home: affordable prices, new housing being built, a stable population and jobs nearby.", "budget": "Moving on the lowest budget: costs and housing pressure first, with enough services and access to stay practical.", "urban": "City life: amenities, jobs, transport and density; small remote places are left out.", "expat_professional": "Moving abroad for work: international jobs, services, a hub airport and safety. International-school data is not in yet.", "healthcare_first": "Health comes first: doctors and hospitals within reach, calm and safety, with practical services around.", "nature": "Nature first: open land, low density, a good climate and the basics nearby.", "rural_value": "Value in the countryside: lower costs and open land in smaller places that still have basic services.", "hnw": "A large budget: low taxes matter, but only together with safety, health care, services and quality of life.", "swiss_lottery": "A windfall: where it goes furthest after tax and still buys a good life. Tax detail is only joined for Switzerland.", "climate": "Planning for a changing climate: environment, water, safety, health care and long-term comfort.", "coastal": "Life by the water: the sea or a large lake close by first (Lake Zurich and Lake Ontario count as much as the Atlantic), then calm, health care, safety and costs. Places with no sea or large lake within 60 km are honestly left out.", "business_owner": "Running a company: a big market and talent within reach, an airport and a city for clients, taxes where they are measured, and safety. The national business climate is compared country by country.", "digital_native": "Young and online: city life, a young crowd, quick trips, jobs and costs that leave room."};
const TILE_BLURB = { commuter: 'Short, reliable trips to a big job centre, plus calm and costs', dinks: 'Two incomes, no children: jobs, city life and quick connections', expat_professional: 'International jobs, a hub airport and services that work in English', swiss_lottery: 'Where a windfall goes furthest after tax, with quality of life (tax detail in Switzerland)', hnw: 'Tax, safety, privacy and services for a large household budget', remote: 'Work from home: calm, costs, lifestyle and a station or airport within reach' };
const SHORT = { pensioner: 'Retirees', single_parent: 'Single parent', young_professional: 'Young professional', hnw: 'High net worth', expat_professional: 'Expat professional' };   // 2.15.6: start chips fit on a phone
const KEY_PROFILES = ['young_family', 'pensioner', 'remote', 'commuter', 'single', 'budget'];
// AUDIENCE lives in build/audience.mjs (r38: shared with the ranking pages' titles)
const NON_EU_CC = new Set(['US', 'CA', 'MX', 'BR', 'AR', 'CO', 'JP', 'KR', 'TW', 'HK', 'SG', 'AU', 'NZ', 'IL', 'CN', 'IN', 'ID', 'MY', 'PH', 'TH', 'VN', 'AE', 'SA', 'EG', 'MA', 'ZA', 'UY', 'CL', 'PE', 'EC', 'CR', 'PA', 'DO', 'QA', 'KW', 'OM', 'BH', 'JO', 'KZ', 'UZ', 'IR', 'BD', 'PK', 'ET', 'KE', 'NG', 'GH', 'CI']);   // r37: the countries added on 13 Dec 2026 (GE, AM, ME, BA count with Europe)   // SEO brief A6: one source for counts
const SHOWN = profiles.filter((k) => !(cfg.hhDormant || []).includes(k));   // 2.15.15: merged profiles are never listed (owner decision 8 Nov)
const PSLUG = Object.fromEntries(profiles.map((k) => [k, slugify(engine.profiles[k].name)]));

function regionLevel(cc) {
  if (cc === 'CH') return 'CH';
  if ((cfg.regionLevel || {})[cc]) return cfg.regionLevel[cc];
  const n1 = new Set(), n2 = new Set();
  for (const r of SH[cc].recs) if (r.n3) { n1.add(r.n1); n2.add(r.n2); }
  if (n2.size > 1 && n2.size <= 30) return 'n2';
  if (n1.size > 1) return 'n1';
  if (n2.size > 1) return 'n2';
  return 'none';
}
const nutsName = (cc, code) => (SH[cc].sh.nuts || {})[code] || code;
const regionOf = (r) => { if (r.country === 'CH') return { code: r.canton, name: r.cantonName }; const l = regionLevel(r.country); if (l === 'none') return null; const code = l === 'n1' ? r.n1 : r.n2; return code ? { code, name: nutsName(r.country, code) } : null; };
const localOf = (r) => r.country === 'CH' ? r.cantonName : nutsName(r.country, r.n3);
const cslug = (cc) => slugify(countries.find((c) => c.cc === cc).name);
const rslugCache = {};
function rslug(cc, reg) { const k = cc + ':' + reg.code; if (!rslugCache[k]) { const s = slugify(reg.name); rslugCache[k] = s && s.length > 1 ? s : reg.code.toLowerCase(); } return rslugCache[k]; }

// rankings: country-wide and per region, every profile
const FAST = !!process.env.NZ_FAST;
// 2.15.13: the complete SEO expansion runs whenever build/seo.enabled is committed, so the existing GitHub workflow
// (which a codespace cannot change) builds it too. NZ_FULL_SEO=0 forces a quick build without it.
const FULLSEO = process.env.NZ_FULL_SEO === '1' || (process.env.NZ_FULL_SEO !== '0' && fs.existsSync(path.join(ROOT, 'build/seo.enabled')));
if (FAST && FULLSEO) throw new Error('NZ_FAST is not a complete SEO build');
console.time('rank');
const RANK = {}, RRANK = {};
function packedRanks(scored, idx){
 const ranks=new Uint32Array(idx.size),scores=new Float64Array(idx.size);
 for(const x of scored){const i=idx.get(x.id);ranks[i]=x.rank;scores[i]=x.overall;}
 return new Proxy(Object.create(null),{get(_,id){const i=idx.get(id);return i!==undefined&&ranks[i]?{rank:ranks[i],score:scores[i]}:undefined;}});
}
for (const c of (FAST ? [] : countries)) {
 const full=loadCountry(c.cc),recs=full.recs,thin=recs.map(thinRecord),lookup=new Map(thin.map(r=>[r.id,r])),idx=new Map(recs.map((r,i)=>[r.id,i]));
 RANK[c.cc]={};RRANK[c.cc]={};
 for(const p of profiles){const res=engine.rank(recs,p,{country:c.cc,subRanks:false});RANK[c.cc][p]={byId:packedRanks(res.scored,idx),n:res.scored.length,list:thinRows(res.scored.slice(0,40),lookup),reasons:res.reasons};}
 const regs={};for(const r of recs){const g=regionOf(r);if(g)(regs[g.code]||={reg:g,recs:[]}).recs.push(r);}
 for(const [code,o] of Object.entries(regs)){
  RRANK[c.cc][code]={reg:o.reg,recs:o.recs.map(r=>lookup.get(r.id)),p:{}};
  const ri=new Map(o.recs.map((r,i)=>[r.id,i]));
  for(const p of profiles){const res=engine.rank(o.recs,p,{country:c.cc,subRanks:false});RRANK[c.cc][code].p[p]={byId:packedRanks(res.scored,ri),n:res.scored.length,list:thinRows(res.scored.slice(0,15),lookup)};}
 }
 thinCountries[c.cc]={sh:full.sh,recs:thin,capital:full.capital};loadedCountry=null;
 if(global.gc)global.gc();console.log('rank',c.cc,process.memoryUsage().rss>>20,'MiB');
}
console.timeEnd('rank');

// ------------------------------------------------------------------ page registry (paths)
const PAGES = {};      // record id -> path
/* master brief 2026-11-29: one count of profiles everywhere (households and business sites; your own build-my-own profile not counted) */
// r30 (owner audit A1/F): ONE count of profiles: the standard profiles a visitor can pick (config.order, config.bizOrder).
// Merged (dormant) profiles are never counted; they had made the site say 30 + 35 while 26 + 16 were listed.
const PROFN = () => { const h = (cfg.order || []).filter((k) => engine.profiles[k]).length, b = (cfg.bizOrder || []).filter((k) => engine.profiles[k]).length; return { h, b, all: h + b }; };
// r30 (owner master mandate F): ONE source of truth for every public count. Pages read FACTS; data/facts.json publishes the
// same object and tests/site_integrity.py fails the release if any page states a different figure.
const FACTS = (() => { const P = PROFN();
  return { schema: 'nz-facts-1', places: countries.reduce((a, c) => a + c.n, 0), countries: countries.length, household_profiles: P.h, business_profiles: P.b, profiles: P.all,
    former_municipalities: countries.reduce((a, c) => a + ((c.nAll || c.n) - c.n), 0), measures: meta.factors.length, sources: Object.keys(meta.sources || {}).length,
    definitions: { places: 'Current places that are ranked: municipalities and, where a country publishes them, city districts or settlements. Former municipalities merged into another are not counted.',
      former_municipalities: 'Former municipalities kept only so that old links and data keep working; they are not ranked or counted as places.',
      household_profiles: 'Standard household profiles a visitor can pick.', business_profiles: 'Standard business-site profiles a visitor can pick.' },
    countries_detail: Object.fromEntries(countries.map((c) => [c.cc, { name: c.name, official_units: c.n, former_municipalities: (c.nAll || c.n) - c.n }])) }; })();
/* master brief 2026-11-29: "Our analysis" on every full place page: computed comparisons (the place against the other places
   of its country), each with its provenance, so what is Nestlyzer's own work is visible and separate from the third-party data */
const CSTAT = {};
const pctBelow = (arr, v) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; } return arr.length ? Math.min(99, Math.floor(100 * lo / arr.length)) : null; };   // never 100%: the place itself is in the list
function ourAnalysis(r, cc, ranked, five, reg) {
  const C = CSTAT[cc] || (CSTAT[cc] = (() => { const L = SH[cc].recs.filter((x) => !x.superseded), num = (f) => L.map(f).filter(Number.isFinite).sort((a, b) => a - b);
    return { n: L.length, pop: num((x) => x.popNow || x.population), dens: num((x) => x.area_km2 > 0 ? (x.popNow || x.population) / x.area_km2 : NaN), gr: num((x) => (x.factorRaw || {}).common_population_growth_5y) }; })());
  const cn = (countries.find((c) => c.cc === cc) || {}).name || cc, li = [], pop = r.popNow || r.population;
  if (Number.isFinite(pop) && C.pop.length >= 20) li.push(`<li><b>Size:</b> larger than ${pctBelow(C.pop, pop)}% of places`);
  if (r.area_km2 > 0 && Number.isFinite(pop) && C.dens.length >= 20) { const d = pop / r.area_km2; li.push(`<li><b>Density:</b> ${fmtInt(d)}/km², denser than ${pctBelow(C.dens, d)}%`); }
  if (Number.isFinite(five) && C.gr.length >= 20) li.push(`<li><b>Growth:</b> ${five > 0 ? '+' : ''}${String(Math.round(five * 10) / 10)}% in 5 years, faster than ${pctBelow(C.gr, five)}%`);
  const best = (ranked || []).filter(([k]) => !['swiss_lottery', 'hnw'].includes(k)).slice(0, 2);
  best.forEach(([k, a]) => { const n = RANK[cc][k].n; li.push(`<li><b>${esc(engine.profiles[k].name)}:</b> Fit Score ${Math.round(a.score)}, top ${Math.max(1, Math.round(100 * a.rank / n))}%`); });
  if (li.length < 2) return '';
  return `<section class="card oa"><h2>Our analysis</h2><ul>${li.join('')}</ul><p class=small>Within ${esc(cn)}; <a href=/method/#our-analysis>how we compute this</a></p></section>`;
}
/* speed: the place page carries its own coat-of-arms file name, so it never downloads the whole country's list (France: 680 KB) */
const ARMSD = {};
function armsAttr(cc, oid) { let d = ARMSD[cc]; if (d === undefined) { try { d = JSON.parse(read('data/arms/' + cc + '.json')); } catch (e) { d = null; } ARMSD[cc] = d; }
  const c = d && d.m && d.m[String(oid)]; if (!c) return ''; let h = '', code = c; if (d.v === 2) { h = code.slice(0, 2); code = code.slice(2); }
  const k = code.indexOf('~'); if (k < 0) return ''; const i = code.slice(0, k), rest = code.slice(k + 1); let name = (i ? d.p[parseInt(i, 36)] || '' : '') + rest; name = name.slice(-1) === '\u0000' ? name.slice(0, -1) : name + '.svg';
  return ` data-af="${esc(name)}"${/^[0-9a-f]{2}$/.test(h) ? ` data-ah="${h}"` : ''}`; }
const TODAY_POOL = [];  // r16: candidates for the home page's place of the day
const pageRecs = [];
for (const c of (FAST ? [] : countries)) {
  const used = {};
  const list = SH[c.cc].recs.filter((r) => c.cc === 'CH' || c.cc === 'BR' || r.population >= 30000);   // 2.15.30-r5: every Brazilian place (15,000+ residents) gets a full page
  for (const r of list) {
    const g = regionOf(r);
    const base = `/${cslug(c.cc)}/${g ? rslug(c.cc, g) + '/' : ''}`;
    let s = slugify(stripParen(r.name)) || slugify(r.name) || r.oid.toLowerCase();
    if (used[base + s]) s = s + '-' + slugify(r.oid);
    used[base + s] = 1;
    PAGES[r.id] = base + s + '/';
    pageRecs.push(r);
  }
}
// Stable URLs for the complete, compact SEO postprocessor.
if (FULLSEO) {
  const legacy = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'build/seo-legacy-paths.json.gz'))).toString('utf8')).paths;
  // r30: short records below minNewPlacePopulation are no longer written as pages (seo_expand, same rule), so no page,
  // list or the app links to them; they stay in lists as plain names, and the directory and the app still open them.
  const minPop = +(JSON.parse(read('build/seo.config.json')).minNewPlacePopulation) || 0;
  for (const c of countries) for (const r of SH[c.cc].recs) if (!r.superseded) {
    if (!legacy[r.id] && !PAGES[r.id] && minPop > 0 && (+(r.popNow || r.population) || 0) < minPop) continue;   // places with a full page keep their address
    PAGES[r.id] = legacy[r.id] || '/places/' + c.cc.toLowerCase() + '/' + encodeURIComponent(String(r.oid)) + '/';
  }
}
const regionPath = (cc, reg) => `/${cslug(cc)}/${rslug(cc, reg)}/`;
const countryPath = (cc) => `/${cslug(cc)}/`;
const profilePath = (p) => `/best/${PSLUG[p]}/`;
const appLink = (o) => '/#/explore?' + new URLSearchParams(o).toString();

// ------------------------------------------------------------------ bundles
async function bundle() {
  const css = (await esbuild.transform(read('src/css/base.css') + read('src/css/app.css') + read('src/css/v3.css') + read('src/css/brand.css'), { loader: 'css', minify: true })).code;
  const siteCss = (await esbuild.transform(read('src/css/base.css') + read('src/css/lists.css') + read('src/css/r31.css') + read('src/css/brand.css'), { loader: 'css', minify: true })).code;
  const parts = ['src/engine.js', 'src/data.js', ...fs.readdirSync(path.join(ROOT, 'src/js')).sort().filter((f) => f !== '57-local.js').map((f) => 'src/js/' + f)];   /* 57-local (amenities, regional snapshot) ships in the on-demand module */
  const EMOJI = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/icons/emoji_icons.json'), 'utf8'));
  fs.writeFileSync(path.join(ROOT, 'data/icons.json'), JSON.stringify(Object.fromEntries(Object.entries(EMOJI.map).map(([e, n]) => [e, EMOJI.icons[n]]))));   /* line icons that replace emoji in the app (loaded on first use) */
  const app = ('var PICON = ' + JSON.stringify(Object.fromEntries(Object.entries(PICON).filter(([k]) => !/^(cat|ui)_/.test(k) && !(cfg.bizDormant || []).includes(k) && !/^biz_/.test(k)))) + ';\n')   /* 2.14: business icons load with the on-demand module (start page budget) */  /* cat_/ui_ icons are only used in the built HTML */ + parts.map((p) => p === 'src/engine.js' ? read(p).replace(/(var METHOD_V2 = \[\s*'(?:[^'\\]|\\.)*',)[\s\S]*?\n  \];/, '$1\n  ];')   /* the browser shows only the first method note; the full list builds the Method page */ : read(p)).join('\n;\n').replace(/__VERSION__/g, VERSION).replace('__EMO__', JSON.stringify(Object.keys(EMOJI.map).join('|')));
  const min = process.env.NZ_DEBUG ? { code: '(function(){' + app + '\n})();' } : await terser.minify('(function(){' + app + '\n})();', { ecma: 2020, compress: { passes: 2, arrows: true, unsafe_arrows: true }, mangle: true, format: { comments: false } });
  if (min.error) throw min.error;
  // the on-demand part (All data, compare all rows, data catalogue): names resolve through the app's bridge (NZI)
  const moreSrc = 'window.NZX=function(I){with(I){Object.assign(PICON,' + JSON.stringify(Object.fromEntries(Object.keys(PICON).filter((k) => /^biz_/.test(k) || (cfg.bizDormant || []).includes(k)).map((k) => [k, PICON[k]]))) + ');var CATALOGUE=' + JSON.stringify(CATALOGUE) + ', WHO_MORE=' + JSON.stringify(WHO_MORE()) + ';\n' + (read('src/js/57-local.js') + '\n' + read('src/more/econ_tables.js') + '\n' + read('src/more/more.js') + '\n' + read('src/more/builder.js') + '\n' + read('src/more/game.js') + '\n' + read('src/more/tour.js') + '\n' + read('src/more/records.js') + '\n' + read('src/more/personal.js') + '\n' + read('src/more/compare.js') + '\n' + read('src/more/booklet.js') + '\n' + read('src/more/politics.js') + '\n' + read('src/more/lazy_views.js') + '\n' + read('src/more/area_select.js') + '\n' + read('src/more/evidence_features.js') + '\n' + read('src/more/ground.js')).replace(/__VERSION__/g, VERSION) + '\nreturn {politicsFill:politicsFill,loadArms:loadArms,evidenceFill:evidenceFill,evidenceAuto:evidenceAuto,featureClick:featureClick,restoreAreas:restoreAreas,areaPaint:areaPaint,openAreas:openAreas,openEvidence:openEvidence,showRetirementHotspots:showRetirementHotspots,toolsHTML:toolsHTML,allDataHTML:allDataHTML,adHydrate:adHydrate,adCSV:adCSV,cmpAllHTML:cmpAllHTML,cmpAllHydrate:cmpAllHydrate,openCatalogue:openCatalogue,photoMetaOk:photoMetaOk,photoPixelFilter:photoPixelFilter,photoFromInfo:photoFromInfo,photoStem:photoStem,PHOTO_PEOPLE:PHOTO_PEOPLE,REG_MORE:REG_MORE,whoMoreFill:whoMoreFill,AMEN_MORE:AMEN_MORE,adAll:adAll,photosWith:photosWith,docAllHTML:docAllHTML,docLive:docLive,compareDoc:compareDoc,printInto:printInto,click:click,whoMore:whoMore,openBuilder:openBuilder,openQuickStart:openQuickStart,builderClick:builderClick,builderInput:builderInput,gameRound:gameRound,gameGuess:gameGuess,startTour:startTour,tourNext:tourNext,recordsHTML:recordsHTML,scorecardHTML:scorecardHTML,openTop10:openTop10,openWhatIf:openWhatIf,openBetterThanHome:openBetterThanHome,openMyData:openMyData,ptInput:ptInput,openCompare:openCompare,openBooklet:openBooklet,keyFactsHTML:keyFactsHTML,evidenceCSV:evidenceCSV,globalRankHTML:globalRankHTML,GRANK_TEXT:GRANK_TEXT,didYouMean:didYouMean,catClick:catClick,boardHTML:boardHTML,radarSVG:radarSVG,postcardSVG:postcardSVG,catDetailHTML:catDetailHTML,anchorPins:anchorPins,groundPins:groundPins,groundHTML:groundHTML,amenitiesFor:amenitiesFor,amenitiesHTML:amenitiesHTML,facilitiesHTML:facilitiesHTML,storyFill:storyFill,glanceFill:glanceFill,programmesHTML:programmesHTML,zonesMap:zonesMap,scoreContext:scoreContext,bizMoreHTML:bizMoreHTML,regionStatsFor:regionStatsFor,regionStatsHTML:regionStatsHTML,bigMacFor:bigMacFor,ready:CTX_READY};}};';
  const more = process.env.NZ_DEBUG ? { code: moreSrc } : await terser.minify(moreSrc, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
  if (more.error) throw more.error;
  fs.writeFileSync(path.join(ROOT, 'assets/more.js'), more.code);
  // the start page globe, loaded once the page is idle
  const globeSrc = read('src/globe/globe.js');
  const globe = process.env.NZ_DEBUG ? { code: globeSrc } : await terser.minify(globeSrc, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
  if (globe.error) throw globe.error;
  fs.writeFileSync(path.join(ROOT, 'assets/globe.js'), globe.code);
  // 2.13.3 feedback layer (motion, optional sounds, vibration on phones), loaded when the page is idle
  const fxSrc = read('src/fx/fx.js');
  const fx = process.env.NZ_DEBUG ? { code: fxSrc } : await terser.minify(fxSrc, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
  if (fx.error) throw fx.error;
  fs.writeFileSync(path.join(ROOT, 'assets/fx.js'), fx.code);
  const home = await terser.minify(read('src/fx/home.js'), { compress: { passes: 2 }, mangle: true, format: { comments: false } }); if (home.error) throw home.error;
  fs.writeFileSync(path.join(ROOT, 'assets/home.js'), home.code);
  // 2.14 (owner audit A1): the comparison upgrade, bundled from the supplied utilities (src/upgrade/vendor, unchanged)
  // and loaded on the first comparison; its own file, so neither the start page nor the app script grows
  const nzx = esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/upgrade/compare_upgrade.mjs')], bundle: true, format: 'iife', minify: !process.env.NZ_DEBUG, target: 'es2019', write: false, legalComments: 'none' });
  fs.writeFileSync(path.join(ROOT, 'assets/nzx.js'), nzx.outputFiles[0].text);
  // the business globe (hexagons and radar) for the start page's Business mode, loaded only when that mode is chosen
  const bg = await terser.minify(read('src/business/globe.js'), { compress: { passes: 2 }, mangle: true, format: { comments: false } });
  if (bg.error) throw bg.error;
  fs.writeFileSync(path.join(ROOT, 'assets/bizglobe.js'), 'window.NZB_HEX=' + read('build/source/business/globe_hex.json').trim() + ';\n' + bg.code);
  return { css, siteCss, js: min.code };
}

// ------------------------------------------------------------------ shared chrome
const ICON_X = {
  sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20Z"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
const ICON = { fit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>', list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>', pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>', spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4L12 3Z"/></svg>', search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>', moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>' };
for (const k in ICON) if (!/aria-hidden/.test(ICON[k].slice(0, 80))) ICON[k] = ICON[k].replace('<svg ', '<svg aria-hidden="true" focusable="false" ');   // r16 (audit NZ-AUD-16): decorative icons stay out of the accessibility tree
const MARK_INLINE = '<svg class="mark" viewBox="0 0 64 64" width="34" height="34" aria-hidden="true"><path class="mk-pin" d="M32 61.5C26.4 54.6 8.5 41 8.5 25.3 8.5 12.4 19 2.5 32 2.5s23.5 9.9 23.5 22.8C55.5 41 37.6 54.6 32 61.5Z"/><ellipse cx="32" cy="21.8" rx="7.2" ry="9" fill="#fff"/><path d="M16.8 24.6h30.4c0 9-6.8 15.4-15.2 15.4s-15.2-6.4-15.2-15.4Z" fill="#F5B700"/><path d="M19.6 30c3.5 1.6 7.7 2.4 12.4 2.4s8.9-.8 12.4-2.4M23.3 35.3c2.7 1.1 5.6 1.6 8.7 1.6s6-.5 8.7-1.6" fill="none" stroke="#0B2E5C" stroke-opacity=".3" stroke-width="1.7" stroke-linecap="round"/></svg>';
// r26: the founder's five sites, shown on the home page, about, press and capabilities (not on every page: the 150,000 pages stay lean)
function studioHTML() { return `<section class="card studio" aria-labelledby="studio-h"><h2 id="studio-h">More free sites by Torsten Sauter</h2><ul class="studio-l">`
      + [['TixTerex', 'https://tixterex.com/', "What's on near you: concerts, theatre, sport, festivals"], ['CurveScout', 'https://curvescout.com/', 'Motorcycle and scenic routes worldwide'], ['DipMapper', 'https://dipmapper.com/', 'Swimming and water experiences'], ['Stoffknacker', 'https://stoffknacker.com/', 'Free exam preparation']]
        .map(([n, u, d]) => `<li><a href="${u}">${n}</a><span>${esc(d)}</span></li>`).join('') + `</ul></section>`; }
// r27: the same five sites as one footer line on every page (added by top.js, so it costs no bytes per page)
const STUDIO_LINE = `<p class="studio-line">Nestlyzer is one of five free sites by Torsten Sauter: <a href="https://tixterex.com/">TixTerex</a> for events near you, <a href="https://curvescout.com/">CurveScout</a> for motorcycle and scenic routes, <a href="https://dipmapper.com/">DipMapper</a> for swim spots and water experiences, and <a href="https://stoffknacker.com/">Stoffknacker</a> for free exam preparation.</p>`;
function header(isApp, cc, appHref) {
  const ex = appHref || appLink({ cc: cc || 'CH', p: 'young_family' });
  return `<header class="site-header"><a class="brand" href="/" data-home aria-label="Nestlyzer home">${MARK_INLINE}${isApp ? '<span class="brand-t"><b>Nestlyzer</b><span id="nz-top-place" class="nz-top-place" aria-live="polite"></span></span>' : '<b>Nestlyzer</b>'}</a>
<nav class="nav" aria-label="Main"><a href="${ex}">Explore</a><a href="/world/">Worldwide</a><a href="/atlas/explorer/">Atlas</a><a href="/rankings/" data-nav-rank>Rankings</a><a href="/best/">Households</a><a href="/business/">Business</a><a href="/insights/">Insights</a><a href="/method/">Method</a></nav>
<div class="header-tools">${isApp ? `<button class="btn btn-sm sl-btn" type="button" data-lt="saved" aria-label="Your shortlist">${ICON_X.heart}<span>Shortlist</span><span class="sl-n badge" hidden>0</span></button>` : ''}${isApp ? `<button class="search-trigger" type="button" data-search aria-label="Search places">${ICON.search}<span>Search ${TOTAL} places</span><kbd>/</kbd></button>` : `<a class="btn btn-sm btn-primary hdr-map" href="${ex}" aria-label="Open the map">${ICON.map}<span>Open the map</span></a>`}<button class="icon-btn" type="button" data-theme-toggle aria-label="Switch light or dark theme">${ICON.moon}</button><details class="menu"><summary class="icon-btn" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary><nav class="menu-panel" aria-label="Menu"><a href="${ex}">Explore the map</a><a href="/world/">Worldwide search</a><a href="/atlas/explorer/">Atlas</a><a href="/rankings/">Rankings</a><a href="/validation/">Validation</a><a href="/immigration/">Immigration routes</a><a href="/incentives/">Tax incentives and zones</a><a href="/districts/">City zones</a><a href="/#countries">Countries</a><a href="/best/">Households</a><a href="/business/">Business</a><a href="/insights/">Insights</a><a href="/method/">Method</a><a href="/legal/">Imprint and privacy</a></nav></details></div></header>`;
}
// 2.15.17 (audit NZR-017): the Eurostat/EDJNet source line only where those sources cover the country
/* r38 text audit: source references read as titles first, the raw table code in brackets ("Population change ... (table
   demo_r_gind3)", "Eurostat (table demo_r_pjanind3)") instead of leading with the code */
const dsLabel = (d) => { const m = /^([A-Za-z0-9_.]+) - (.+)$/.exec(String(d)); return m ? m[2] + ' (table ' + m[1] + ')' : String(d); };
const srcLabel = (t) => String(t).replace(/^(Eurostat|World Bank|OECD|WDI) ([a-z][a-z0-9_.]*[_.][a-z0-9_.]+)$/i, '$1 (table $2)');
const GISCO_CC = new Set(['AT','BE','BG','CY','CZ','DE','DK','EE','EL','ES','FI','FR','HR','HU','IE','IT','LT','LU','LV','MT','NL','PL','PT','RO','SE','SI','SK','CH','NO','IS','LI']);
function footer() {
  return `<footer class="site-footer"><div class="footer-grid">
<section><h2>Legal notice</h2><p><b>Operator:</b> Torsten Sauter, Alte Landstrasse 77, 8706 Meilen, Switzerland. <b>Contact:</b> <a href="mailto:info@nestlyzer.com">info@nestlyzer.com</a>.</p><p>Nestlyzer is a research and decision-support website. It is not a public authority, financial adviser, tax adviser, real-estate broker, medical adviser, immigration adviser or legal adviser. <a href="/legal/">Imprint and policies</a></p></section>
<section><h2>Privacy</h2><p>No accounts. Searches, filters and saved places stay in your browser. Statistics and ads load only after you agree; relocation preferences are never sold. <a href="/legal/#privacy">Privacy policy</a></p></section>
<section><h2>Sources and licences</h2><p>Sources and periods are listed with the data and on the method page; datasets and media keep their own terms. Boundaries are for visualisation only. <a href="/method/#sources">All sources</a> · <a href="https://osmfoundation.org/wiki/Licence/Attribution_Guidelines">OSM attribution</a> · <a href="https://creativecommons.org/reusing-cc-licensed-content/">Creative Commons reuse</a></p></section>
</div><div class="footer-legal"><span><b>Nestlyzer.com</b>, find where you fit. Analysis, scores and texts © 2026 Torsten Sauter, all rights reserved; statistics, maps and photos belong to their sources, under their licences (<a href="/method/#sources">sources</a>). <a href="/legal/#terms">Terms of use</a></span><span><a href="/legal/">Imprint</a> · <a href="/legal/#privacy">Privacy</a> · <a href="/legal/#advertising">Advertising</a> · <a href="/legal/#cookies" data-privacy>Privacy settings</a> · <a href="/method/">Methodology</a> · <a href="/evidence-lab/">Evidence Lab</a> · <a href="/sources/">Sources</a> · <a href="/about/">About</a> · <a href="/facts/">Key facts</a> · <a href="/press/">Press kit</a> · <a href="/partners/">Partners and widgets</a> · <a href="/compare/">Compare countries</a> · <a href="/across-borders/">Regions across borders</a> · <a href="/sitemap.xml">Sitemap</a></span></div></footer>`;
}
const STATIC_JS = `try{var t=localStorage.getItem('nz:theme');if(t)document.documentElement.dataset.theme=JSON.parse(t)}catch(e){}`;
const STATIC_TAIL = `__CONSENT_HTML__
<script>(function(){function g(k){try{return JSON.parse(localStorage.getItem('nz:'+k))}catch(e){return null}}function s(k,v){try{localStorage.setItem('nz:'+k,JSON.stringify(v))}catch(e){}}var xb=document.querySelectorAll('[data-extoggle]');function xl(){xb.forEach(function(b){b.textContent='Live content: '+(g('ext')===false?'off':'on')})}xl();document.addEventListener('click',function(e){if(e.target.closest('[data-extoggle]')){s('ext',g('ext')===false?true:false);xl()}});var SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',MOON=document.querySelector('[data-theme-toggle]').innerHTML;function ic(){var d=document.documentElement,dk=d.dataset.theme==='dark'||(!d.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);document.querySelector('[data-theme-toggle]').innerHTML=dk?SUN:MOON}ic();document.addEventListener('click',function(e){if(e.target.closest('[data-theme-toggle]')){var d=document.documentElement,cur=d.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),n=cur==='dark'?'light':'dark';d.dataset.theme=n;s('theme',n);ic()}})})()</script>__CONSENT_JS__`;
// ---- analytics + advertising (Google Analytics G-HR6G9XFTKZ, Google AdSense ca-pub-2870312071451207)
// Consent Mode v2: everything denied until the visitor chooses. In the EEA, UK and Switzerland the consent dialog is
// Google Privacy & Messaging (a Google-certified IAB TCF CMP, configured in AdSense). Elsewhere, or if that dialog
// is not configured, Nestlyzer's own banner asks. Either way the footer link "Privacy settings" reopens the choice.
const GA_ID = 'G-HR6G9XFTKZ', ADS_CLIENT = 'ca-pub-2870312071451207';
// Privacy-first mode is the default: no Google Analytics at all, never personalised ads, and the ad script itself
// loads only after the visitor presses "Accept" (before that, nothing is sent to Google). NZ_PRIVACY=full restores
// the earlier setup (Analytics and personalised ads after consent).
const PRIVACY_STRICT = process.env.NZ_PRIVACY !== 'full';
// Light Google Analytics (default on; NZ_ANALYTICS=off removes it): loads only after "Accept all", Google signals and
// ad personalisation switched off, so visits are counted but never linked to advertising profiles.
const ANALYTICS = process.env.NZ_ANALYTICS !== 'off';
const GA_LOADER = `gtag('js',new Date());gtag('config','${GA_ID}',{page_location:location.origin+location.pathname,allow_google_signals:false,allow_ad_personalization_signals:false});window.nzGA=function(){if(window.nzGAon)return;window.nzGAon=1;var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_ID}';document.head.appendChild(s)};`;
const ADS_LOADER = `(window.adsbygoogle=window.adsbygoogle||[]).requestNonPersonalizedAds=1;window.nzAds=function(){if(window.nzAdsOn)return;window.nzAdsOn=1;var s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS_CLIENT}';document.head.appendChild(s)};`;
// Google Analytics loads only after the visitor agrees (Consent Mode "basic"); the AdSense script loads with all
// consent signals denied so that Google's consent dialog can appear and only limited, cookieless ads are possible.
const tracking = ({ ads = true } = {}) => `<meta name="google-adsense-account" content="${ADS_CLIENT}">
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});gtag('set','ads_data_redaction',true);${ANALYTICS ? GA_LOADER : `window.nzGA=function(){};`}${PRIVACY_STRICT && ads ? ADS_LOADER : ''}try{var c=JSON.parse(localStorage.getItem('nz:consent2'));if(c&&c.v===2){gtag('consent','update',{analytics_storage:c.a&&${ANALYTICS}?'granted':'denied',ad_storage:c.d?'granted':'denied',ad_user_data:c.d?'granted':'denied',ad_personalization:c.d&&!${PRIVACY_STRICT}?'granted':'denied'});if(c.a)nzGA()${PRIVACY_STRICT && ads ? ';if(c.d&&window.nzAds)nzAds()' : ''}}}catch(e){}</script>${ads && !PRIVACY_STRICT ? `
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS_CLIENT}" crossorigin="anonymous"></script>` : ''}`;
const CONSENT_HTML = `<div class="consent" id="consent" role="dialog" aria-modal="false" aria-labelledby="consent-t"><div class="consent-text"><b id="consent-t">Your privacy choice</b><p>${PRIVACY_STRICT ? (ANALYTICS ? 'Nestlyzer is free and paid for by ads that are never personalised. If you agree, Google Analytics measures how the site is used (without advertising features) and Google AdSense shows non-personalised ads; both set cookies. With “Only necessary”, neither loads and nothing is sent to Google.' : 'Nestlyzer is free and paid for by ads that are never personalised. If you agree, Google AdSense loads and may set cookies to count and limit ads. With “Only necessary”, no ad is loaded and nothing is sent to Google.') : 'Nestlyzer is free and paid for by ads. If you agree, Google may set cookies to count visits (Google Analytics) and to show and measure ads, including personalised ones (Google AdSense). With “Only necessary”, Analytics does not load, no cookies are set, and Google may show only limited ads.'} Change it any time under “Privacy settings”. <a href="/legal/#privacy">Privacy policy</a></p></div><div class="consent-actions"><button class="btn btn-sm" type="button" data-consent="no">Only necessary</button><button class="btn btn-sm" type="button" data-consent="yes">Accept all</button></div></div>`;
const CONSENT_SRC = `(function(){var K='nz:consent2',el=document.getElementById('consent');if(!el)return;function get(){try{var c=JSON.parse(localStorage.getItem(K));return c&&c.v===2?c:null}catch(e){return null}}function wipe(){try{document.cookie.split(';').forEach(function(x){var n=x.split('=')[0].trim();if(/^(_ga|_gid|_gat|__gads|__gpi|__eoi|FCNEC)/.test(n)){var h=location.hostname,ds=['',h,'.'+h,'.'+h.split('.').slice(-2).join('.')];ds.forEach(function(d){document.cookie=n+'=; Max-Age=0; path=/'+(d?'; domain='+d:'')})}})}catch(e){}}function put(y){var was=get();var c={v:2,a:y,d:y,t:Date.now()};try{localStorage.setItem(K,JSON.stringify(c))}catch(e){}try{seen=get()}catch(e){}if(!y&&was&&(was.a||was.d)){if(window.gtag)gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});wipe();try{location.reload()}catch(e){}return}try{localStorage.removeItem('nz:consent')}catch(e){}if(window.gtag)gtag('consent','update',{analytics_storage:y&&${ANALYTICS}?'granted':'denied',ad_storage:y?'granted':'denied',ad_user_data:y?'granted':'denied',ad_personalization:y&&!${PRIVACY_STRICT}?'granted':'denied'});if(y&&window.nzGA)nzGA();if(y&&window.nzAds)nzAds();el.classList.remove('open')}var cmp=null;function own(){el.classList.add('open')}function decide(){if(get())return;if(cmp)return;own()}var hooked=false;function hook(){if(hooked||typeof window.__tcfapi!=='function')return hooked;hooked=true;try{window.__tcfapi('addEventListener',2,function(d,ok){if(ok&&d){if(d.gdprApplies){cmp='tcf';el.classList.remove('open');if(d.eventStatus==='tcloaded'||d.eventStatus==='useractioncomplete'){var pc=(d.purpose&&d.purpose.consents)||{},vc=(d.vendor&&d.vendor.consents)||{},g=vc[755]===true,ya=!!(pc[1]&&pc[8]&&g),yd=!!(pc[1]&&g),was=get();try{localStorage.setItem(K,JSON.stringify({v:2,a:ya,d:yd,t:Date.now(),src:'tcf'}))}catch(e){}try{seen=get()}catch(e){}/* r19 (audit NZ9-08): one transition for every TCF event: the Google consent state always follows the CMP decision, and a withdrawal also deletes the Google cookies and reloads so no Google script stays loaded */if(window.gtag)gtag('consent','update',{analytics_storage:ya&&${ANALYTICS}?'granted':'denied',ad_storage:yd?'granted':'denied',ad_user_data:yd?'granted':'denied',ad_personalization:yd&&!${PRIVACY_STRICT}?'granted':'denied'});if(was&&((was.a&&!ya)||(was.d&&!yd))){wipe();try{location.reload()}catch(e){}return}if(ya&&window.nzGA)nzGA()}}else if(!cmp){decide()}}})}catch(e){decide()}setTimeout(function(){if(!cmp)decide()},1200);return true}if(!hook()){if(!document.querySelector('script[src*="adsbygoogle.js"]'))decide();else{window.addEventListener('load',hook);setTimeout(function(){if(!hook())decide()},900)}}/* r21 (audit NZ11-15): a decision taken in another tab applies here at once; a withdrawal always wins over an older grant held in this page */var seen=get();function sync(){var c=get(),was=seen;seen=c;if(JSON.stringify(c)===JSON.stringify(was))return;var ga=!!(c&&c.a),gd=!!(c&&c.d);if(window.gtag)gtag('consent','update',{analytics_storage:ga&&${ANALYTICS}?'granted':'denied',ad_storage:gd?'granted':'denied',ad_user_data:gd?'granted':'denied',ad_personalization:gd&&!${PRIVACY_STRICT}?'granted':'denied'});if(was&&((was.a&&!ga)||(was.d&&!gd))){wipe();try{location.reload()}catch(e){}return}if(c)el.classList.remove('open')}window.addEventListener('storage',function(e){if(e.key===K||e.key===null)sync()});document.addEventListener('visibilitychange',function(){if(!document.hidden)sync()});window.addEventListener('focus',sync);window.NZConsent={get:get,set:put,mode:function(){return cmp||'own'}};document.addEventListener('click',function(e){var b=e.target.closest('[data-consent]');if(b){put(b.dataset.consent==='yes');return}var p=e.target.closest('[data-privacy]');if(p){e.preventDefault();if(cmp==='tcf'&&window.googlefc&&window.googlefc.callbackQueue){window.googlefc.callbackQueue.push(window.googlefc.showRevocationMessage)}else{own();var f=el.querySelector('button');if(f)f.focus()}}})})()`;
const CONSENT_JS = `<script src="/assets/consent.js?v=${VERSION}" defer></script>`;
// EU and UK representative (Art. 27 GDPR / UK GDPR). Fill in name and postal address once appointed, e.g.
// 'Jane Doe, Musterstrasse 1, 10115 Berlin, Germany, jane@example.com'. Empty means the policy says requests go to the controller.
const EU_REP = process.env.NZ_EU_REP || '';
const UK_REP = process.env.NZ_UK_REP || '';
// service worker (2.15.30-r6): the cache name carries a build stamp (public.mjs writes a hash of every published asset and
// data file into __BUILD__), so each release gets a fresh cache even when the version number stays the same. On update it
// deletes the old cache and reloads open tabs once, so nobody keeps an old app. Assets are revalidated with the server
// (ETag) when first fetched for a build; pages stay network-first. Nothing from other hosts is touched.
const SW_SRC = `const V='nz-__VERSION__-__BUILD__';
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll([new Request('/offline.html',{cache:'no-cache'}),new Request('/assets/site.css?v=__VERSION__',{cache:'no-cache'}),new Request('/data/meta.json?v=__VERSION__',{cache:'no-cache'})])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>{const old=ks.filter(k=>k!==V);self.nzUpdated=old.length>0;return Promise.all(old.map(k=>caches.delete(k)))}).then(()=>self.clients.claim()))});
self.addEventListener('activate',()=>{setTimeout(()=>{if(self.nzUpdated)self.clients.matchAll({type:'window'}).then(cs=>cs.forEach(c=>c.navigate(c.url).catch(()=>{})))},300)});
self.addEventListener('message',e=>{if(e.data==='nz-version'&&e.source)e.source.postMessage({nzv:V})});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c).then(()=>x.keys()).then(ks=>{const pages=ks.filter(k=>!/[?]v=|offline/.test(k.url));if(pages.length>40)pages.slice(0,pages.length-40).forEach(k=>x.delete(k))}))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match('/offline.html'))));return}
if(/^\\/(data|assets|vendor)\\//.test(u.pathname)&&u.search.indexOf('v=')>=0){e.respondWith(caches.open(V).then(x=>x.match(r).then(m=>m||fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok)x.put(r,res.clone());return res}))))}});
`;
const ADS_TXT = `google.com, ${ADS_CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`;
// SEO brief R1: 70 to 155 characters, complete sentences only: keep whole sentences that fit; if even the first is too long,
// end it cleanly at a clause boundary with a full stop (never an ellipsis mid-word)
const trimDesc = (d) => { d = String(d).replace(/\s+/g, ' ').trim(); if (d.length <= 155) return d;
  const sents = d.match(/[^.!?]+[.!?]+/g) || [d]; let out = ''; for (const x of sents) { if ((out + x).trim().length <= 155) out = (out + x); else break; }
  out = out.trim(); if (out.length >= 70) return out;
  const c = d.slice(0, 154); const cut = Math.max(c.lastIndexOf(', '), c.lastIndexOf('; '), c.lastIndexOf(': ')); return (cut > 70 ? c.slice(0, cut) : c.slice(0, c.lastIndexOf(' '))).replace(/[,;:\s]+$/, '') + '.'; };
const PTITLES = new Set();
const fitTitle = (parts) => { let t = parts[0].replace(/ \/ [^,(|]+/, '').replace(/ \(([^(),]+), [\d,.]+ residents\)/, ', $1'); /* 2.15.30-r5: never an ellipsis; a long name's bracket becomes commas, then whole words are cut */ if (t.length > 53) t = t.replace(/ \(/g, ', ').replace(/\)/g, ''); if (t.length > 53) t = t.slice(0, 54).replace(/[\s,;:–-]+\S*$/, '').replace(/[\s,;:(–-]+$/, '').replace(/(\s+(e|de|da|do|dos|das|del|di|du|des|und|and|of|la|le|y|et|\d[\d,.]*))+$/i,'').replace(/[\s,;:(–-]+$/, ''); for (const x of parts.slice(1)) if ((t + x).length <= 53) t += x; return t + ' | Nestlyzer'; };   // 2.12.4: at most 65 characters, the length search results show
const aan = (name) => { const n = String(name).toLowerCase(); return (/^[aeiou]/.test(n) && !/^(uni|eu|one)/.test(n) ? 'an ' : 'a ') + n; };
/* any title still longer than 65 characters drops the site name first, then shortens at a word (same words, same order) */
const cutTitle = (t) => { if (t.length <= 60) return t; t = t.replace(/ \| Nestlyzer$/, ''); return t.length <= 60 ? t : t.slice(0, 60).replace(/[\s,;:–(-]+[^\s,;:–(-]*$/, '').replace(/[\s,;:–(-]+$/, '').replace(/\s+(and|or|of|the|with|in|for|to|a)$/i, ''); };   // never end a cut title on a connector word   // SEO brief R2: at most 60 characters, no ellipsis
/* tables that stack on phones keep their column names: each cell gets its heading as a label (2.11.2) */
function stackLabels(html) {
  return html.replace(/<table class="table stack">([\s\S]*?)<\/table>/g, (t, inner) => {
    const hm = inner.match(/<thead>([\s\S]*?)<\/thead>/); if (!hm) return t;
    const heads = [...hm[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
    const tb = inner.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, cells) => row.includes('<th') ? row : '<tr>' + cells.replace(/<td(?=[\s>])/g, ((i) => () => { const h = heads[i++] || ''; return h ? `<td data-l="${h.replace(/"/g, '&quot;')}"` : '<td'; })(0)) + '</tr>');
    return `<table class="table stack">${tb}</table>`;
  });
}
// 2.13.3: the advice notice sits at the top of every page (not only in the footer), the full text on /legal/#disclaimer
const SANCTIONS_NOTE = { RU: '<p class="nz-note" role="note"><b>Sanctions apply.</b> Switzerland, the EU, the UK, the US and others restrict many business activities, payments, investments and exports involving Russia. These statistics describe places only; they say nothing about whether any activity there is permitted. Check the current sanctions rules (for example SECO in Switzerland) before acting.</p>', IR: '<p class="nz-note" role="note"><b>Sanctions apply.</b> The UN, Switzerland, the EU, the UK and the US restrict trade, payments, investment and technology transfers involving Iran, and US secondary sanctions reach companies elsewhere. These statistics describe places only; they say nothing about whether any activity there is permitted. Check the current sanctions rules (for example SECO in Switzerland) before acting. While these sanctions apply, Iranian places appear only in Iran\'s own ranking, never in world or continental rankings.</p>' };
const SITE_NOTE = '<p class="nz-note" role="note"><b>General location information, no individual advice.</b> Nestlyzer compares places on fixed standard profiles from public data. It is not tax, legal, financial, investment, immigration or real-estate advice and does not consider your situation. Rankings are model results, not recommendations or guarantees: check taxes, residence rules, schools, healthcare, housing and permits with the authority or an adviser. Photos, coats of arms and ads never affect scores. <a href="/legal/#disclaimer">Limits and liability</a></p>';   // r38 audit: the footer's separate "minimum disclosure" is merged here, one notice per page
function page({ p, title, desc, body, jsonld = [], crumbs = [], cc = null, appHref = null, canonical = null }) {
  desc = trimDesc(withArticles(desc)); title = cutTitle(withArticles(title)); body = withArticles(body);
  // 5. structured data: a ranking page describes its first ranking as an ItemList (the places and their pages)
  if (!jsonld.some((j) => j['@type'] === 'ItemList')) {
    const ol = /<ol class="rank-list[^"]*">([\s\S]*?)<\/ol>/.exec(body);
    const items = ol ? [...ol[1].matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].slice(0, 20) : [];
    if (items.length >= 3) jsonld = jsonld.concat([{ '@context': 'https://schema.org', '@type': 'ItemList', name: title.replace(/ \| Nestlyzer$/, ''), itemListOrder: 'https://schema.org/ItemListOrderDescending', numberOfItems: items.length, itemListElement: items.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m[2].replace(/&amp;/g, '&'), url: (m[1].startsWith('http') ? '' : SITE) + m[1] })) }]);
  }
  LASTMOD_SEEN[p] = hashContent(title + desc + body);
  body = stackLabels(body);
  /* r31 (owner: copyright everywhere): every page states its rights holder, year and terms, for people and for search engines */
  if (!jsonld.some((j) => j.copyrightHolder)) jsonld = jsonld.concat([{ '@context': 'https://schema.org', '@type': 'WebPage', url: SITE + p, name: title.replace(/ \| Nestlyzer$/, ''), isPartOf: { '@type': 'WebSite', name: 'Nestlyzer', url: SITE + '/' }, copyrightHolder: { '@type': 'Person', name: 'Torsten Sauter' }, copyrightYear: 2026, license: SITE + '/legal/#terms', creditText: 'Nestlyzer (nestlyzer.com)' }]);
  const ld = jsonld.concat(crumbs.length ? [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: SITE + c[1] })) }] : []);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${canonical || p}"><meta name="copyright" content="© 2026 Torsten Sauter, Nestlyzer. All rights reserved.">
<meta property="og:type" content="website"><meta property="og:site_name" content="Nestlyzer"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${p}"><meta property="og:image" content="${SITE}/assets/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#F2F4F0">
<link rel="preload" href="/assets/fonts/bricolage-grotesque-latin-standard-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/assets/site.css?v=${VERSION}"><script>${STATIC_JS}</script><script defer src="/assets/top.js?v=${VERSION}"></script>${tracking({ ads: p !== '/legal/' })}
${ld.length ? `<script type="application/ld+json">${JSON.stringify(ld.length === 1 ? ld[0] : ld).replace(/</g, '\\u003c')}</script>` : ''}<script>if('serviceWorker' in navigator)navigator.serviceWorker.getRegistration().then(function(g){if(g)g.update().then(function(){setTimeout(function(){if(!g.waiting)return;try{var t=+sessionStorage.getItem('nz-upd')||0;if(Date.now()-t<6e4)return;sessionStorage.setItem('nz-upd',Date.now())}catch(e){return}location.reload()},5000)}).catch(function(){})}).catch(function(){})</script></head><body${/^\/(business|rankings\/business|best\/business)\//.test(p) ? ' class="biz"' : ''}><a class="skip" href="#main">Skip to content</a>${CONSENT_HTML}${header(false, cc, appHref)}
<main id="main" class="page">${crumbs.length > 1 ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a><span aria-hidden="true">›</span>` : `<span aria-current="page">${esc(c[0])}</span>`).join('')}</nav>` : ''}${cc && SANCTIONS_NOTE[cc] ? SANCTIONS_NOTE[cc] : ''}${body}${p === '/legal/' ? '' : SITE_NOTE.replace('class="nz-note"', 'class="nz-note nz-note-end"')}</main>${footer()}${STATIC_TAIL.replace('__CONSENT_HTML__', '').replace('__CONSENT_JS__', CONSENT_JS)}</body></html>`;
  write(p.replace(/^\//, '') + 'index.html', emojiSvg(html));
  if (!canonical) SITEMAP.push(p);
}
const SITEMAP = [];
/* 2.12.4: a page's <lastmod> is the day its content last changed (title, description and body hashed and kept in
   build/source/seo/lastmod.json), not the build date */
const LASTMOD_FILE = path.join(ROOT, 'build', 'source', 'seo', 'lastmod.json');
const LASTMOD_OLD = fs.existsSync(LASTMOD_FILE) ? JSON.parse(fs.readFileSync(LASTMOD_FILE, 'utf8')) : {};
const LASTMOD_SEEN = {};
const hashContent = (t) => crypto.createHash('sha1').update(String(t).replace(/\?v=[\w.]+/g, '')).digest('hex').slice(0, 16);

// ------------------------------------------------------------------ helpers for content
/* start-page depth dots follow the 2.8 data depth (rich/good = measured, regional = regional figures, basic) */
const DEPTH_CLS = (c) => (c.depth2 === 'rich' || c.depth2 === 'good' || c.depth === 'detailed') ? 'detailed' : c.depth2 === 'regional' ? 'partial' : 'foundation';
const depthText = (cc) => { const c = countries.find((x) => x.cc === cc), m = (c.measured || []).map((k) => catName(k).toLowerCase()), ms = m.length ? m.slice(0, -1).join(', ') + (m.length > 1 ? ' and ' : '') + m[m.length - 1] : '';
  if (c.depth === 'detailed') return 'Swiss data: municipal statistics, tax scenarios, housing estimates, regional figures and geography; their years differ.';
  if (c.depth2 === 'good') return 'Local data: official statistics on ' + ms + ' (local or regional figures, sources on every place page) plus population and geography.';
  if (c.depth2 === 'regional') return 'Regional data: official figures on ' + ms + ', population and geography, with the other criteria modelled from population and location.';
  return 'Data here: population and geography' + (ms ? ', plus ' + ms : '') + '; costs, schools and safety are estimated from them.'; };
const scoreCell = (v) => `<span class="chip ${v >= 70 ? 'tone-good' : v >= 50 ? 'tone-mid' : 'tone-bad'}"><b>${fmt(v)}</b></span>`;
const placeLink = (r, p = 'young_family') => PAGES[r.id] ? `<a href="${PAGES[r.id]}">${esc(r.name)}</a>` : `<a href="${appLink({ cc: r.country, p, sel: r.id })}">${esc(r.name)}</a>`;
// 2.15.12: the two strongest weighted criteria of a top-3 place for this profile (short labels, score out of 100)
const shortCat = (k) => catName(k).replace(/ \(.*$/, '').replace(/ and .*$/, '').replace(/^Education$/, 'Schools and family');
function whyTop(r, p) {
  try { const c = engine.categoriesFor(r, p), w = engine.weightsFor(r, p) || {};
    const top = Object.keys(c).filter((k) => w[k] > 0 && Number.isFinite(c[k])).sort((a, b) => c[b] * w[b] - c[a] * w[a]).slice(0, 2);
    return top.length ? `<span class="rl-why">${top.map((k) => `${esc(shortCat(k))} <b>${Math.round(c[k])}</b>`).join(' · ')}</span>` : ''; } catch (e) { return ''; }
}
function topList(list, cc, p, extra) {
  if (!list.length) return '<p class="muted">No municipality passes this profile here. The profile needs data this country does not have yet, or no place meets its minimums.</p>';
  return `<ol class="rank-list rl2">${list.map((x, i) => `<li style="--s:${Math.round(x.overall || 0)}"><span class="n">${x.rank}</span><span>${x.r.country !== cc ? flagImg(x.r.country, 12) + ' ' : ''}${placeLink(x.r, p)}<br><span class="small muted">${esc(localOf(x.r) || '')}, ${fmtInt(x.r.popNow)} residents</span>${i < 3 ? whyTop(x.r, p) : ''}</span>${scoreCell(x.overall)}</li>`).join('')}</ol><p class="small"><a href="${appLink({ cc, p, ...(extra || {}) })}">See all on the map</a></p>`;
}
function cats(r) { return engine.categories(r); }
const UNITS = { PT: ['parish', 'parishes'], IE: ['local electoral area', 'local electoral areas'], EL: ['community', 'communities'], CY: ['community', 'communities'], MT: ['locality', 'localities'] };
const unitW = (cc, n) => (UNITS[cc] || (WORLD.includes(cc) ? ['place', 'places'] : ['municipality', 'municipalities']))[n === 1 ? 0 : 1];
const units = (cc, n) => fmtInt(n) + ' ' + unitW(cc, n);
const pl = (n, w, ws) => fmtInt(n) + ' ' + (n === 1 ? w : (ws || w + 's'));
const MULTILINGUAL = new Set(['CH', 'BE', 'LU', 'FI']);
// non-Latin names get their Latin spelling next to them, in titles and headings
const kindSuffix = (r) => r.country === 'PL' && DUPNAME.has(r.country + '|' + r.name) ? ({ '1': ' (town)', '2': ' (rural)', '3': ' (town and rural)' }[String(r.oid).slice(-1)] || '') : '';
const latinName = (r) => /[\u0370-\u03ff\u0400-\u04ff]/.test(r.name) ? `${r.name} (${NestData.translit(r.name)})` : r.name;
/* r19: national comparisons for the place portraits (share of places in the same country that are smaller, less dense,
   lower, slower-growing); computed once per country from the same records */
const NATL = {};
function natl(cc) { if (NATL[cc]) return NATL[cc]; const recs = SH[cc].recs, srt = (a) => a.filter(Number.isFinite).sort((x, y) => x - y);
  const g5 = (r) => { const t = r.trend || {}; if (t.series_break) return null; const v = Number.isFinite(t.population_5y_pct) ? t.population_5y_pct : (r.factorRaw || {}).common_population_growth_5y; return Number.isFinite(v) && Math.abs(v) <= 25 ? v : null; };
  return (NATL[cc] = { n: recs.length, pop: srt(recs.map((r) => r.popNow)), dens: srt(recs.map((r) => r.area_km2 > 0 ? r.popNow / r.area_km2 : null)), alt: srt(recs.map((r) => (r.x || {}).alt)), grow: srt(recs.map(g5)), g5 }); }
function below(arr, v) { if (!Number.isFinite(v) || arr.length < 20) return null; let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; } return 100 * lo / arr.length; }
/* r19: a search snippet per place written from its own facts (residents, setting, strongest profile), in varied wording */
function placeDesc(r, cname, reg, ranked, nP) {
  const x = r.x || {}, fr = r.factorRaw || {}, nm = r.name.replace(/ \([^()]*residents\)$/, ''), hs = [...String(r.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const sk = Number.isFinite(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km;
  const set = x.lake && Number.isFinite(x.lake_km) && x.lake_km < 1 ? ', on ' + (/lake|lac|lago|see|sjön|järvi|meer|jezioro|jezero|vatn/i.test(x.lake) ? x.lake : 'Lake ' + x.lake) : Number.isFinite(sk) && sk < 2 ? ', on the coast' : Number.isFinite(x.alt) && x.alt > 900 ? ', at about ' + fmtInt(Math.round(x.alt / 10) * 10) + ' m' : '';
  const q = ranked.find(([k]) => !['swiss_lottery', 'hnw'].includes(k) && AUDIENCE[k] && RANK[r.country][k].n >= 20);
  const best = q ? `; best for ${AUDIENCE[q[0]]} (top ${Math.max(1, Math.ceil(100 * q[1].rank / RANK[r.country][q[0]].n))}% in ${cname})` : '';
  const head = `${nm}${reg ? ', ' + reg.name : ''}, ${cname}: ${fmtInt(r.popNow)} residents${set}${best}.`;
  const tails = [` Terrain, water, neighbours and its rank for ${nP} household profiles.`, ` How it ranks for ${nP} household profiles, with distances and growth.`, ` Setting, neighbours and fit for ${nP} kinds of household, from official data.`, ` A portrait in figures and rankings for ${nP} household profiles.`];
  const t = head + tails[hs % tails.length];
  return t.length <= 158 ? t : head.length <= 158 ? head : head.slice(0, 155).replace(/[\s,;:]+\S*$/, '') + '.';
}
function sizeLabel(r) { const p = r.population, u = unitW(r.country, 1); return p >= 100000 && !UNITS[r.country] ? 'city' : p >= 30000 ? 'large ' + u : p >= 10000 ? 'mid-sized ' + u : p >= 3000 ? 'compact ' + u : 'small ' + u; }
function nearest(r, n, pool) { if (!Number.isFinite(r.lat)) return []; return pool.filter((o) => o.id !== r.id && Number.isFinite(o.lat)).map((o) => ({ r: o, d: km([r.lon, r.lat], [o.lon, o.lat]) })).sort((a, b) => a.d - b.d).slice(0, n); }
function languageNote(r) {
  const A = cfg.languageAreas;
  let k = null;
  if (r.country === 'CH') k = r.canton === 'TI' ? 'italian' : ['GE', 'VD', 'NE', 'JU'].includes(r.canton) ? 'french' : ['FR', 'VS', 'BE', 'GR'].includes(r.canton) ? 'bilingual' : 'german';
  else for (const [kk, a] of Object.entries(A)) if ((a.countries || []).includes(r.country)) { k = kk; break; }
  return k && A[k] ? A[k].name.replace(' options', '') : '';
}

// daylight and sunset (same formulas as the app, 25-params.js)
const TZC = { PT: 0, IE: 0, UK: 0, IS: 0, FI: 2, EE: 2, LV: 2, LT: 2, RO: 2, BG: 2, EL: 2, CY: 2 };
function sunDay(r, summer) {
  if (!Number.isFinite(r.lat)) return null;
  // 2.15.17 (audit NZR-016): 'winter' is June in the Southern Hemisphere; clock times only where the time zone is known (European set)
  const d = (summer ? 23.44 : -23.44) * (r.lat < 0 ? -1 : 1) * Math.PI / 180, f = r.lat * Math.PI / 180, h0 = -0.833 * Math.PI / 180;
  const c = (Math.sin(h0) - Math.sin(f) * Math.sin(d)) / (Math.cos(f) * Math.cos(d));
  const len = c <= -1 ? 24 : c >= 1 ? 0 : 2 * Math.acos(c) * 180 / Math.PI / 15;
  const tz = (r.country === 'PT' && r.lon < -20 ? -1 : r.country === 'ES' && r.lon < -13 ? 0 : TZC[r.country] ?? 1) + (summer && r.country !== 'IS' ? 1 : 0);
  const noon = 12 - r.lon / 15 - (summer ? -1.8 : 1.6) / 60;
  const known = GISCO_CC.has(r.country) || r.country in TZC || ['UK', 'MK', 'RS', 'AL'].includes(r.country);
  return { len, set: !known || len >= 24 || len <= 0 ? null : noon + len / 2 + tz };
}
const hm = (h) => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; };
const clk = (h) => { h = (h + 24) % 24; const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const DUPNAME = new Set();
const METROS = {}; let METRO_HOME = null; // METROS[cc] = [{ name, recs, home }]
function metrosOf(cc) {
  if (METROS[cc]) return METROS[cc];
  const by = {};
  for (const r of SH[cc].recs) { const m = r.x && r.x.metro; if (m) (by[m] ||= []).push(r); }
  if (!METRO_HOME) { METRO_HOME = {}; for (const c2 of countries) { const xs = JSON.parse(read(`data/x/${c2.cc}.json`)); for (const m of xs.metros || []) if (m[3]) METRO_HOME[m[0]] = c2.cc; } }
  METROS[cc] = Object.entries(by).filter(([, l]) => l.length >= 5).map(([name, recs]) => ({ name, recs, home: !METRO_HOME[name] || METRO_HOME[name] === cc, pop: recs.reduce((a, r) => a + r.population, 0) })).sort((a, b) => b.pop - a.pop);
  return METROS[cc];
}
const metroPath = (cc, name) => `/${cslug(cc)}/greater-${slugify(name)}/`;
const metroTitle = (cc, m) => m.home ? `Greater ${m.name}` : `Greater ${m.name}, ${countries.find((x) => x.cc === cc).name} side`;
function metroPage(cc, m) {
  const cname = countries.find((x) => x.cc === cc).name, t = metroTitle(cc, m);
  const shown = KEY_PROFILES.filter((p) => engine.profiles[p]);
  const listFor = (p) => m.recs.map((r) => [r, RANK[cc][p].byId[r.id]]).filter((x) => x[1]).sort((a, b) => a[1].rank - b[1].rank).slice(0, 10).map(([r, b], i) => ({ r, rank: i + 1, overall: b.score }));
  const maxKm = Math.max(...m.recs.map((r) => r.x.metro_km || 0));
  const big = m.recs.slice().sort((a, b) => b.population - a.population).filter((r) => PAGES[r.id]).slice(0, 40);
  const body = `<h1>Best places to live in ${esc(t)}</h1><p class="lede">${units(cc, m.recs.length)} with ${fmtInt(m.pop)} residents within about ${fmtInt(Math.ceil(maxKm / 5) * 5)} km of ${esc(m.name)}${m.home ? '' : ', on the ' + esc(cname) + ' side of the border'}, ranked for ${SHOWN.length} household profiles. ${esc(depthText(cc))}</p>
<p class="small muted">A greater area here means every municipality whose nearest big-city core is ${esc(m.name)}, within a radius that grows with the size of the city (20 to 60 km). It is a practical commuting belt, not an official region.</p>
${!m.home ? (() => { const homeCc = countries.find((c2) => c2.cc !== cc && metrosOf(c2.cc).some((x) => x.name === m.name && x.home)); return homeCc ? `<p class="small">The core of the area lies in ${esc(homeCc.name)}: <a href="${metroPath(homeCc.cc, m.name)}">Greater ${esc(m.name)} in ${esc(homeCc.name)}</a>.</p>` : ''; })() : ''}
<div class="cta-band"><h2>Rank ${esc(t)} for your household</h2><a class="btn" href="${appLink({ cc, p: 'young_family', r: 'M:' + m.name })}">Open the map</a></div>
<div class="grid-2">${shown.map((p) => `<section class="card"><h2 style="font-size:var(--step-2)"><a href="${profilePath(p)}" style="color:inherit">For ${esc(AUDIENCE[p])}</a></h2>${topList(listFor(p), cc, p, { r: 'M:' + m.name })}</section>`).join('')}</div>
${big.length ? `<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">Towns in ${esc(t)}</h2><ul class="linklist">${big.map((r) => `<li>${placeLink(r)} <span class="small muted">${fmtInt(r.popNow)}</span></li>`).join('')}</ul></section>` : ''}`;
  const yf = listFor('young_family');
  page({ p: metroPath(cc, m.name), cc, appHref: appLink({ cc, p: 'young_family', r: 'M:' + m.name }), title: fitTitle([`Best places to live in ${t}`]), desc: `Where to live around ${m.name}: ${units(cc, m.recs.length)} in ${t} ranked for families, retirees, commuters and remote workers, from public data.`, body,
    crumbs: [['Home', '/'], [cname, countryPath(cc)], [t, metroPath(cc, m.name)]],
    jsonld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `Best places in ${t} for young families`, itemListElement: yf.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.r.name, url: PAGES[x.r.id] ? SITE + PAGES[x.r.id] : undefined })) }] });
}
function highlightsOf(r) {
  const x = r.x || {}, out = [], fr = r.factorRaw || {};
  if (x.land) out.push(`The landscape belongs to ${/Mountains|Alps|Apennines|Pyrenees|Plain|Delta|Riviera|Islands|Lakeland|Upland|Forest|Ardennes|Harz|Sudetes|Balkans|Massif|Vosges|Sierra/.test(x.land.split(', ')[0]) ? 'the ' : ''}${x.land.split(', ')[0]}.`);
  if (Number.isFinite(x.lake_km) && x.lake && x.lake_km < 8) out.push(x.lake_km < 1 ? `It lies on ${x.lake}.` : `${x.lake} is ${fmt(x.lake_km, 1)} km away.`);
  const seaKm = Number.isFinite(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km;
  if (Number.isFinite(seaKm) && seaKm < 15) out.push(seaKm < 2 ? `It is right on the coast${x.sea ? ' of the ' + x.sea.replace(/^The /, '') : ''}.` : `The ${x.sea || 'sea'} is ${fmt(seaKm)} km away.`);
  if (Number.isFinite(x.river_km) && x.river && x.river_km < 1) out.push(`The ${x.river} runs through or right past it.`);
  if (x.metro && Number.isFinite(x.metro_km) && x.metro_km > 3) out.push(`It is part of Greater ${x.metro}, ${fmt(x.metro_km)} km from the city centre.`);
  if (Number.isFinite(x.border_km) && x.border && x.border_km < 15) out.push(`The border with ${x.border} is ${fmt(x.border_km)} km away.`);
  const w = sunDay(r, false), su = sunDay(r, true);
  // r35: the daylight sentence is already in the place story and in the facts, so it is not repeated here; instead what the
  // EU Census 2021 says about arrivals, when it stands out
  void w; void su;
  if (Number.isFinite(x.c21_moved) && x.c21_moved >= 12) out.push(`About one resident in ${Math.max(2, Math.round(100 / x.c21_moved))} had moved here within the year before the 2021 census: a place people move to.`);
  else if (Number.isFinite(x.c21_moved) && x.c21_moved > 0 && x.c21_moved <= 4) out.push(`Only about one resident in ${Math.round(100 / x.c21_moved)} had moved here within the year before the 2021 census: a settled place where people stay.`);
  return out;
}


// ---- small inline graphics for the search-engine pages (no scripts, theme-aware through CSS variables)
const catName = (k) => (meta.categoryLabels[k] || k).replace('Environment and climate', 'Green space');
const bins = [34, 48, 60, 72, 85];
const binOf = (v) => bins.filter((b) => v >= b).length;
function dotMap(cc, p, title, recs0, R0, cap = 2600) {
  const R = R0 || RANK[cc][p]; if (!R) return '';
  const recs = (recs0 || SH[cc].recs).filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon) && !r.superseded);
  if (recs.length < 3) return '';
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const mlat = med(recs.map((r) => r.lat)), mlon = med(recs.map((r) => r.lon));
  const km = (r) => 111 * Math.hypot(r.lat - mlat, (r.lon - mlon) * Math.cos(mlat * Math.PI / 180));
  let pts = recs.filter((r) => km(r) < 1100);
  const onMap = new Set(pts.map((r) => r.id));
  const top10 = R.list.slice(0, 10).map((x, i) => ({ r: x.r, rank: i + 1 }));
  const top = top10.filter((t) => onMap.has(t.r.id)), off = top10.filter((t) => !onMap.has(t.r.id));
  if (pts.length > cap) { const keep = new Set(top.map((t) => t.r.id)); pts = pts.slice().sort((a, b) => b.popNow - a.popNow).slice(0, cap).filter((r) => !keep.has(r.id)).concat(pts.filter((r) => keep.has(r.id))); }
  const k = Math.cos(mlat * Math.PI / 180);
  const xs = pts.map((r) => r.lon * k), ys = pts.map((r) => -r.lat);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 600, H = Math.max(260, Math.min(620, Math.round(W * (y1 - y0) / Math.max(x1 - x0, 1e-6))));
  const sc = Math.min((W - 40) / Math.max(x1 - x0, 1e-6), (H - 40) / Math.max(y1 - y0, 1e-6));
  const X = (r) => 20 + (r.lon * k - x0) * sc + (W - 40 - (x1 - x0) * sc) / 2, Y = (r) => 20 + (-r.lat - y0) * sc + (H - 40 - (y1 - y0) * sc) / 2;
  const rad = pts.length > 1500 ? 1.6 : pts.length > 300 ? 2.4 : 3.6;
  const groups = [[], [], [], [], [], [], []];
  for (const r of pts) { const a = R.byId[r.id]; groups[a ? binOf(a.score) : 6].push(`M${X(r).toFixed(1)} ${Y(r).toFixed(1)}h0`); }
  const paths = groups.map((g, i) => g.length ? `<path class="${i === 6 ? 'dm-out' : 'dm-' + i}" stroke-width="${rad * 2}" d="${g.join('')}"/>` : '').join('');
  // pins: placed in rank order; a pin that would cover another moves outward and keeps a thin line to its place
  const placed = [];
  const pins = top.map((t) => {
    const px = X(t.r), py = Y(t.r); let bx = px, by = py, step = 0;
    while (placed.some((q) => Math.hypot(q[0] - bx, q[1] - by) < 20) && step < 60) { step++; const a = step * 2.399, d = 12 + step * 2.2; bx = Math.min(W - 11, Math.max(11, px + Math.cos(a) * d)); by = Math.min(H - 11, Math.max(11, py + Math.sin(a) * d)); }
    placed.push([bx, by]);
    const href = PAGES[t.r.id] || appLink({ cc, p, sel: t.r.id });
    const line = step ? `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}"/><circle class="dm-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.6"/>` : '';
    return `<a href="${href}" class="dm-pin">${line}<g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)})"><circle r="9"/><text y="3.5">${t.rank}</text></g><title>#${t.rank} ${esc(t.r.name)}</title></a>`;
  }).reverse().join('');
  if (!top10.length) title = title.replace(/; numbers mark the top 10$/, '') + ': no place here passes this profile yet, so every dot is grey';
  const offNote = off.length ? ` ${off.map((t) => '#' + t.rank).join(', ')} ${off.length > 1 ? 'lie' : 'lies'} outside this map (overseas).` : '';
  return `<figure class="dotmap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><g stroke-linecap="round">${paths}</g>${pins}</svg><figcaption><span>${esc(title)}.${esc(offNote)}</span><span class="dm-key"><i class="dm-0"></i>weaker<i class="dm-2"></i><i class="dm-3"></i><i class="dm-4"></i><i class="dm-5"></i>best fit <i class="dm-out"></i>not ranked</span></figcaption></figure>`;
}
function barList(items) { // [[label, value 0..100]]
  return `<ul class="bars">${items.map(([l, v]) => `<li><span class="bl">${esc(l)}</span><span class="bt"><span class="bf dm-${binOf(v)}" style="width:${Math.max(3, Math.min(100, v)).toFixed(0)}%"></span></span><b>${fmt(v)}</b>${(() => { const g = !Number.isFinite(v) ? '' : v >= 90 ? 'A+' : v >= 80 ? 'A' : v >= 70 ? 'B' : v >= 60 ? 'C' : v >= 50 ? 'D' : v >= 40 ? 'E' : 'F'; return g ? `<em class="grade g-${g[0].toLowerCase()}" title="Grade ${g}: score ${Math.round(v)} of 100">${g}</em>` : ''; })()}</li>`).join('')}</ul>`;
}
/* r10: same change-over-time block as the rich place pages (src/place/place.js) */
function trendHTML(p){const a=(Array.isArray(p)?p:[]).filter(x=>Number.isFinite(x.population)&&Number.isFinite(+x.year)).sort((x,y)=>x.year-y.year);if(a.length<2)return'';const L=a[a.length-1],by={};a.forEach(x=>by[+x.year]=x.population);
const cells=[1,3,5,10].map(h=>{const v=by[+L.year-h];if(!Number.isFinite(v)||!v)return null;const pc=(L.population-v)/v*100;return{h,pc};}).filter(Boolean);if(!cells.length)return'';
const f=x=>(x>0?'+':'')+x.toFixed(Math.abs(x)<10?1:0)+'%',cls=x=>x>0.25?'up':x<-0.25?'down':'flat',arr=x=>x>0.25?'↑':x<-0.25?'↓':'→';
const longest=cells[cells.length-1],short=cells[0],pa=(Math.pow(1+longest.pc/100,1/longest.h)-1)*100,seed=(L.population+ +L.year)%3;
let s;if(Math.abs(pa)<0.15)s=['Barely any movement: over '+longest.h+' years the population has held almost exactly where it was.','A remarkably steady place. '+longest.h+' years on, the headcount is within a whisker of where it started.','Stable is the word. The '+longest.h+'-year change rounds to almost nothing.'][seed];
else if(pa>0){s=(pa>1.5?['Growing fast: about '+pa.toFixed(1)+'% a year (compound) over '+longest.h+' years.','The population has grown by roughly '+pa.toFixed(1)+'% a year (compound) since '+(+L.year-longest.h)+'.','Fast growth: '+f(longest.pc)+' in '+longest.h+' years.']:['Growing steadily, around '+pa.toFixed(1)+'% a year (compound) over '+longest.h+' years.','Slow, steady growth: '+f(longest.pc)+' since '+(+L.year-longest.h)+'.','Gaining residents at a calm pace, '+f(longest.pc)+' over '+longest.h+' years.'])[seed];}
else{s=(pa<-1?['Losing residents quickly: about '+Math.abs(pa).toFixed(1)+'% a year (compound) over '+longest.h+' years.','A shrinking place. '+f(longest.pc)+' since '+(+L.year-longest.h)+'.','Clear decline: the population fell '+Math.abs(longest.pc).toFixed(1)+'% in '+longest.h+' years.']:['Edging down, about '+Math.abs(pa).toFixed(1)+'% a year (compound) over '+longest.h+' years.','A slow decline: '+f(longest.pc)+' since '+(+L.year-longest.h)+'.','Slightly fewer residents than '+longest.h+' years ago ('+f(longest.pc)+').'])[seed];}
if(cells.length>1&&Math.sign(short.pc)!==Math.sign(longest.pc)&&Math.abs(short.pc)>0.25)s+=short.pc>0?' The latest year turned upward, though.':' The latest year turned downward, though.';for(let i=1;i<a.length;i++){const j=a[i].population/a[i-1].population-1;if(a[i-1].population>=300&&Math.abs(j)>0.15){s='Over '+longest.h+' years the count changed by '+f(longest.pc)+'.'+' From '+a[i-1].year+' to '+a[i].year+' the count moved by '+f(j*100)+' in a single year; a jump that size often reflects a boundary change, which these figures alone cannot confirm.';break;}}/* r20 (NZ10-02): a jump is flagged, not explained */
return'<div class="trend"><ul class="trend-cells">'+cells.map(c=>'<li class="'+cls(c.pc)+'"><b>'+arr(c.pc)+' '+f(c.pc)+'</b><span>'+c.h+(c.h===1?' year':' years')+'</span></li>').join('')+'</ul><p>'+s+'</p></div>';}
function popChart(ap) {
  if (!ap || ap.length < 2) return '';
  const hi = Math.max(...ap.map((x) => x.population)), first = ap[0], last = ap[ap.length - 1];
  const W = 320, H = 126, bw = W / ap.length;
  const bars = ap.map((x, i) => { const h = Math.max(2, 74 * x.population / hi); return `<g><rect x="${(i * bw + 4).toFixed(1)}" y="${(102 - h).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="4"/><text x="${(i * bw + bw / 2).toFixed(1)}" y="118">${x.year}</text><text class="v" x="${(i * bw + bw / 2).toFixed(1)}" y="${(96 - h).toFixed(1)}">${fmtInt(x.population)}</text></g>`; }).join('');   // SEO brief A11: no per-bar <title> (it duplicated each label in the page text)
  const ch = (last.population / first.population - 1) * 100;
  return `<svg class="popchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Residents by year: ${ap.map((x) => x.year + ' ' + fmtInt(x.population)).join(', ')}">${bars}</svg><p class="small muted">${ch >= 0 ? '+' : '−'}${fmt(Math.abs(ch), 1)}% from ${first.year} to ${last.year}. Bars start at zero.</p>`;
}
// ------------------------------------------------------------------ municipality / town pages
// Source-pinned diagnostic notes. Country and profile identity stay explicit.
let LABFLAGS = null;
/* r30 (benchmark: monthly weather like BestPlaces and Nomad List): month by month from WorldClim 2.1 normals 1970-2000
   (Fick and Hijmans 2017, CC BY 4.0), drawn on the page itself (no script needed), with the same figures as a table */
const WCM = (() => { try { return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'build/source/worldclim_monthly.json.gz'))).toString('utf8')).rows; } catch (e) { return {}; } })();
/* r30: the place's Wikidata item (CC0), matched by its official LAU code; one item per place, ambiguous matches left out */
const WDQ = (() => { try { return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'build/source/wikidata_lau_qid.json.gz'))).toString('utf8')).rows; } catch (e) { return {}; } })();
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function climateMonths(r) {
  const w = WCM[r.id]; if (!w || w.length !== 36) return '';
  const lo = w.slice(0, 12), hi = w.slice(12, 24), pr = w.slice(24, 36), mn = Math.floor(Math.min(...lo, 0) / 5) * 5, mx = Math.ceil(Math.max(...hi) / 5) * 5, pm = Math.max(50, ...pr);
  const W = 600, H = 220, L = 34, R = 34, T = 14, B = 26, cw = (W - L - R) / 12, ty = (v) => T + (mx - v) / ((mx - mn) || 1) * (H - T - B), py = (v) => H - B - v / pm * (H - T - B) * 0.9;
  const tl = (a) => a.map((v, i) => (L + cw * (i + .5)).toFixed(1) + ',' + ty(v).toFixed(1)).join(' '), fmtC = (v) => String(Math.round(v)).replace('-', '−');
  const grid = []; for (let v = mn; v <= mx; v += 5) grid.push(`<line x1="${L}" x2="${W - R}" y1="${ty(v).toFixed(1)}" y2="${ty(v).toFixed(1)}" stroke="currentColor" stroke-opacity=".12"/><text x="${L - 6}" y="${(ty(v) + 3).toFixed(1)}" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">${fmtC(v)}°</text>`);
  const bars = pr.map((v, i) => `<rect x="${(L + cw * i + cw * .22).toFixed(1)}" y="${py(v).toFixed(1)}" width="${(cw * .56).toFixed(1)}" height="${(H - B - py(v)).toFixed(1)}" fill="#2E6DB4" fill-opacity=".28"/>`).join('');
  const lab = MON.map((m, i) => `<text x="${(L + cw * (i + .5)).toFixed(1)}" y="${H - 8}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".75">${m}</text>`).join('');
  const warm = hi.indexOf(Math.max(...hi)), cold = lo.indexOf(Math.min(...lo)), wet = pr.indexOf(Math.max(...pr)), dry = pr.indexOf(Math.min(...pr)), tot = pr.reduce((a, b) => a + b, 0);
  const sum = `${MON[warm]} is the warmest month (about ${fmtC(hi[warm])} °C by day), ${MON[cold]} the coldest (about ${fmtC(lo[cold])} °C at night). Rain or snow: about ${fmtInt(Math.round(tot / 10) * 10)} mm a year, most in ${MON[wet]}, least in ${MON[dry]}.`;
  return `<section class="card" id="climate-months"><h2>Climate through the year</h2><p>${esc(sum)}</p><figure class="nz-clim" style="margin:10px 0 0"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly temperatures and precipitation in ${esc(r.name)}" style="width:100%;height:auto;max-width:640px">${grid.join('')}${bars}<polyline points="${tl(hi)}" fill="none" stroke="#D9622B" stroke-width="2.2"/><polyline points="${tl(lo)}" fill="none" stroke="#2E6DB4" stroke-width="2.2"/>${lab}</svg><figcaption class="small muted">Orange: average daily high. Blue: average nightly low. Bars: precipitation (highest month ${fmtInt(Math.round(pr[wet]))} mm). Normals 1970–2000, WorldClim 2.1 (Fick and Hijmans 2017, CC BY 4.0), at the place's map point.</figcaption></figure><details class="small"><summary>Show as a table</summary><div class="tw"><table class="table"><thead><tr><th>Month</th><th class="num">High °C</th><th class="num">Low °C</th><th class="num">Precipitation mm</th></tr></thead><tbody>${MON.map((m, i) => `<tr><td>${m}</td><td class="num">${String(hi[i].toFixed(1)).replace('-', '−')}</td><td class="num">${String(lo[i].toFixed(1)).replace('-', '−')}</td><td class="num">${fmtInt(Math.round(pr[i]))}</td></tr>`).join('')}</tbody></table></div></details></section>`;
}
function evidenceNote(r, cc) {
  if (!LABFLAGS) {
    LABFLAGS = new Map();
    const L = JSON.parse(read('data/evidence/lab.json'));
    if (L.schema !== 'nz-evidence-lab-2') throw Error('Stale Evidence Lab schema');
    for (const [country, ref] of Object.entries(L.details)) {
      const detail = JSON.parse(read(ref.path.slice(1)));
      if (detail.input_sha256 !== L.input_sha256) throw Error('Mixed evidence snapshots');
      for (const [profile, d] of Object.entries(detail.profiles)) for (const x of d.examples || []) {
        const key=country+'|'+x.representative;
        if (!LABFLAGS.has(key)) LABFLAGS.set(key,{profile,x,base:L.bases[country][L.profiles[profile].business?'business':'household']});
      }
    }
  }
  const d=LABFLAGS.get(cc+'|'+r.id); if(!d)return '';
  const p=engine.profiles[d.profile]; if(!p)return '';
  const support=d.base.level==='county'?'County-level context shared by '+d.x.places+' ranked place'+(d.x.places===1?'':'s')+'.':'Context for this place.';
  return `<p class="small"><b>Evidence Lab diagnostic:</b> ${esc(p.name)} differs from ${esc(d.base.label.toLowerCase())} (${fmt(d.x.y,2)} ${esc(d.base.unit)}; ${esc(d.base.period)}). ${esc(support)} This is not a causal explanation or independent validation. <a href="/evidence-lab/?cc=${esc(cc)}&amp;p=${esc(d.profile)}">Inspect the comparison</a></p>`;
}
function placePage(r) {
  const cc = r.country, reg = regionOf(r), c = cats(r), fr = r.factorRaw || {}, g = r.geo || {};
  const cname = countries.find((x) => x.cc === cc).name;
  const rows = SHOWN.slice(0, 3).map((p) => {   // 2.15.16: first three rows in the HTML, the rest from compact data (assets/ranks.js)
    const a = RANK[cc][p].byId[r.id], b = reg ? RRANK[cc][reg.code].p[p].byId[r.id] : null;
    const why = a ? '' : (() => { const s = engine.scoreRaw(r, p, 55, cc); if (!s) return 'not enough data'; const f = engine.eligibilityFail(r, p, cc) || ''; return f.replace(/^(.*) floor$/i, (m0, k) => 'below the minimum for ' + k.toLowerCase()).replace(/population/i, 'too few residents'); })();
    return `<tr><td><a href="${profilePath(p)}">${esc(engine.profiles[p].name)}</a></td><td class="num nowrap">${a ? `<span class="sbar"><i class="dm-${binOf(a.score)}" style="width:${Math.round(a.score)}%"></i></span>${scoreCell(a.score)}` : ''}</td><td class="num">${a ? `#${fmtInt(a.rank)} of ${fmtInt(RANK[cc][p].n)}` : `<span class="small muted">not ranked: ${esc(why)}</span>`}</td><td class="num">${b ? `#${b.rank} of ${RRANK[cc][reg.code].p[p].n}` : '–'}</td><td class="nowrap"><a class="small" href="${appLink({ cc, p, sel: r.id })}" aria-label="${esc(engine.profiles[p].name)} on the map">Map</a></td></tr>`;
  }).join('');
  // 2.15.30 SEO brief A1: every profile row is in the HTML (the data a page talks about must be in the page). Rows after the
  // first three use compact markup (no bar, no app link) so the 16,000 rich pages stay inside the site-size budget.
  const moreRows = SHOWN.slice(3).map((p) => { const a = RANK[cc][p].byId[r.id], b = reg ? RRANK[cc][reg.code].p[p].byId[r.id] : null;
    let why = ''; if (!a) { const s0 = engine.scoreRaw(r, p, 55, cc); why = !s0 ? 'not enough data' : (engine.eligibilityFail(r, p, cc) || '').replace(/^(.*) floor$/i, (m0, k) => 'below the minimum for ' + k.toLowerCase()).replace(/population/i, 'too few residents'); }
    return `<tr><td>${esc(engine.profiles[p].name)}<td>${a ? Math.round(a.score) : '–'}<td>${a ? `#${fmtInt(a.rank)} of ${fmtInt(RANK[cc][p].n)}` : `not ranked: ${esc(why || 'below a minimum')}`}<td>${b ? `#${b.rank} of ${RRANK[cc][reg.code].p[p].n}` : '–'}`; }).join('');   // minimal markup: 16,316 pages x 23 rows must fit the 850 MB budget
  const lazyRows = SHOWN.slice(3).map((p) => { const a = RANK[cc][p].byId[r.id], b = reg ? RRANK[cc][reg.code].p[p].byId[r.id] : null;
    let why = 0; if (!a) { const s = engine.scoreRaw(r, p, 55, cc); why = !s ? 'not enough data' : (engine.eligibilityFail(r, p, cc) || '').replace(/^(.*) floor$/i, (m0, k) => 'below the minimum for ' + k.toLowerCase()).replace(/population/i, 'too few residents'); }
    return [SHOWN.indexOf(p), a ? Math.round(a.score * 10) / 10 : null, a ? a.rank : null, RANK[cc][p].n, b ? b.rank : null, b ? RRANK[cc][reg.code].p[p].n : null, why]; });
  const ranked = SHOWN.map((p) => [p, RANK[cc][p].byId[r.id]]).filter((x) => x[1]).sort((a, b) => a[1].rank / RANK[cc][a[0]].n - b[1].rank / RANK[cc][b[0]].n);
  const NICHE = new Set(['swiss_lottery', 'hnw']);
  /* 2.15.30-r5: places in the top 10 of a household profile can show a badge on their own site; one shared image, the text carries the rank */
  const topPick = ranked.filter(([p]) => !NICHE.has(p) && AUDIENCE[p] && RANK[cc][p].n >= 20 && ranked.length).find(([p, a]) => a.rank <= 10);
  const badgeBlock = topPick ? (() => { const [p, a] = topPick, txt = `#${a.rank} of ${fmtInt(RANK[cc][p].n)} in ${cname} for ${AUDIENCE[p]}`, code = `<a href="${SITE}${PAGES[r.id]}" style="display:inline-flex;align-items:center;gap:8px;font:600 14px/1.2 system-ui,sans-serif;color:#0B2E5C;text-decoration:none"><img src="${SITE}/assets/badge.svg" alt="Nestlyzer" width="132" height="36">${esc(r.name)}: ${txt}</a>`;
    return `<details class="embed"><summary><img src="/assets/badge.svg" alt="" width="88" height="24"><span>${esc(r.name)} is ${txt}. Show it on your website</span></summary><div class="embed-why"><p>A town hall, estate agent or tourist office can show this result as a small badge. It is free, links visitors to the full evidence on this page, updates itself when the data does, and sets no cookies.</p><div class="embed-prev">${code}</div><p class="small">Copy this code into your site:</p><textarea readonly rows="3" onclick="this.select()">${esc(code)}</textarea><p class="small">More widgets (ranking, place card, town search): <a href="/embed/">Nestlyzer on your website</a>.</p></div></details>`;   /* r39b (owner: widget buttons too intrusive, should say WHY, carry our logo) */ })() : '';
  const best = ranked.filter(([p]) => !NICHE.has(p)).slice(0, 3).map(([p, a]) => `${AUDIENCE[p]} (top ${Math.max(1, Math.ceil(100 * a.rank / RANK[cc][p].n))}%, #${fmtInt(a.rank)} of ${fmtInt(RANK[cc][p].n)})`);
  // SEO brief A7: household pages show only what household profiles weigh; business-location factors (crypto hub, port
  // access, truck radius...) stay on business pages
  const HH_CATS = new Set(SHOWN.flatMap((p) => Object.keys((engine.profiles[p] || {}).weights || {})));
  const top = Object.entries(c).filter(([k]) => (!HH_CATS.size || HH_CATS.has(k)) && !k.endsWith('_access') && !(k === 'coast' && !((Number.isFinite(fr.geo_shore_km) ? fr.geo_shore_km : fr.geo_coast_km) < 80))).sort((a, b) => b[1] - a[1]);
  const t = r.trend || {};
  const five = t.series_break ? null : Number.isFinite(t.population_5y_pct) ? t.population_5y_pct : fr.common_population_growth_5y;
  const facts = [
    ['Residents', fmtInt(r.popNow)], r.area_km2 > 0 ? ['Density', fmtInt(r.popNow / r.area_km2) + ' per km²'] : Number.isFinite(r.density) && r.density > 0 ? ['Density', fmtInt(r.density) + ' per km²'] : null, r.area_km2 > 0 ? ['Area', fmt(r.area_km2, 1) + ' km²'] : null,
    Number.isFinite(five) ? ['5-year growth', signed(five) + '%'] : null,
    Number.isFinite(fr.single_income_tax_100k) ? ['Tax, single, CHF 100k', fmt(fr.single_income_tax_100k, 1) + '%'] : null,
    Number.isFinite(fr.family_income_tax_100k) ? ['Tax, family, CHF 100k', fmt(fr.family_income_tax_100k, 1) + '%'] : null,
    Number.isFinite(fr.wealth_tax_1m) ? ['Wealth tax on CHF 1m', fmt(fr.wealth_tax_1m, 2) + '‰'] : null,
    Number.isFinite(fr.geo_hub_airport_km) ? ['Hub airport', `${fmt(fr.geo_hub_airport_km)} km` + (g.hubAirport ? ` (${g.hubAirport.replace(/ Airport.*$/, '')})` : '')] : null,
    Number.isFinite(fr.geo_major_city_km) ? ['Nearest city of 100k+', fr.geo_major_city_km === 0 ? 'Itself' : fmt(fr.geo_major_city_km) + ' km'] : null,
    Number.isFinite(fr.geo_catchment_30km) ? ['Within 30 km', fmtInt(fr.geo_catchment_30km) + ' people'] : null,
    (Number.isFinite(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km) < 80 ? ['Sea coast', fmt(Number.isFinite(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km) + ' km'] : null,
    Number.isFinite(fr.geo_shore_km) && fr.geo_shore_km < 30 && (Number.isFinite(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km) > fr.geo_shore_km + 1 ? ['Lake shore', fmt(fr.geo_shore_km) + ' km' + ((r.x || {}).shore ? ' (' + (/lake|lac|lago|see|sjön|järvi|meer|jezioro|jezero|vatn/i.test(r.x.shore) ? r.x.shore : 'Lake ' + r.x.shore) + ')' : '')] : null,
    r.x && r.x.kg && KG[r.x.kg] ? ['Climate type', KG[r.x.kg] + ' (' + r.x.kg + ')'] : null,
    r.x && Number.isFinite(r.x.wc_hi) && Number.isFinite(r.x.wc_lo) ? ['Climate 1970–2000', String(r.x.wc_hi).replace('-', '−') + ' °C summer, ' + String(r.x.wc_lo).replace('-', '−') + ' °C winter' + (Number.isFinite(r.x.wc_pr) ? ', ' + fmtInt(r.x.wc_pr) + ' mm rain' : '')] : null,   // WorldClim 2.1: warmest-month high, coldest-month low
    r.x && Number.isFinite(r.x.fi_m2) ? ['Older homes, ' + r.x.fi_m2_y, 'EUR ' + fmtInt(r.x.fi_m2) + ' per m²'] : null,   // r28: Statistics Finland 13mx (flats and terraced houses in housing companies)
    r.x && Number.isFinite(r.x.at_land_m2) ? [String(r.oid) === '90001' ? 'Building land, district median' : 'Building land 2021–25', 'EUR ' + fmtInt(r.x.at_land_m2) + ' per m²'] : null,   // r29: STATISTIK AUSTRIA, at 2025 prices
    r.x && Number.isFinite(r.x.at_flat_m2) ? [String(r.oid) === '90001' ? 'Newer flats, district median' : 'Newer flats in the district', 'EUR ' + fmtInt(r.x.at_flat_m2) + ' per m²'] : null,   // built since 1991, mid-sized
    r.x && Number.isFinite(r.x.be_house_med) ? ['Median sale price ' + r.x.be_y, 'house EUR ' + fmtInt(r.x.be_house_med) + (Number.isFinite(r.x.be_flat_med) ? ', flat EUR ' + fmtInt(r.x.be_flat_med) : '')] : null,   // r29: Statbel
    r.x && Number.isFinite(r.x.nl_woz) ? ['Home value (WOZ) ' + r.x.nl_woz_y, 'EUR ' + fmtInt(r.x.nl_woz) + ' average'] : null,   // r29: CBS, on 1 January
    // r35: one definition for every European place (EU Census 2021, DEGURBA, GISCO services, DVF), see build/build_eu_harmonised.py
    r.x && Number.isFinite(r.x.c21_kids) && Number.isFinite(r.x.c21_old) ? ['Age mix (Census 2021)', fmtInt(r.x.c21_kids) + '% under 15, ' + fmtInt(r.x.c21_old) + '% aged 65 and over'] : null,
    r.x && Number.isFinite(r.x.c21_moved) ? ['New arrivals (Census 2021)', fmt(r.x.c21_moved, 1) + '% lived elsewhere a year earlier' + (Number.isFinite(r.x.c21_abroad) && r.x.c21_abroad >= 0.1 ? ', ' + fmt(r.x.c21_abroad, 1) + '% came from abroad' : '')] : null,
    r.x && Number.isFinite(r.x.c21_foreign) ? ['Born abroad (Census 2021)', fmt(r.x.c21_foreign, 1) + '% of residents'] : null,
    r.x && Number.isFinite(r.x.c21_work) ? ['In work (Census 2021)', fmtInt(r.x.c21_work) + ' per 100 residents aged 15 to 64'] : null,
    r.x && [1, 2, 3].includes(r.x.degurba) ? ['Settlement type (EU)', ['', 'city', 'town or suburb', 'rural area'][r.x.degurba]] : null,
    r.x && Number.isFinite(r.x.hosp_km) ? ['Nearest hospital', (r.x.hosp_km < 1 ? 'under 1 km' : fmt(r.x.hosp_km, r.x.hosp_km < 10 ? 1 : 0) + ' km') + (r.x.hosp25 > 1 ? ', ' + fmtInt(r.x.hosp25) + ' within 25 km' : '')] : null,
    r.x && Number.isFinite(r.x.school2_km) ? ['Nearest secondary school', r.x.school2_km < 1 ? 'under 1 km' : fmt(r.x.school2_km, 1) + ' km'] : null,
    r.x && Number.isFinite(r.x.dvf_m2) ? ['Homes sold since 2021, median', 'EUR ' + fmtInt(r.x.dvf_m2) + ' per m²'] : null,   // DVF, houses and flats
    r.x && Number.isFinite(r.x.bb100_pct) ? ['Fast broadband', fmtInt(r.x.bb100_pct) + '% can get 100 Mbit/s' + (Number.isFinite(r.x.ftth_pct) ? ', ' + fmtInt(r.x.ftth_pct) + '% fibre' : '')] : null,   // r28: Arcep, June 2026, homes and premises
    r.x && Number.isFinite(r.x.alt) ? ['Terrain around it', 'about ' + fmtInt(Math.round(r.x.alt / 10) * 10) + ' m, height range ' + fmtInt(Math.round((r.x.relief || 0) / 10) * 10) + ' m'] : null,
    r.x && Number.isFinite(r.x.lake_km) && r.x.lake_km < 25 && r.x.lake ? ['Nearest large lake', r.x.lake + ', ' + (r.x.lake_km < 1 ? 'on the shore' : fmt(r.x.lake_km, r.x.lake_km < 10 ? 1 : 0) + ' km')] : null,
    r.x && Number.isFinite(r.x.river_km) && r.x.river_km < 10 && r.x.river ? ['Nearest major river', r.x.river + ', ' + (r.x.river_km < 1 ? 'under 1 km' : fmt(r.x.river_km, 1) + ' km')] : null,
    r.x && Number.isFinite(r.x.rail_km) ? ['Main railway line', r.x.rail_km < 1 ? 'under 1 km' : fmt(r.x.rail_km, 1) + ' km'] : null,
    r.x && Number.isFinite(r.x.border_km) && r.x.border_km < 60 && r.x.border ? ['Border with ' + r.x.border, fmt(r.x.border_km) + ' km'] : null,
    r.x && Number.isFinite(r.x.cap_km) && SH[cc].capital ? ['Distance to ' + SH[cc].capital, fmt(r.x.cap_km) + ' km'] : null,
    r.x && Number.isFinite(r.x.pop10) ? ['Within 10 km', fmtInt(r.x.pop10) + ' people'] : null,
    r.x && r.x.metro ? ['Greater area', 'Greater ' + r.x.metro + (r.x.metro_km > 3 ? ', ' + fmt(r.x.metro_km) + ' km out' : ', the core')] : null,
    r.x && r.x.land ? ['Landscape', r.x.land] : null,
    (() => { const w = sunDay(r, false); return w ? ['Winter daylight', hm(w.len) + (w.set != null ? ', sunset ' + clk(w.set) : '')] : null; })(),
  ].filter(Boolean);
  const note = cc === 'CH' ? cfg.placeNotes[stripParen(r.name) + '|' + r.canton] : null;
  const pool = SH[cc].recs;
  const near = nearest(r, 8, cc === 'CH' ? pool : pool.filter((o) => PAGES[o.id] || o.population >= 5000));
  const lang = languageNote(r);
  const intro = `${r.name} is a ${sizeLabel(r)} in ${reg && slugify(reg.name) !== slugify(r.name) ? reg.name + ', ' : ''}${cname}, home to ${fmtInt(r.popNow)} people${lang && MULTILINGUAL.has(cc) ? ` in the ${lang} area` : ''}. ` + (best.length ? `Of the ${SHOWN.length} household rankings on Nestlyzer, its strongest are ${best.join(', ')}.` : `It does not pass the minimums of any household profile in ${cname} yet, usually because of its size or missing local data.`);
  const hl = highlightsOf(r);
  /* r15: a short story in the house voice, built only from the figures on this page */
  const story = (() => { const x = r.x || {}, w0 = sunDay(r, false), s0 = sunDay(r, true), seaK = Number.isFinite(fr.geo_sea_km) ? fr.geo_sea_km : fr.geo_coast_km;
    const pc = ([p, a]) => Math.max(1, Math.ceil(100 * a.rank / RANK[cc][p].n)), okp = ranked.filter(([p]) => !NICHE.has(p) && AUDIENCE[p] && RANK[cc][p].n >= 20);
    const N0 = natl(cc), dens0 = r.area_km2 > 0 ? r.popNow / r.area_km2 : null, sp = below(N0.pop, r.popNow), gv = N0.g5(r);
    return placeStoryRich({ id: r.id, name: r.name, cname, pop: r.popNow, region: reg ? reg.name : '', nC: N0.n, sizePct: sp, sizeRank: sp == null ? null : N0.pop.length - Math.round(sp * N0.pop.length / 100),
      densPct: below(N0.dens, dens0), altPct: below(N0.alt, x.alt), growPct: gv == null ? null : below(N0.grow, gv), kg: x.kg, seaKmAny: Number.isFinite(seaK) ? seaK : null,
      near: nearest(r, 2, SH[cc].recs.filter((o) => (o.popNow || o.population) >= 300)).map((o) => ({ name: o.r.name, km: o.d })), pop10: Number.isFinite(x.pop10) ? x.pop10 : null,
      cap: SH[cc].capital || '', capKm: Number.isFinite(x.cap_km) ? x.cap_km : null, border: x.border || '', borderKm: Number.isFinite(x.border_km) ? x.border_km : null, mwayKm: Number.isFinite(x.mway_km) ? x.mway_km : null, railKm: Number.isFinite(x.rail_km) ? x.rail_km : null,
      density: r.area_km2 > 0 ? r.popNow / r.area_km2 : r.density, densityOk: r.area_km2 > 0 && Number.isFinite(r.popNow) && r.popNow > 0, growth: five, 
      alt: Number.isFinite(x.alt) ? x.alt : null, relief: Number.isFinite(x.relief) ? x.relief : null, lake: x.lake, lakeKm: Number.isFinite(x.lake_km) ? x.lake_km : null,
      sea: x.sea, seaKm: Number.isFinite(seaK) && seaK < 15 ? seaK : null, river: x.river, riverKm: Number.isFinite(x.river_km) ? x.river_km : null,
      metro: x.metro, metroKm: Number.isFinite(x.metro_km) ? x.metro_km : null,
      winterH: w0 ? w0.len : null, winterLen: w0 ? hm(w0.len) : '', winterSet: w0 && w0.set != null ? clk(w0.set) : '', summerSet: s0 && s0.set != null ? clk(s0.set) : '',
      best: okp.slice(0, 2).map((q) => ({ aud: AUDIENCE[q[0]], pct: pc(q) })), worst: okp.slice(-2).reverse().map((q) => ({ aud: AUDIENCE[q[0]], pct: pc(q) })) }); })();
  const ctaHref = appLink({ cc, p: (ranked.find(([k]) => !NICHE.has(k)) || ranked[0] || ['young_family'])[0], sel: r.id });
  /* r16: the home page's daily place comes from these stories (larger places with a full page, two paragraphs) */
  if (r.popNow >= 8000 && PAGES[r.id]) { const ps = [...story.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1]); if (ps.length >= 2) TODAY_POOL.push({ id: r.id, cc, n: r.name, c: cname, h: PAGES[r.id], t: ps[0], u: ps[1], b: (() => { const q = ranked.find(([k]) => !NICHE.has(k)); return q ? AUDIENCE[q[0]] + ' (top ' + Math.max(1, Math.ceil(100 * q[1].rank / RANK[cc][q[0]].n)) + '% of ' + cname + ')' : ''; })() }); }
  const body = `<h1><span class="nz-sarms" data-sarms hidden data-id="${esc(r.id)}" data-cc="${cc}" data-oid="${esc(String(r.oid))}"${armsAttr(cc, r.oid)} data-gisco="${esc(r.gisco || '')}" data-lat="${r.lat == null ? '' : r.lat}" data-lon="${r.lon == null ? '' : r.lon}" data-name="${esc(r.name)}" data-cname="${esc(cname)}" style="float:right;margin:0 0 6px 14px;line-height:0"></span>Living in ${esc(latinName(r) + kindSuffix(r))}${DUPNAME.has(cc + '|' + r.name) && reg ? `<span class="h1-sub">, ${esc(reg.name)}</span>` : ''}</h1><p class="lede">${esc(intro)}</p>
<div class="facts">${facts.map(([k, v]) => `<div class="fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>${evidenceNote(r, cc)}
${story}
${ourAnalysis(r, cc, ranked, five, reg)}
${climateMonths(r)}
<div class="cta-band"><h2>See ${esc(r.name)} on the map</h2><a class="btn" href="${ctaHref}">Open in Nestlyzer</a></div>
${hl.length ? `<section class="card" style="margin-top:18px"><h2 style="font-size:var(--step-2);margin-bottom:8px">Good to know about ${esc(r.name)}</h2><ul>${hl.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>${r.x && r.x.metro && metrosOf(cc).some((m) => m.name === r.x.metro) ? `<p class="small"><a href="${metroPath(cc, r.x.metro)}">Best places in Greater ${esc(r.x.metro)}</a></p>` : ''}</section>` : ''}
<section class="card" style="margin-top:18px"><h2 style="font-size:var(--step-2);margin-bottom:8px">Strengths and trade-offs</h2>${barList(top.map(([k, v]) => [catName(k), v]))}${MEGA_OF[r.id] ? `<p class="small" style="margin-top:10px">Part of the <a href="/districts/${MEGA_OF[r.id][0]}/">${esc(MEGA_OF[r.id][1])} district map</a>: see how it ranks against the other ${MEGA_OF[r.id][2] - 1} districts and towns of the city, on the city\u2019s real map.</p>` : ''}

${note ? `<h3 style="margin-top:18px">Local context</h3><p>${esc(note.setting)} ${esc(note.background || '')}</p>${note.proximity ? `<p>${esc(note.proximity)}</p>` : ''}${note.watch ? `<p><b>Watch:</b> ${esc(note.watch)}</p>` : ''}` : ''}
${t.annual_population ? `<h3 style="margin-top:18px">Residents by year</h3>${popChart(t.annual_population)}${trendHTML(t.annual_population)}${t.series_break ? `<p class="small muted">${esc(t.series_break.note)}</p>` : ''}` : ''}
${near.length ? `<h3 style="margin-top:18px">Nearby</h3><ul class="linklist">${near.map((o) => `<li>${placeLink(o.r)} <span class="small muted">${Math.round(o.d)} km</span></li>`).join('')}</ul>` : ''}</section>
<details class="card nz-ranks" style="margin-top:18px"><summary><h2 style="display:inline;font-size:var(--step-2)">How ${esc(r.name)} ranks for every profile</h2></summary><p class="small muted">Scores run 0 to 100 against every municipality in ${esc(cname)}. Ranks count only the places that pass each profile's minimums, so the totals differ by profile. ${esc(depthText(cc))}</p><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Profile</th><th class="num">Score</th><th class="num">In ${esc(cname)}</th><th class="num">In ${esc(reg ? reg.name : 'region')}</th><th></th></tr></thead><tbody>${rows}${moreRows}</tbody></table></div>${badgeBlock}</details>
<p class="small muted" style="margin-top:20px">Data: ${cc === 'CH' ? 'Swiss FSO regional portraits and boundaries, ESTV tax burden 2018, Eurostat LAU statistics; locations EDJNet LAU centres' : GISCO_CC.has(cc) ? 'Eurostat LAU statistics ' + ((meta.population || {}).year || 2024) + (cc === 'AT' ? ', Statistics Austria' : '') + '; locations EDJNet LAU centres' : 'national statistics office and other public sources, each named with its period on the method page'}; airports OurAirports; coastline Natural Earth${r.x && (Number.isFinite(r.x.c21_kids) || r.x.degurba) ? '; Census 2021 and degree of urbanisation Eurostat' : ''}${r.x && (Number.isFinite(r.x.hosp_km) || Number.isFinite(r.x.school2_km)) ? '; hospitals and schools Eurostat GISCO from national registers' : ''}${r.x && Number.isFinite(r.x.dvf_m2) ? '; sales DGFiP DVF (Licence Ouverte)' : ''}${r.x && Number.isFinite(r.x.at_land_m2) ? '; prices STATISTIK AUSTRIA' : ''}${r.x && Number.isFinite(r.x.be_house_med) ? '; prices Statbel (CC BY 4.0)' : ''}${r.x && Number.isFinite(r.x.nl_woz) ? '; WOZ values CBS (CC BY 4.0)' : ''}${r.x && Number.isFinite(r.x.fi_m2) ? '; home prices Statistics Finland table 13mx (CC BY 4.0)' : ''}${r.x && Number.isFinite(r.x.bb100_pct) ? '; broadband Arcep Ma connexion internet, June 2026 (Licence Ouverte 2.0)' : ''}${r.x && Number.isFinite(r.x.wc_hi) ? '; climate WorldClim 2.1, 1970–2000 (CC BY 4.0)' : ''}. Page generated ${TODAY}; each figure keeps its own data year.</p><script src="/assets/arms.js?v=${VERSION}" defer></script>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'Place', name: r.name, url: SITE + PAGES[r.id], ...(WDQ[r.id] ? { sameAs: 'https://www.wikidata.org/wiki/' + WDQ[r.id] } : {}), additionalProperty: [{ '@type': 'PropertyValue', name: 'Residents', value: r.popNow }], address: { '@type': 'PostalAddress', addressRegion: reg ? reg.name : undefined, addressCountry: FLAG[cc] || cc }, ...(Number.isFinite(r.lat) ? { geo: { '@type': 'GeoCoordinates', latitude: r.lat, longitude: r.lon } } : {}), containedInPlace: { '@type': 'AdministrativeArea', name: reg ? reg.name : cname }, ...(PLACE_QID[r.id] ? { sameAs: 'https://www.wikidata.org/wiki/' + PLACE_QID[r.id] } : {}) }];
  /* 2.15.30-r5: two different places with the same name in the same region get distinct titles (the second names its population) */
  let ptitle = fitTitle([`Living in ${latinName(r)}${kindSuffix(r)}`, DUPNAME.has(cc + '|' + r.name) && reg ? `, ${reg.name}` : '', `, ${cname}`, ': ranks and facts']);
  if (PTITLES.has(ptitle)) { const bn = latinName(r).replace(/ \([^()]*residents\)$/, ''), rg = (r.name.match(/ \(([^(),]+), [\d,.]+ residents\)$/) || [])[1] || (reg && reg.name) || ''; ptitle = fitTitle([`${bn}${kindSuffix(r)}`, rg ? `, ${rg}` : '', `, ${fmtInt(r.popNow || r.population)} residents`, `, ${cname}`]); if (PTITLES.has(ptitle)) ptitle = fitTitle([`${bn}, ${fmtInt(r.popNow || r.population)} residents`, ` (${r.id})`]); }
  PTITLES.add(ptitle);
  page({ p: PAGES[r.id], cc, appHref: ctaHref, title: ptitle, desc: placeDesc(r, cname, reg, ranked, PROFN().h), body, jsonld, crumbs: [['Home', '/'], [cname, countryPath(cc)], ...(reg ? [[reg.name, regionPath(cc, reg)]] : []), [r.name, PAGES[r.id]]] });
}

// ------------------------------------------------------------------ region pages
function regionPage(cc, code) {
  const R = RRANK[cc][code], reg = R.reg, cname = countries.find((x) => x.cc === cc).name;
  const recs = R.recs, pop = recs.reduce((a, r) => a + r.population, 0);
  const big = recs.slice().sort((a, b) => b.population - a.population);
  const linked = cc === 'CH' ? recs.slice().sort((a, b) => a.name.localeCompare(b.name)) : big.filter((r) => PAGES[r.id]);
  const shown = KEY_PROFILES.filter((p) => engine.profiles[p]);
  const body = `<h1>Best places to live in ${esc(reg.name)}</h1><p class="lede">${units(cc, recs.length)} and ${fmtInt(pop)} residents in ${esc(reg.name)}, ${esc(cname)}, ranked for ${SHOWN.length} household profiles. ${esc(depthText(cc))}</p>
${(() => { if (recs.length < 3) return ''; const R0 = recs.filter((r) => Number.isFinite(r.popNow) && r.popNow > 0); if (R0.length < 3) return '';
  const cpop = SH[cc].recs.filter((r) => !r.superseded && Number.isFinite(r.popNow)).reduce((a0, r) => a0 + r.popNow, 0), tot = R0.reduce((a0, r) => a0 + r.popNow, 0), by = R0.slice().sort((a0, b0) => b0.popNow - a0.popNow);
  const g5 = (r) => Number.isFinite((r.trend || {}).population_5y_pct) ? r.trend.population_5y_pct : (r.factorRaw || {}).common_population_growth_5y;
  const G = R0.map((r) => [r, g5(r)]).filter((x) => Number.isFinite(x[1]) && x[1] < 80), GL = G.filter((x) => x[0].popNow >= 2000).sort((a0, b0) => b0[1] - a0[1]);
  const AL = R0.filter((r) => r.x && Number.isFinite(r.x.alt)).sort((a0, b0) => a0.x.alt - b0.x.alt), lk = {}; for (const r of R0) if (r.x && r.x.lake && Number.isFinite(r.x.lake_km) && r.x.lake_km < 1) lk[r.x.lake] = (lk[r.x.lake] || 0) + 1;
  const lake = Object.entries(lk).sort((a0, b0) => b0[1] - a0[1])[0], lead = {}; for (const p of ['young_family', 'pensioner', 'remote', 'commuter']) { const L = R.p[p] && R.p[p].list; if (L && L.length && R.p[p].n >= 5) lead[p] = L[0].r.name; }
  const YF = RANK[cc].young_family, inReg = recs.filter((r) => YF.byId[r.id]).length, top100 = recs.filter((r) => { const a0 = YF.byId[r.id]; return a0 && a0.rank <= 100; }).length;
  return regionStory({ cc, code, name: reg.name, cname, n: recs.length, pop: tot, share: cpop ? 100 * tot / cpop : null, big: { name: by[0].name, pop: by[0].popNow }, small: { name: by[by.length - 1].name, pop: by[by.length - 1].popNow }, median: by[Math.floor(by.length / 2)].popNow,
    grow: GL[0] && GL[0][1] > 2 ? { name: GL[0][0].name, g: GL[0][1] } : null, shrink: GL.length > 3 && GL[GL.length - 1][1] < -1 ? { name: GL[GL.length - 1][0].name, g: GL[GL.length - 1][1] } : null, upShare: G.length >= 10 ? 100 * G.filter((x) => x[1] > 0).length / G.length : null,
    alt: AL.length >= 3 ? { lo: AL[0].x.alt, hi: AL[AL.length - 1].x.alt, hiName: AL[AL.length - 1].name } : null, lake: lake ? { name: lake[0], n: lake[1] } : null, lead,
    top100: YF.n >= 300 && inReg >= 5 ? top100 : null, fair: YF.n >= 300 && inReg >= 5 ? 100 * inReg / YF.n : null }); })()}
${recs.length >= 8 ? dotMap(cc, 'young_family', `Young family fit across ${reg.name}, one dot per place${recs.length > 1500 ? ' (the 1,500 largest shown)' : ''}; numbers mark the top 10`, recs, R.p.young_family, 1500) : ''}
<div class="cta-band"><h2>Rank ${esc(reg.name)} for your household</h2><a class="btn" href="${appLink({ cc, p: 'young_family', ...(cc === 'CH' ? { a: code } : { r: code }) })}">Open the map</a></div>
<div class="grid-2">${shown.map((p) => `<section class="card"><h2 style="font-size:var(--step-2)"><a href="${profilePath(p)}" style="color:inherit">For ${esc(AUDIENCE[p])}</a></h2>${topList(R.p[p].list.slice(0, 10).map((x) => x), cc, p)}</section>`).join('')}</div>
<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">All profiles in ${esc(reg.name)}</h2><table class="table"><thead><tr><th>Profile</th><th>Top place</th><th class="num">Score</th><th class="num">Places that pass</th></tr></thead><tbody>${SHOWN.filter((p) => R.p[p].list.length).map((p) => { const x = R.p[p].list[0]; return `<tr><td><a href="${profilePath(p)}">${esc(engine.profiles[p].name)}</a></td><td>${x ? placeLink(x.r, p) : '–'}</td><td class="num">${x ? scoreCell(x.overall) : ''}</td><td class="num"><span class="pbar" style="--s:${Math.round(100 * R.p[p].n / Math.max(1, (R.recs || []).length || R.p[p].n))}"></span>${fmtInt(R.p[p].n)}</td></tr>`; }).join('')}</tbody></table></section>
${linked.length ? (() => { const li = (r) => `<li>${placeLink(r)} <span class="small muted">${fmtInt(r.popNow)}</span></li>`, head = linked.slice(0, 40), rest = linked.slice(40);   /* r27: the heading said "30,000+" over a list of every place with a page; and on a phone the full list ran to 15,000 px, so the rest folds away (still on the page for search engines) */
  return `<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">${cc === 'CH' ? 'Every municipality' : 'Places with their own page'} in ${esc(reg.name)}</h2><p class="small muted">${fmtInt(linked.length)} ${cc === 'CH' ? 'municipalities, A to Z' : 'places, largest first'}.</p><ul class="linklist">${head.map(li).join('')}</ul>${rest.length ? `<details class="more-list"><summary>Show all ${fmtInt(linked.length)}</summary><ul class="linklist">${rest.map(li).join('')}</ul></details>` : ''}</section>`; })() : ''}`;
  page({ p: regionPath(cc, reg), cc, appHref: appLink({ cc, p: 'young_family', ...(cc === 'CH' ? { a: code } : { r: code }) }), title: fitTitle([`Best places to live in ${reg.name}`, `, ${cname}`]), desc: `Where to live in ${reg.name}${regionTwin(reg.name) ? ', ' + cname : ''}: ${units(cc, recs.length)} ranked for families, retirees, commuters, remote workers and more, from public data.`, body, crumbs: [['Home', '/'], [cname, countryPath(cc)], [reg.name, regionPath(cc, reg)]],
    jsonld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `Best places in ${reg.name} for young families`, itemListElement: R.p.young_family ? R.p.young_family.list.slice(0, 10).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.r.name, url: PAGES[x.r.id] ? SITE + PAGES[x.r.id] : undefined })) : [] }] });
}

// ------------------------------------------------------------------ country pages
function countryPage(c) {
  const cc = c.cc, regs = Object.values(RRANK[cc]).sort((a, b) => a.reg.name.localeCompare(b.reg.name));
  const big = SH[cc].recs.slice().sort((a, b) => b.population - a.population).slice(0, 30);
  const shown = KEY_PROFILES.filter((p) => engine.profiles[p]);
  const body = `<h1>${flagImg(cc, 30)} Best places to live in ${esc(c.name)}</h1><p class="lede">${units(cc, c.n)} and ${fmtInt(c.pop)} residents, ranked for ${SHOWN.length} household profiles. ${esc(depthText(cc))}</p>
<p class="atlas-cta"><a class="btn btn-sm btn-primary" href="/${cslug(cc)}/atlas/">See ${esc(c.name)} as a strategy map</a> <small class="muted">Terrain, people and every score, tile by tile</small></p>
${(() => { RM(); const d = RM().depth()[cc]; if (!d) return ''; const t = DEPTHC.reduce((a, [k]) => a + (d[k] || 0), 0); return `<p class="dd-line"><b>How deep the data goes:</b> a typical place here has ${t} measures, ${d.local} of them its own${d.district ? ', ' + d.district + ' for its district' : ''}${d.region ? ', ' + d.region + ' for its region' : ''}${d.national ? ', ' + d.national + ' national' : ''}${d.est ? ', ' + d.est + ' modelled' : ''}. ${depthBar(d)} <a href="/data-depth/">All countries</a></p>`; })()}
<div class="facts"><div class="fact"><span>Municipalities</span><b>${fmtInt(c.n)}</b></div><div class="fact"><span>Residents</span><b>${fmtInt(c.pop)}</b></div><div class="fact"><span>Regions</span><b>${regs.length || 1}</b></div><div class="fact"><span>Data depth</span><b style="font-size:1.1rem">${esc(c.depth === 'detailed' ? 'Detailed' : ({ good: 'Measured', regional: 'Partial', basic: 'Basic' })[c.depth2] || 'Basic')}</b></div></div>
${(() => { const R = SH[cc].recs.filter((r) => Number.isFinite(r.popNow) && r.popNow > 0), tot = R.reduce((a, r) => a + r.popNow, 0); if (R.length < 20 || !tot) return ''; const by = R.slice().sort((a, b) => b.popNow - a.popNow), med = by[Math.floor(by.length / 2)].popNow;
  const gr = R.filter((r) => r.popNow >= 5000).map((r) => [r, Number.isFinite((r.trend || {}).population_5y_pct) ? r.trend.population_5y_pct : (r.factorRaw || {}).common_population_growth_5y]).filter((x) => Number.isFinite(x[1]) && x[1] < 80).sort((a, b) => b[1] - a[1])[0];
  const hi = R.filter((r) => r.x && Number.isFinite(r.x.alt)).sort((a, b) => b.x.alt - a.x.alt)[0];
  return countryStory({ cc, name: c.name, n: R.length, big: { name: by[0].name, pop: by[0].popNow }, share: 100 * by[0].popNow / tot, median: med, grow: gr && gr[1] > 2 ? { name: gr[0].name, g: gr[1] } : null, high: hi ? { name: hi.name, alt: hi.x.alt } : null }); })()}
${dotMap(cc, 'young_family', `Young family fit across ${c.name}, one dot per place${SH[cc].recs.length > 2600 ? ' (the 2,600 largest shown)' : ''}; numbers mark the top 10`)}
${(() => { const M = ['poverty', 'income', 'unemployment'].map((id) => RM().map(MAPS.find((m) => m.id === id), cc)).filter(Boolean); return M.length ? `<section class="card" style="margin-top:22px"><h2 style="font-size:var(--step-2)">${esc(c.name)} in maps</h2><div class="rmap-grid">${M.join('')}</div><p class="small"><a href="/maps/">More region maps of Europe</a></p></section>` : ''; })()}
<div class="cta-band"><h2>Rank ${esc(c.name)} for your household</h2><a class="btn" href="${appLink({ cc, p: 'young_family' })}">Open the map</a></div>
<div class="grid-2">${shown.map((p) => `<section class="card"><h2 style="font-size:var(--step-2)"><a href="${profilePath(p)}" style="color:inherit">For ${esc(AUDIENCE[p])}</a></h2>${topList(RANK[cc][p].list.slice(0, 10), cc, p)}</section>`).join('')}</div>
${regs.length ? `<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">Regions</h2><ul class="linklist">${regs.map((o) => `<li><a href="${regionPath(cc, o.reg)}">${esc(o.reg.name)}</a> <span class="small muted">${pl(o.recs.length, 'place')}</span></li>`).join('')}</ul></section>` : ''}
${metrosOf(cc).length ? `<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">Greater areas</h2><ul class="linklist">${metrosOf(cc).map((m) => `<li><a href="${metroPath(cc, m.name)}">${esc(metroTitle(cc, m))}</a> <span class="small muted">${pl(m.recs.length, 'place')}</span></li>`).join('')}</ul></section>` : ''}
<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">Largest places</h2><ul class="linklist">${big.map((r) => `<li>${placeLink(r)} <span class="small muted">${fmtInt(r.popNow)}</span></li>`).join('')}</ul></section>`;
  const yfC = RANK[cc].young_family ? RANK[cc].young_family.list.slice(0, 10) : [];
  page({ p: countryPath(cc), cc, jsonld: [{ '@context': 'https://schema.org', '@type': 'Dataset', name: `Nestlyzer Fit Score: places in ${c.name}`, description: `Scores of ${fmtInt(c.n)} places in ${c.name} for ${PROFN().all} household and business profiles, built from public statistics; each input keeps its source, period and geographic level.`, url: SITE + countryPath(cc), creator: { '@type': 'Person', name: 'Torsten Sauter', '@id': 'https://nestlyzer.com/about/#torsten-sauter' }, license: SITE + '/press/', isAccessibleForFree: true, spatialCoverage: { '@type': 'Place', name: c.name }, version: VERSION, distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + '/data/c/' + cc + '.json.gz' }] }, { '@context': 'https://schema.org', '@type': 'ItemList', name: `Best places in ${c.name} for young families`, itemListElement: yfC.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.r.name, url: PAGES[x.r.id] ? SITE + PAGES[x.r.id] : undefined })) }], title: fitTitle([`Best places to live in ${c.name}`, `: ${units(cc, c.n)} ranked`]), desc: `Where to live in ${c.name}? Compare ${units(cc, c.n)} for families, retirees, commuters, remote workers, students and more. Transparent scores from public data.`, body, crumbs: [['Home', '/'], [c.name, countryPath(cc)]] });
}


// ------------------------------------------------------------------ about page (founder interview)
function aboutPage() {
  const A = JSON.parse(read('build/content/about.json').replace('{places}', fmtInt(FACTS.places)).replace('{countries}', String(Object.keys(SH).length)).replace('{profiles}', String(PROFN().all)));   // master brief: figures computed, never typed
  const findPlace = (name) => { for (const cc of Object.keys(SH)) { const r = SH[cc].recs.find((x) => x.name === name && !x.superseded && PAGES[x.id]); if (r) return r; } return null; };
  const fig = (k, lead) => {
    const f = A.photos[k], r = f.find ? findPlace(f.find) : null, link = f.link || (r ? PAGES[r.id] : '');
    return `<figure class="about-fig${lead ? ' lead' : ''} ${k === 'meilen' ? 'tall' : ''}"><img src="/assets/about/${f.src}-700.jpg" srcset="/assets/about/${f.src}-700.jpg 700w, /assets/about/${f.src}.jpg 1400w" sizes="(max-width: 760px) 100vw, (min-width: 1000px) 840px, 720px" alt="${esc(f.alt)}" loading="${lead ? 'eager' : 'lazy'}" decoding="async"><figcaption>${esc(f.caption)}${link ? ` <a href="${link}">${esc(f.linkText || (r ? r.name + ' on Nestlyzer' : 'On Nestlyzer'))}</a>` : ''}</figcaption></figure>`;
  };
  const linkify = (t) => esc(t).replace('the validation page shows', 'the <a href="/validation/">validation page</a> shows').replace('CurveScout concerns', '<a href="https://curvescout.com" rel="noopener">CurveScout</a> concerns').replace('DipMapper concerns', '<a href="https://dipmapper.com" rel="noopener">DipMapper</a> concerns').replace('Stoffknacker.com, which', '<a href="https://stoffknacker.com" rel="noopener">Stoffknacker.com</a>, which').replace('TixTerex answers a question', '<a href="https://tixterex.com" rel="noopener">TixTerex</a> answers a question');
  let firstPhoto = true;
  const qa = A.qa.map((x) => {
    if (x.photo) { const h = fig(x.photo, firstPhoto); firstPhoto = false; return h; }
    return `<section class="qa"><h2>${esc(x.q)}</h2>${x.a.map((p) => `<p>${linkify(p)}</p>`).join('')}${x.note ? `<aside class="about-note"><b>How Nestlyzer does it.</b> ${esc(x.note)}</aside>` : ''}</section>`;
  }).join('\n');
  const body = `<article class="about"><p class="kicker">Founder Q&amp;A</p><h1>${esc(A.title)}</h1><p class="lede">${esc(A.standfirst)}</p>
${A.intro.map((p) => `<p>${esc(p)}</p>`).join('')}
${qa}
${A.since ? `<section class="qa about-since"><h2>${esc(A.since.h)}</h2><p class="small muted">${esc(A.since.sub)}</p>${A.since.p.map((p) => `<p>${esc(p)}</p>`).join('')}</section>` : ''}
<div class="cta-band"><h2>Find where you fit</h2><a class="btn" href="${appLink({ cc: 'CH', p: 'young_family' })}">Open the map</a></div>
<p class="small muted">Interview with Torsten Sauter, founder and operator of Nestlyzer, November 2026, Meilen, Switzerland. Photos: Torsten Sauter. Contact: <a href="mailto:info@nestlyzer.com">info@nestlyzer.com</a>.</p></article>`;
  // SEO brief 0.7: a citable, linkable page for journalists, researchers and other sites
  const totalN = countries.reduce((a0, c) => a0 + c.n, 0);
  /* master brief 2026-11-29: the evidence behind "we check the rankings": the plausibility benchmark, profile by profile */
  (() => { let B = null, RF = null; try { B = JSON.parse(read('docs/audit/world_benchmark.json')); RF = JSON.parse(read('build/source/benchmarks/world_reference.json')); } catch (e) { return; }
    const nameOf = (id) => { if (/:\*$/.test(id)) return 'all of ' + (countries.find((c) => c.cc === id.slice(0, 2)) || { name: id.slice(0, 2) }).name; const cc = id.split(':')[0], r = SH[cc] && SH[cc].recs.find((x) => x.id === id); return r ? r.name : id; };
    const ks = Object.keys(RF.profiles).filter((k) => B[k] && engine.profiles[k]);
    const rows = ks.map((k) => { const b = B[k]; return `<tr><td><a href="#v-${esc(k)}">${esc(engine.profiles[k].name)}</a></td><td class="num">${b.references}</td><td class="num">${b.in_top_100} of ${b.references}</td><td class="num">top ${String(b.median_percentile).replace(/\.0$/, '')}%</td><td class="num">${fmtInt(b.metros)}</td></tr>`; }).join('');
    const parts = ks.map((k) => { const b = B[k], P = RF.profiles[k]; return `<section id="v-${esc(k)}"><h2>${esc(engine.profiles[k].name)}</h2><p>${esc(P.why)}</p><p>${b.in_top_100} of the ${b.references} reference places are in the world top 100 of ${fmtInt(b.metros)} metro areas; the median reference place is in the top ${String(b.median_percentile).replace(/\.0$/, '')}%.</p><table class="table"><thead><tr><th>Reference place</th><th>Best Nestlyzer place within ${RF.radius_km} km</th><th class="num">Rank</th></tr></thead><tbody>${b.places.map((x) => `<tr><td>${esc(nameOf(x.ref))}</td><td>${esc(x.as || '')}</td><td class="num">${x.rank == null ? 'not ranked' : '#' + fmtInt(x.rank) + (x.rank > 100 ? ' (missed the top 100)' : '')}</td></tr>`).join('')}</tbody></table><p class="small">Nestlyzer's own top 10 for this profile: ${esc((b.top10 || []).join(', '))}.</p></section>`; }).join('');
    page({ p: '/validation/', title: 'Validation of the Nestlyzer Fit Score | Nestlyzer', desc: `How the Nestlyzer Fit Score compares with independent evidence for ${ks.length} of the ${PROFN().all} profiles: reference places, their ranks and what the model misses.`,
      crumbs: [['Home', '/'], ['Method', '/method/'], ['Validation', '/validation/']],
      body: `<h1>Validation: does the score find what others know?</h1><p class="lede">For ${ks.length} of the ${PROFN().all} profiles we keep lists of places that independent, widely documented evidence associates with them. The lists never enter a score. This page shows how many of them the <a href="/method/#fit-score">Nestlyzer Fit Score</a> puts near the top on its own, and which ones it misses.</p>
<div class="prose"><h2>How the check works</h2><p>The world ranking for each profile is cut into metro areas: one entry per ${RF.radius_km} km area, best place first, as published. A reference place counts at the rank of the best Nestlyzer place within ${RF.radius_km} km of it. A good result puts most reference places in the top 100 and keeps the median in the top few per cent; a miss is listed, not hidden. The reference lists are Nestlyzer's own compilation from the sources named under each profile, not rankings by those sources.</p>
<div class="tw"><table class="table"><thead><tr><th>Profile</th><th class="num">Reference places</th><th class="num">In the top 100</th><th class="num">Median position</th><th class="num">Metro areas ranked</th></tr></thead><tbody>${rows}</tbody></table></div>${parts}
<p class="small">Computed at every release by the release check <code>tests/world_benchmark.py</code> from the published world rankings (${esc(VERSION)}).</p></div>`,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Validation of the Nestlyzer Fit Score', url: SITE + '/validation/', isPartOf: { '@type': 'WebSite', url: SITE + '/' } }] }); })();
  { /* r31 (owner 7 Dec): a full press kit on the press page: facts, ready-made descriptions, logos, screenshots, one download */
    const PF = PROFN(), nSrc = Object.keys(meta.sources || {}).length, yr = TODAY.slice(0, 4);
    const kb = (f) => { try { const s = fs.statSync(path.join(ROOT, 'assets/press', f)).size; return s >= 1048576 ? (s / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(s / 1024)) + ' KB'; } catch (e) { return ''; } };
    const DESC = [
      ['d-line', 'One line', `Nestlyzer ranks ${fmtInt(totalN)} places in ${countries.length} countries for the life or business you plan, using public statistics.`],
      ['d-short', 'Short, about 50 words', `Nestlyzer is a free map and ranking of where to live and where to locate a business. It scores ${fmtInt(totalN)} places in ${countries.length} countries for ${PF.h} household profiles, such as young families, retirees and remote workers, and ${PF.b} business profiles. Every score comes from public statistics, with the source and period shown.`],
      ['d-long', 'Long, about 120 words', `Nestlyzer helps people decide where to live and companies decide where to locate. It scores ${fmtInt(totalN)} places in ${countries.length} countries for ${PF.h} household profiles, from young families and retirees to remote workers and students, and for ${PF.b} business profiles. The scores draw on ${nSrc} public sources, among them national statistics offices, Eurostat and Wikidata, and every figure keeps its source, period and geographic level. Visitors can compare places side by side, set their own priorities, find places within a travel radius and explore an atlas of hexagon maps with layers for nature, people, the economy and getting around. Nestlyzer is free, needs no account and is made in Meilen, Switzerland.`],
      ['d-biz', 'For business media', `Nestlyzer compares business locations with the same open method it uses for households: ${PF.b} business profiles score ${fmtInt(totalN)} places in ${countries.length} countries on costs, the labour pool, freight and port access, market reach and industry clusters, from public statistics with the source and period of every figure. Free to use, no account.`]];
    const copyBtn = (id) => `<button type="button" class="pk-copy" data-copy="${id}">Copy</button>`;
    const LOGOS = [['nestlyzer-logo', 'Navy wordmark', 'For light backgrounds', 'light'], ['nestlyzer-logo-white', 'White wordmark', 'For dark backgrounds and photos', 'dark'], ['nestlyzer-logo-on-navy', 'Wordmark on navy', 'Its own navy field, ready to place', 'navy'], ['nestlyzer-mark', 'Pin', 'Avatars, favicons and small spaces', 'light']];
    const SHOTS = [['home', 'Home page: pick a profile and see the best places'], ['app-map', 'The app: ranked places on the map, Switzerland for young families'], ['atlas-world', 'Atlas: the world as a hexagon map'], ['atlas-switzerland', 'Atlas: Switzerland, every municipality drawn as hexagons'], ['place-page', 'A place page with facts and sources'], ['ranking-page', 'A ranking page'], ['phone-place', 'A place page on a phone', 1], ['phone-atlas', 'The atlas on a phone', 1]];
    const cite1 = `Nestlyzer (${yr}). Best places to live for young families. https://nestlyzer.com/best/young-family/ (accessed ${TODAY}).`, cite2 = `Nestlyzer (${yr}). Nestlyzer Location Index, world top 100 (CSV). https://nestlyzer.com/insights/nestlyzer-location-index/ (accessed ${TODAY}).`, link1 = '<a href="https://nestlyzer.com/">Nestlyzer: best places to live, ranked for you</a>';
    const box = (id, t) => `<div class="pk-text pk-cite"><p id="${id}">${esc(t)}</p>${copyBtn(id)}</div>`;
  /* r42 (owner 16 Dec 2026, press intelligence): the public archive of independent coverage. Only verified articles that the
     owner's record marks published; negative coverage is kept for internal review and never listed. English synopses are
     written by Nestlyzer; headlines link to the original. No publisher images are shown (no licence): each card carries a
     plain monogram tile instead. */
  { const PR = JSON.parse(read('build/source/press/nestlyzer.json')), CN = (cc) => (countries.find((c) => c.cc === cc) || {}).name || cc;
    const A = PR.articles.filter((a) => a.published && a.status === 'verified' && a.sentiment !== 'negative').sort((a, b) => (a.tier - b.tier) || b.date.localeCompare(a.date));
    const TIER = { 1: 'Major international or national media', 2: 'National, regional or specialist media', 3: 'Local media and specialist sites' };
    const fmtD = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const card = (a) => `<article class="pr-card pr-t${a.tier}" data-country="${esc(a.country)}" data-type="${esc(a.type)}" data-date="${esc(a.date)}" data-text="${esc((a.publication + ' ' + a.headline + ' ' + a.headline_en + ' ' + a.synopsis).toLowerCase())}">
<div class="pr-mono" aria-hidden="true">${esc(a.publication.replace(/[^A-Za-z0-9]/g, '').slice(0, 2))}</div><div class="pr-body">
<p class="pr-meta"><b>${esc(a.publication)}</b> <span>${fmtD(a.date)}</span> <span>${esc(CN(a.country))}</span> <span class="pr-type">${esc(a.type)}</span></p>
<h3><a href="${esc(a.url)}" rel="noopener" target="_blank" lang="${esc(a.language)}">${esc(a.headline)}</a></h3>${a.language !== 'en' ? `<p class="pr-en">${esc(a.headline_en)}</p>` : ''}
<p>${esc(a.synopsis)}</p><p class="small muted">${esc(TIER[a.tier])}${a.access === 'paywall' ? ', subscription required' : ''}. A mention or citation is not an endorsement.</p></div></article>`;
    const groups = [1, 2, 3].map((t) => A.filter((a) => a.tier === t)).filter((g) => g.length);
    const ctry = [...new Set(A.map((a) => a.country))], types = [...new Set(A.map((a) => a.type))];
    page({ p: '/press/coverage/', title: 'Nestlyzer in the press: independent coverage | Nestlyzer', desc: `${A.length} independent articles that mention, cite or use Nestlyzer's rankings, with an English summary and a link to each original.`,
      crumbs: [['Home', '/'], ['Press kit', '/press/'], ['In the press', '/press/coverage/']],
      body: `<h1>Nestlyzer in the press</h1><p class="lede">Independent articles that mention Nestlyzer, use its rankings or discuss its method. Each was checked at its original address; the summaries are ours, in English, and every headline links to the original article.</p>
<div class="facts"><div class="fact"><span>Articles</span><b>${A.length}</b></div><div class="fact"><span>Publications</span><b>${new Set(A.map((a) => a.publication)).size}</b></div><div class="fact"><span>Countries</span><b>${ctry.length}</b></div></div>
<form class="pr-tools" role="search" onsubmit="return false"><label>Search<input type="search" id="pr-q" placeholder="Publication, headline or topic"></label><label>Country<select id="pr-c"><option value="">All</option>${ctry.map((c) => `<option value="${c}">${esc(CN(c))}</option>`).join('')}</select></label><label>Kind<select id="pr-t"><option value="">All</option>${types.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label><label>Order<select id="pr-o"><option value="new">Newest first</option><option value="old">Oldest first</option></select></label></form>
${groups.map((g) => `<section class="pr-group"><h2>${esc(TIER[g[0].tier])}</h2><div class="pr-list">${g.map(card).join('')}</div></section>`).join('')}
<p class="small muted" id="pr-none" hidden>No article matches these filters.</p>
<section class="card"><h2>Wrote about Nestlyzer?</h2><p>Tell us at <a href="mailto:info@nestlyzer.com">info@nestlyzer.com</a> and we will add it. Journalists find facts, logos and citation help in the <a href="/press/">press kit</a>.</p></section>
<style>.pr-tools{display:flex;flex-wrap:wrap;gap:10px 14px;margin:14px 0 18px}.pr-tools label{display:flex;flex-direction:column;font-size:12px;color:var(--ink-2);gap:3px}.pr-tools input,.pr-tools select{min-height:38px;font:inherit;font-size:14px;padding:4px 8px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink)}
.pr-list{display:grid;gap:12px}.pr-card{display:grid;grid-template-columns:56px 1fr;gap:14px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}.pr-t1{border-left:5px solid var(--nz-sun,#f4b400)}
.pr-mono{width:56px;height:56px;display:grid;place-items:center;clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);background:var(--nz-navy,#0f2f57);color:#fff;font:700 18px var(--font-display);letter-spacing:.02em}
.pr-body h3{margin:2px 0 4px;font-size:17px;line-height:1.3}.pr-meta{margin:0;font-size:12.5px;color:var(--ink-2);display:flex;flex-wrap:wrap;gap:4px 10px}.pr-type{color:var(--nz-navy,#0f2f57);font-weight:600}.pr-en{margin:0 0 6px;font-style:italic;color:var(--ink-2)}
@media(max-width:560px){.pr-card{grid-template-columns:40px 1fr;gap:10px}.pr-mono{width:40px;height:40px;font-size:14px}}</style>
<script>(function(){var q=document.getElementById('pr-q'),c=document.getElementById('pr-c'),t=document.getElementById('pr-t'),o=document.getElementById('pr-o');function run(){var v=(q.value||'').toLowerCase(),n=0;document.querySelectorAll('.pr-list').forEach(function(L){var cs=[].slice.call(L.children);cs.sort(function(a,b){return o.value==='old'?a.dataset.date.localeCompare(b.dataset.date):b.dataset.date.localeCompare(a.dataset.date);}).forEach(function(e){L.appendChild(e);var ok=(!v||e.dataset.text.indexOf(v)>=0)&&(!c.value||e.dataset.country===c.value)&&(!t.value||e.dataset.type===t.value);e.hidden=!ok;if(ok)n++;});L.parentNode.hidden=!L.querySelector('.pr-card:not([hidden])');});document.getElementById('pr-none').hidden=n>0;}[q,c,t,o].forEach(function(e){e.addEventListener('input',run);e.addEventListener('change',run);});})();</script>` });
  }
  page({ p: '/press/', title: 'Press kit: facts, logos and screenshots | Nestlyzer', desc: `Nestlyzer press kit: facts, ready-made descriptions, logos and screenshots, and how to cite rankings of ${fmtInt(totalN)} places in ${countries.length} countries.`,
    crumbs: [['Home', '/'], ['Press kit', '/press/']],
    body: `<h1>Press kit</h1><p class="lede">Everything you need to write about Nestlyzer: the facts, descriptions you can paste, logos, screenshots and how to cite a ranking. All free to use with the credit “Nestlyzer”.</p>
<p class="pk-actions"><a href="/press/coverage/">Nestlyzer in the press</a><a class="pk-dl" href="/assets/press/nestlyzer-press-kit.zip" download>Download the whole kit <span>ZIP, ${kb('nestlyzer-press-kit.zip')}</span></a><a href="#logos">Logos</a><a href="#screenshots">Screenshots</a><a href="#cite">How to cite</a></p>
<div class="facts"><div class="fact"><span>Places ranked</span><b>${fmtInt(totalN)}</b></div><div class="fact"><span>Countries</span><b>${countries.length}</b></div><div class="fact"><span>Household profiles</span><b>${PF.h}</b></div><div class="fact"><span>Business profiles</span><b>${PF.b}</b></div><div class="fact"><span>Public sources</span><b>${nSrc}</b></div><div class="fact"><span>Price</span><b>Free, no account</b></div><div class="fact"><span>Made in</span><b>Meilen, Switzerland</b></div><div class="fact"><span>Founder</span><b><a href="/about/">Torsten Sauter</a></b></div></div>
<section class="card" id="descriptions"><h2>Ready-made descriptions</h2><p>Paste them as they are or shorten them; the numbers are current as of ${TODAY}.</p>${DESC.map(([id, l, t]) => `<div class="pk-text"><h3>${esc(l)}</h3><p id="${id}">${esc(t)}</p>${copyBtn(id)}</div>`).join('')}</section>
<section class="card" id="logos"><h2>Logos</h2><p>SVG for print and the web, PNG for slides and documents. Please use them as supplied: no recolouring, stretching, outlines or shadows, and keep free space around the logo of at least the width of the pin.</p><div class="pk-logos">${LOGOS.map(([f, n, u, bg]) => `<figure class="pk-logo"><div class="pk-swatch pk-${bg}"><img src="/assets/press/${f}.svg" alt="${esc(n)}" loading="lazy"${f.endsWith('mark') ? ' class="pk-pin"' : ''}></div><figcaption><b>${esc(n)}</b><span>${esc(u)}</span><span class="pk-files"><a href="/assets/press/${f}.svg" download>SVG</a><a href="/assets/press/${f}.png" download>PNG ${kb(f + '.png')}</a></span></figcaption></figure>`).join('')}</div></section>
<section class="card" id="screenshots"><h2>Screenshots</h2><p>Free to publish with the credit “Nestlyzer”. Each opens at full size.</p><div class="pk-shots">${SHOTS.map(([f, c, ph]) => `<figure class="pk-shot${ph ? ' pk-phone' : ''}"><a href="/assets/press/nestlyzer-${f}.jpg"><img src="/assets/press/nestlyzer-${f}.jpg" alt="${esc(c)}" loading="lazy" width="${ph ? 780 : 1440}" height="${ph ? 1328 : 900}"></a><figcaption>${esc(c)} <a href="/assets/press/nestlyzer-${f}.jpg" download>JPEG ${kb('nestlyzer-' + f + '.jpg')}</a></figcaption></figure>`).join('')}</div></section>
<section class="card" id="cite"><h2>How to cite</h2><p>Please name Nestlyzer and link the page you quote, for example:</p>${box('c-rank', cite1)}<p>Rankings change when new official data arrives; please give the date you looked. A dataset:</p>${box('c-data', cite2)}<p>A plain link to the site works best as:</p>${box('c-link', link1)}</section>
<section class="card" id="reuse"><h2>What you may reuse</h2><p>To show a live ranking, a place card or a place search in an article or on your site, use the <a href="/embed/">free widgets</a>; they update by themselves. You may quote rankings, scores and the facts on any page with a link to the page. Screenshots of the site are fine with the same credit. Copying whole rankings or the data in bulk, republishing them in another product and using them for AI training need our written permission (<a href="/legal/#terms">terms of use</a>). The underlying statistics keep the licences of their publishers (mostly CC BY 4.0 or public domain); photos and texts from Wikimedia keep their own licences and authors.</p>
<h3>Datasets</h3><p>Scored datasets come as CSV files with their own pages, each with a schema.org Dataset description, the period and the sources: the <a href="/insights/nestlyzer-location-index/">Nestlyzer Location Index</a> (world top 100 for every profile) and the data behind each chart on the <a href="/insights/">insights</a> pages. Licence: free to use with credit and a link under our <a href="/legal/#terms">terms of use</a>; republishing a whole dataset in another product needs our permission.</p>
<h3>Linking</h3><p>Link to a country, region or place page, for example <a href="/switzerland/">Switzerland</a> or <a href="/best/">all household rankings</a>. Place and ranking pages carry a ready-made link under “Link to this page from your website”.</p></section>
<section class="card" id="scores"><h2>How the scores work</h2><p>The score is the <a href="/method/#fit-score">Nestlyzer Fit Score</a>. Each profile is a fixed standard profile in Nestlyzer's own scoring model, built over categories such as costs, safety, schools, health and transport; the main focus of every profile is shown here; the full configuration runs openly in the app and remains Nestlyzer's protected work. Places are scored 0 to 100 against the other places of the same country; national conditions such as taxes, rates and public finances set a country's place in the world and continent rankings. Details on the <a href="/method/">Method</a> page.</p></section>
<section class="card" id="contact"><h2>Contact</h2><p>Press, corrections and partnerships: see the <a href="/legal/">imprint</a>.</p></section>`,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Nestlyzer press kit', url: SITE + '/press/', about: { '@type': 'Dataset', name: 'Nestlyzer place rankings', url: SITE + '/best/', creator: { '@type': 'Person', name: 'Torsten Sauter' }, isAccessibleForFree: true } }, { '@context': 'https://schema.org', '@type': 'Organization', '@id': SITE + '/#org', name: 'Nestlyzer', url: SITE + '/', logo: SITE + '/assets/press/nestlyzer-logo.png', founder: { '@type': 'Person', name: 'Torsten Sauter', '@id': 'https://nestlyzer.com/about/#torsten-sauter' }, address: { '@type': 'PostalAddress', addressLocality: 'Meilen', addressCountry: 'CH' } }] }); }
  { /* r30 (owner master mandate I): one factual reference page, every figure from FACTS (the same object as data/facts.json) */
    const F = FACTS, CAPH = JSON.parse(read('build/content/capabilities.json')).history.map((h) => h.date).filter((d) => d <= TODAY).sort(), last = CAPH[CAPH.length - 1] || TODAY;
    const ch = F.countries_detail.CH || {};
    const row = (k, v) => `<div class="fact"><span>${esc(k)}</span><b>${v}</b></div>`;
    page({ p: '/facts/', title: 'Key facts and method | Nestlyzer', desc: `What Nestlyzer is, whom it serves, its coverage of ${fmtInt(F.places)} places in ${F.countries} countries, its sources, method version and how to cite it.`,
      crumbs: [['Home', '/'], ['Key facts', '/facts/']],
      body: `<h1>Key facts and method</h1><p class="lede">The reference page for Nestlyzer: what it does, whom it serves, what it covers, where the data comes from and how to cite it. Every number on this page is computed at each release from the published data (<a href="/data/facts.json">data/facts.json</a>), the same figures every other page uses.</p>
<div class="facts">${row('Places ranked', fmtInt(F.places))}${row('Countries', String(F.countries))}${row('Household profiles', String(F.household_profiles))}${row('Business-site profiles', String(F.business_profiles))}${row('Measures', fmtInt(F.measures))}${row('Public sources', String(F.sources))}${row('Method', 'Nestlyzer Fit Score, method v2')}${row('Release', esc(VERSION))}${row('Last meaningful update', esc(last))}</div>
<section class="card"><h2>What Nestlyzer does</h2><p>Nestlyzer ranks places for two separate questions. <a href="/best/">Where to live</a>: ${F.household_profiles} household profiles, such as young families, retirees, commuters and remote workers. <a href="/business/">Where to locate a business</a>: ${F.business_profiles} kinds of company site, such as logistics hubs, data centres and offices. Every profile is a fixed set of weights over public measures; visitors can also set their own priorities in the app. Nestlyzer is free, needs no account and gives general information, not personal advice.</p></section>
<section class="card"><h2>What the counts mean</h2><ul>
<li><b>${fmtInt(F.places)} places</b> are the current places that are ranked: municipalities and, where a country publishes them, city districts or settlements. This is the figure on every page.</li>
<li><b>${fmtInt(F.former_municipalities)} former municipalities</b> that have since merged into another are kept in the data only so that old links keep working. They are not ranked and not counted. In Switzerland, for example, ${fmtInt(ch.official_units || 0)} current municipalities are ranked and ${fmtInt(ch.former_municipalities || 0)} former ones are kept for old links.</li>
<li>The <a href="/atlas/">world atlas</a> draws every ranked place that has a map position; its count can be slightly lower than the ranked total, and the atlas says so.</li>
<li>The <a href="/insights/nestlyzer-location-index/">Nestlyzer Location Index</a> lists the world top 100 places per profile, drawn from the same ${fmtInt(F.places)} places.</li></ul></section>
${(() => { /* r34 observed reality for every profile: do the worldwide top 100 sit where people and firms actually go? */
  const { OBS, G0 } = RM().obs(); if (!G0) return '';
  const IND = [['n_net_migration_region', 'People moving in (net, per 1,000)', 'input'], ['n_life_expectancy_region', 'Life expectancy (years)', 'input'], ['n_tourism_nights_region', 'Tourist nights per 1,000 residents', 'input'], ['n_tertiary_region', 'Adults with a degree (%)', 'input'], ['n_doctors_region', 'Doctors per 100,000', 'input'], ['dc', 'Data centres within 50 km', 'independent'], ['ixp', 'Internet exchange within 60 km (share)', 'independent']];
  const EXP = { young_family: ['n_net_migration_region'], dinks: ['n_net_migration_region', 'n_tertiary_region'], young_professional: ['n_net_migration_region', 'n_tertiary_region', 'ixp'], urban: ['n_tertiary_region', 'ixp'], expat_professional: ['n_tertiary_region', 'ixp'], digital_native: ['ixp', 'n_tertiary_region'], remote: ['n_net_migration_region'], student: ['n_tertiary_region'], pensioner: ['n_life_expectancy_region', 'n_doctors_region'], early_retiree: ['n_life_expectancy_region'], sun_retiree: ['n_tourism_nights_region', 'n_life_expectancy_region'], coastal: ['n_tourism_nights_region'], nature: ['n_tourism_nights_region'], healthcare_first: ['n_doctors_region', 'n_life_expectancy_region'], biz_datacenter: ['dc', 'ixp'], biz_tech: ['ixp', 'dc', 'n_tertiary_region'], biz_services: ['ixp', 'n_tertiary_region'], biz_media: ['ixp', 'n_tertiary_region'], biz_finance: ['ixp', 'n_tertiary_region'], biz_hq: ['ixp', 'n_tertiary_region'], biz_lab: ['n_tertiary_region'], biz_pharma_production: ['n_tertiary_region'], biz_semis: ['n_tertiary_region', 'dc'] };
  const all = Object.values(OBS).filter((o) => !o.top), med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; }, mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const stat = (L, k) => { const v = L.map((o) => o[k]).filter((x) => x != null && isFinite(x)); return v.length >= 15 ? (k === 'ixp' ? mean(v) : k === 'dc' ? mean(v) : med(v)) : null; };
  const f1 = (k, v) => v == null ? '–' : k === 'ixp' ? Math.round(v * 100) + '%' : k === 'dc' ? (Math.round(v * 100) / 100).toString() : (Math.round(v * 10) / 10).toString();
  let agree = 0, tested = 0;
  const KK = Object.keys(EXP).filter((k) => G0.scopes.world.profiles[k] && engine.profiles[k]);
  const rows = Object.entries(EXP).filter(([k]) => G0.scopes.world.profiles[k] && engine.profiles[k]).map(([k, ks]) => { const T = G0.scopes.world.profiles[k].top.slice(0, 100).map((t) => OBS[t[0]]).filter(Boolean);
    const cells = ks.map((ik) => { const a = stat(T, ik), b = stat(all, ik); if (a == null || b == null) return `<td>${esc(IND.find((x) => x[0] === ik)[1])}: too few figures</td>`; tested++; const ok = a > b; if (ok) agree++;
      return `<td>${esc(IND.find((x) => x[0] === ik)[1])}: <b>${f1(ik, a)}</b> in the top 100 against ${f1(ik, b)} elsewhere ${ok ? '<span class="ok">✓ as expected</span>' : '<span class="no">✗ not as expected</span>'}</td>`; });
    return `<tr><th scope="row">${esc(engine.profiles[k].name)}${/^biz_/.test(k) ? ' <span class="chip">business</span>' : ''}</th>${cells.join('')}${'<td></td>'.repeat(3 - cells.length)}</tr>`; });
  return `<section class="card" id="observed"><h2>Observed reality, profile by profile</h2><p>Do the places at the top of each worldwide ranking sit where people and firms actually go? For the profiles in the table (${KK.filter((k) => !k.startsWith('biz_')).length} for households, ${KK.filter((k) => k.startsWith('biz_')).length} for business sites) we compare the top 100 with a fixed sample of all other towns of 10,000 residents or more, on observed facts: where people move, how long they live, where tourists stay, where graduates and doctors are, and where data centres and internet exchanges stand. ${agree} of ${tested} comparisons point the way the profile expects.</p>
<p class="small">Data centres (Wikidata) and internet exchanges (Wikipedia's list of exchange points) are not inputs of any score, so they are independent checks. The regional figures (migration, life expectancy, tourism, degrees, doctors; Eurostat, Europe only) feed some scores, so for those profiles agreement is partly built in; we show them because a mismatch would still be a warning. This is context, not proof: a top place can be right and still lose people, and it says nothing about a single household.</p>
<div class="cmp-tw"><table class="cmp-t obs-t"><thead><tr><th scope="col">Profile</th><th scope="col">Check 1</th><th scope="col">Check 2</th><th scope="col">Check 3</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<style>.obs-t td,.obs-t th{text-align:left;vertical-align:top;white-space:normal;min-width:160px}.obs-t .ok{color:#1e7f5c;font-weight:600}.obs-t .no{color:#b0222f;font-weight:600}</style></section>`; })()}
<section class="card"><h2>Sources and method</h2><p>The scores use ${F.sources} public sources: national statistics offices, Eurostat, the World Bank and others, each listed with its licence on the <a href="/sources/">sources</a> and <a href="/method/">method</a> pages. Places are scored 0 to 100 against the other places of the same country; national conditions set a country's place in the world and continent rankings. How well the scores find places that independent sources document is shown on the <a href="/validation/">validation</a> page; Nestlyzer claims no empirical validation beyond what that page shows.</p></section>
<section class="card"><h2>Cite and reuse</h2><p>Please name Nestlyzer and link the page you quote; ready-made citations, logos and screenshots are in the <a href="/press/">press kit</a>. Changes are listed by date on the <a href="/capabilities/">capabilities</a> page.</p></section>`,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Key facts and method', url: SITE + '/facts/', dateModified: last, isPartOf: { '@type': 'WebSite', url: SITE + '/' }, about: { '@type': 'Dataset', name: 'Nestlyzer place rankings', url: SITE + '/facts/', description: `Rankings of ${fmtInt(F.places)} places in ${F.countries} countries for ${F.household_profiles} household and ${F.business_profiles} business-site profiles.`, creator: { '@id': SITE + '/#org' }, isAccessibleForFree: true, version: VERSION, distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + '/data/facts.json' }] } }] }); }
  page({ p: '/about/', title: 'About Nestlyzer: an interview with founder Torsten Sauter | Nestlyzer', desc: 'Why Nestlyzer exists: a conversation with founder Torsten Sauter about choosing where to live, rankings that change with your priorities, and looking beyond familiar places.', body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Nestlyzer', url: SITE + '/about/', mainEntity: { '@type': 'Person', name: 'Torsten Sauter', jobTitle: 'Founder', worksFor: { '@type': 'Organization', name: 'Nestlyzer', url: SITE }, address: { '@type': 'PostalAddress', addressLocality: 'Meilen', addressCountry: 'CH' } } }],
    crumbs: [['Home', '/'], ['About', '/about/']] });
  // ---------------------------------------------------------------- r26: capability catalogue, studio links, discovery files
  // owner briefs 4 and 5 Dec 2026. One editable source (build/content/capabilities.json) feeds the page, its JSON copy, llms.txt and the feeds.
  (() => {
    const BM = JSON.parse(read('build/source/boundaries_manifest.json')).countries;
    const NUM = { countries: String(countries.length), places: fmtInt(totalN), profiles: String(PROFN().all), household: String(PROFN().h), business: String(PROFN().b),
      factors: String(meta.factors.length), boundary_countries: String(Object.keys(BM).length + 1), boundary_places: fmtInt(Object.values(BM).reduce((a, c) => a + (c.with_boundary || 0), 0) + ((countries.find((c) => c.cc === 'CH') || {}).n || 0)) };   // + Switzerland (swisstopo, every commune)
    const fill = (t) => String(t).replace(/\{(\w+)\}/g, (m, k) => NUM[k] != null ? NUM[k] : m);
    const CAP = JSON.parse(read('build/content/capabilities.json'));
    const cats = CAP.categories.map((c) => ({ name: c.name, capabilities: c.capabilities.map((x) => ({ ...x, description: fill(x.description), coverage: fill(x.coverage || '') })) }));
    const hist = CAP.history.map((h) => ({ date: h.date, text: fill(h.text) }));
    const scope = fill(CAP.scope), slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const STUDIO = studioHTML();
    // r27 (owner 5 Dec): a full, generated overview of everything the site covers, for people, search engines and AI assistants
    const POP = countries.reduce((a, c) => a + (c.pop || 0), 0), CATS = {};
    meta.factors.forEach((f) => { (CATS[f.category] = CATS[f.category] || []).push(f.name); });
    const catOrder = Object.keys(CATS).sort((a, b) => CATS[b].length - CATS[a].length);
    const ATLAS_LAYERS = ['World Heritage sites', 'airports', 'seaports', 'inland terminals', 'nuclear and coal power stations', 'chemical parks', 'special economic and free zones', 'learning cities', 'internet exchange points', 'data centres'];
    const HH = SHOWN.map((k) => ({ key: k, name: engine.profiles[k].name, who: AUDIENCE[k] || engine.profiles[k].name, url: SITE + profilePath(k) }));
    const BZ = BIZ.map((k) => ({ key: k, name: engine.profiles[k].name, url: SITE + bizPath(k) }));
    const COV = { places: totalN, countries: countries.length, residents: POP, household_profiles: HH.length, business_profiles: BZ.length, measures: meta.factors.length, measure_groups: catOrder.length, source_families: (Array.isArray(meta.sources) ? meta.sources.length : Object.keys(meta.sources || {}).length), boundary_countries: +NUM.boundary_countries, atlas_point_layers: ATLAS_LAYERS.length };
    const bizQ = (n) => /production|industry|trade|services office/i.test(n) ? String(n).toLowerCase() : aan(n);
    const stat = (n, l) => `<div class="fact"><b>${n}</b><span>${esc(l)}</span></div>`;
    const OVERVIEW = `<section class="band" id="everything"><h2>Everything Nestlyzer covers</h2><p>Generated from the live data at every release, so this list is always complete and current.</p><div class="facts cap-stats">${stat(fmtInt(totalN), 'places ranked')}${stat(countries.length, 'countries')}${stat(POP >= 1e9 ? (POP / 1e9).toFixed(1) + ' billion' : fmtInt(Math.round(POP / 1e6)) + ' million', 'residents covered')}${stat(PROFN().h, 'household profiles')}${stat(PROFN().b, 'business site profiles')}${stat(meta.factors.length, 'measures')}${stat(COV.source_families, 'source families')}${stat(NUM.boundary_countries, 'countries with real boundaries')}</div></section>`
      + `<section class="band" id="questions"><h2>Questions Nestlyzer answers</h2><p>Each links to a ranking page; every other profile is in the app.</p><ul class="cap-q">${HH.map((h) => `<li><a href="${esc(h.url.replace(SITE, ''))}">Where should ${esc(h.who)} live?</a></li>`).join('')}${BZ.map((b) => `<li><a href="${esc(b.url.replace(SITE, ''))}">Where is the best location for ${esc(bizQ(b.name))}?</a></li>`).join('')}<li><a href="/world/">Which places in the world fit my priorities best?</a></li><li><a href="/atlas/explorer/">What is the terrain, climate, density and housing like across a country?</a></li><li><a href="/immigration/">Which visa or residence route leads to a country?</a></li><li><a href="/incentives/">Where are free zones and tax incentives?</a></li></ul></section>`
      + `<section class="band" id="measures"><h2>All ${meta.factors.length} measures, by theme</h2><p>Every measure keeps its source, period and geographic level on the place pages and the <a href="/method/">method page</a>.</p><div class="cap-m">${catOrder.map((k) => `<details><summary><b>${esc(catName(k))}</b> <span class="small">${CATS[k].length}</span></summary><p class="small">${CATS[k].map(esc).join(' · ')}</p></details>`).join('')}</div></section>`
      + `<section class="band" id="countries-covered"><h2>Countries covered</h2><ul class="cap-cc">${countries.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => `<li><a href="${countryPath(c.cc)}">${esc(c.name)}</a> <span class="small">${fmtInt(c.n)} places</span></li>`).join('')}</ul></section>`
      + `<section class="band" id="atlas-layers"><h2>On the Atlas</h2><p>${meta.factors.length} measures as colour layers, an illustrated terrain style, profile results, filters and comparison of up to four places, plus these point layers: ${ATLAS_LAYERS.map(esc).join(', ')}.</p></section>`;
    const OVERVIEW_DATA = { coverage: COV, household_profiles: HH, business_profiles: BZ, measures_by_theme: Object.fromEntries(catOrder.map((k) => [catName(k), CATS[k]])), countries: countries.map((c) => ({ code: c.cc, name: c.name, places: c.n, url: SITE + countryPath(c.cc) })), atlas_point_layers: ATLAS_LAYERS };
    write('data/capabilities.json', JSON.stringify({ site: SITE, version: VERSION, scope, categories: cats, ...OVERVIEW_DATA, history: hist, licence: 'Text CC BY 4.0, Torsten Sauter / Nestlyzer' }, null, 1));
    const badge = (s) => s === 'available' ? '' : ` <span class="badge">${esc(s)}</span>`;
    page({ p: '/capabilities/', title: 'What Nestlyzer can do: capabilities and coverage | Nestlyzer', desc: scope.slice(0, 155),
      crumbs: [['Home', '/'], ['Capabilities', '/capabilities/']],
      body: `<h1>What Nestlyzer can do</h1><p class="lede">${esc(scope)}</p><nav class="cap-toc" aria-label="Capability groups">${cats.map((c) => `<a href="#${slug(c.name)}">${esc(c.name)}</a>`).join('')}<a href="#everything">Everything covered</a><a href="#questions">Questions</a><a href="#measures">Measures</a><a href="#countries-covered">Countries</a><a href="#history">How it grew</a></nav>`
        + cats.map((c) => `<section class="band" id="${slug(c.name)}"><h2>${esc(c.name)}</h2><div class="cap-grid">${c.capabilities.map((x) => `<article class="card cap"><h3><a href="${esc(x.link)}">${esc(x.name)}</a>${badge(x.status)}</h3><p>${esc(x.description)}</p><p class="small">Coverage: ${esc(x.coverage || 'not specified')} · since ${esc(x.since || '')}</p></article>`).join('')}</div></section>`).join('')
        + OVERVIEW
        + `<section class="band" id="history"><h2>How it grew</h2><ol class="cap-hist">${hist.map((h) => `<li><time datetime="${esc(h.date)}">${esc(h.date)}</time> ${esc(h.text)}</li>`).join('')}</ol><p class="small">Machine-readable copy: <a href="/data/capabilities.json">/data/capabilities.json</a>. Feed of changes: <a href="/feed.xml">RSS</a>.</p></section>${STUDIO}`,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'What Nestlyzer can do', url: SITE + '/capabilities/', about: { '@type': 'WebApplication', name: 'Nestlyzer', url: SITE + '/', applicationCategory: 'ReferenceApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, featureList: cats.flatMap((c) => c.capabilities.filter((x) => x.status === 'available').map((x) => x.name)).concat(HH.map((h) => 'Ranking for ' + h.who), BZ.map((b) => 'Site ranking: ' + b.name)) } }, { '@context': 'https://schema.org', '@type': 'Dataset', name: 'Nestlyzer place rankings', url: SITE + '/capabilities/', description: scope, creator: { '@id': SITE + '/about/#torsten-sauter' }, spatialCoverage: countries.map((c) => c.name), variableMeasured: meta.factors.slice(0, 200).map((f) => f.name), distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + '/data/capabilities.json' }] }] });
    // about: the founder's other interviews, and one Person entity shared by all five sites
    const ab = path.join(ROOT, 'about/index.html');
    if (fs.existsSync(ab)) { let h = fs.readFileSync(ab, 'utf8');
      const more = `<section class="card" aria-labelledby="fq-h"><h2 id="fq-h">More founder interviews and projects</h2><ul class="studio-l">${[['TixTerex', 'https://tixterex.com/about/'], ['CurveScout', 'https://curvescout.com/about/'], ['DipMapper', 'https://dipmapper.com/about/'], ['Stoffknacker', 'https://stoffknacker.com/about/']].map(([n, u]) => `<li><a href="${u}">${n}</a><span>Founder Q&amp;A</span></li>`).join('')}</ul></section>${STUDIO}`;
      const person = { '@context': 'https://schema.org', '@type': 'Person', '@id': 'https://nestlyzer.com/about/#torsten-sauter', name: 'Torsten Sauter', address: { '@type': 'PostalAddress', addressLocality: 'Meilen', addressCountry: 'CH' }, sameAs: ['https://tixterex.com/about/', 'https://nestlyzer.com/about/', 'https://curvescout.com/about/', 'https://dipmapper.com/about/', 'https://stoffknacker.com/about/'] };
      h = h.replace('</main>', more + '</main>').replace('</head>', `<script type="application/ld+json">${JSON.stringify(person)}</script></head>`);
      fs.writeFileSync(ab, h); }
    const pr = path.join(ROOT, 'press/index.html'); if (fs.existsSync(pr)) fs.writeFileSync(pr, fs.readFileSync(pr, 'utf8').replace('</main>', STUDIO + '<p class="small">What the site can do, with coverage and history: <a href="/capabilities/">capabilities</a>.</p></main>'));
    // discovery files for search engines, AI assistants and browsers
    const top = cats.flatMap((c) => c.capabilities.filter((x) => x.status === 'available').map((x) => `- [${x.name}](${SITE}${x.link.startsWith('/') ? x.link : '/' + x.link}): ${x.description}`));
    const llms = `# Nestlyzer\n\n> ${scope}\n\nNestlyzer is built from public sources: official statistics, maps and registers. The scores, rankings and texts are Nestlyzer's own work (Nestlyzer Fit Score); each figure keeps its source, period and geographic level.\n\n## Main pages\n\n- [Explore the map](${SITE}/): rank places for a profile or your own priorities\n- [Worldwide search](${SITE}/world/)\n- [Atlas](${SITE}/atlas/explorer/)\n- [Rankings](${SITE}/rankings/)\n- [Method: Nestlyzer Fit Score](${SITE}/method/)\n- [Validation](${SITE}/validation/)\n- [Capabilities](${SITE}/capabilities/) ([JSON](${SITE}/data/capabilities.json))\n- [Press, citation and reuse](${SITE}/press/)\n- [Evidence Lab: do the scores match the real world?](${SITE}/evidence-lab/#outcomes) ([JSON](${SITE}/data/outcome-checks.json))\n- [Regions across borders: cantons, Länder and regions on one scale](${SITE}/across-borders/) ([JSON](${SITE}/data/borders.json))\n- [Compare countries, 1990 to 2025](${SITE}/compare/) ([JSON](${SITE}/data/compare.json))\n- [Europe in maps](${SITE}/maps/)\n- [How deep the data goes, and how rankings stay fair across countries](${SITE}/data-depth/)\n\n## Licence\n\nTexts and scores: Torsten Sauter / Nestlyzer; reuse and citation terms on the press page. Third-party statistics, maps and photos keep their own licences, named where they are used. Text and data mining for model training is reserved (see robots.txt); citing and linking pages in answers is welcome.\n`;
    write('llms.txt', llms);
    write('llms-full.txt', llms + `\n## Everything the site can do\n\n${top.join('\n')}\n\n## Questions it answers\n\n${HH.map((h) => `- Where should ${h.who} live? ${h.url}`).join('\n')}\n${BZ.map((b) => `- Where is the best location for ${bizQ(b.name)}? ${b.url}`).join('\n')}\n\n## Measures by theme (${meta.factors.length})\n\n${catOrder.map((k) => `- ${catName(k)}: ${CATS[k].join(', ')}`).join('\n')}\n\n## Coverage\n\n${countries.map((c) => `- ${c.name}: ${fmtInt(c.n)} places, ${SITE}${countryPath(c.cc)}`).join('\n')}\n\n## How it grew\n\n${hist.map((h) => `- ${h.date}: ${h.text}`).join('\n')}\n`);
    write('humans.txt', `/* TEAM */\nFounder: Torsten Sauter\nLocation: Meilen, Switzerland\n\n/* SITE */\nBuilt from public sources. Static pages, no accounts, no advertising trackers.\nFonts: Bricolage Grotesque, Public Sans\nVersion: ${VERSION}\n`);
    write('opensearch.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/"><ShortName>Nestlyzer</ShortName><Description>Find a place on Nestlyzer</Description><InputEncoding>UTF-8</InputEncoding><Image width="16" height="16" type="image/x-icon">${SITE}/favicon.ico</Image><Url type="text/html" method="get" template="${SITE}/?q={searchTerms}"/></OpenSearchDescription>\n`);
    const exp = new Date(Date.now() + 300 * 864e5).toISOString().slice(0, 10) + 'T00:00:00Z';
    write('.well-known/security.txt', `Contact: ${SITE}/legal/\nExpires: ${exp}\nPreferred-Languages: en, de\nCanonical: ${SITE}/.well-known/security.txt\n`);
    const rfc = (d) => new Date(d + 'T12:00:00Z').toUTCString();
    write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Nestlyzer: what changed</title><link>${SITE}/capabilities/</link><atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/><description>New capabilities, coverage and data in Nestlyzer.</description><language>en</language>${hist.map((h, i) => `<item><title>${esc(h.text.split(/[.;:]/)[0].slice(0, 90))}</title><link>${SITE}/capabilities/#history</link><guid isPermaLink="false">nestlyzer-${h.date}-${i}</guid><pubDate>${rfc(h.date)}</pubDate><description>${esc(h.text)}</description></item>`).join('')}</channel></rss>\n`);
    write('feeds/latest.json', JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: 'Nestlyzer: what changed', home_page_url: SITE + '/', feed_url: SITE + '/feeds/latest.json', items: hist.map((h, i) => ({ id: 'nestlyzer-' + h.date + '-' + i, url: SITE + '/capabilities/#history', date_published: h.date + 'T12:00:00Z', content_text: h.text })), _licence: 'CC BY 4.0, Torsten Sauter / Nestlyzer' }, null, 1));
  })();
  // ---------------------------------------------------------------- r27: printable posters with a QR code (owner brief: print-QR posters)
  (() => {
    write('assets/qrcode.js', read('src/poster/qrcode-generator.min.js'));
    write('assets/poster.js', read('src/poster/poster.js'));
    write('assets/poster.css', read('src/poster/poster.css'));
    const ex = [['A place', '/germany/brandenburg/cottbus-chosebuz/'], ['A ranking', '/rankings/households/de/budget/'], ['A country', '/germany/']].filter((e) => fs.existsSync(path.join(ROOT, e[1].slice(1), 'index.html')));
    page({ p: '/poster/', canonical: '/poster/', title: 'Print a poster with a QR code | Nestlyzer', desc: 'Turn any Nestlyzer place, ranking or country page into a printable A4, A3 or Letter poster with a QR code that leads to every figure behind it.',
      crumbs: [['Home', '/'], ['Poster', '/poster/']],
      body: `<link rel="stylesheet" href="/assets/poster.css?v=${VERSION}"><style id="poster-page">@page{size:A4 portrait;margin:0}</style><div id="poster-app"><h1>Print a poster</h1><p id="poster-status" role="status" hidden></p>`
        + `<div class="poster-empty"><p class="lede">Open a place, a ranking or a country and press <b>Print a poster with QR code</b>. The poster shows the page's strongest results and key figures; its QR code leads back to every figure, with its source and year. Town halls, schools, estate agents and clubs can pin it up for free.</p>${ex.length ? `<ul class="linklist">${ex.map((e) => `<li><a href="/poster/?u=${encodeURIComponent(e[1])}">${e[0]}: example poster</a></li>`).join('')}</ul>` : ''}</div>`
        + `<div class="poster-tools"><button type="button" class="btn btn-primary" id="poster-print">Print or save as PDF</button><label>Paper <select id="poster-size"><option value="a4">A4</option><option value="a3">A3</option><option value="letter">US Letter</option></select></label><a class="btn" id="poster-back" href="/">Back to the page</a></div><div id="poster-stage" aria-live="polite"></div></div>`
        + `<script defer src="/assets/qrcode.js?v=${VERSION}"></script><script defer src="/assets/poster.js?v=${VERSION}"></script>` });
    // IndexNow key file (r27): public by design; build/indexnow.py sends the changed pages after each release
    const INK = /KEY = '([0-9a-f]{32})'/.exec(read('build/indexnow.py'))[1]; write(INK + '.txt', INK);
    const pf = path.join(ROOT, 'poster/index.html');
    fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace('<meta name="description"', '<meta name="robots" content="noindex,follow"><meta name="description"'));
  })();
}

// ------------------------------------------------------------------ profile pages
// 2.15.12: each profile tile shows its worldwide top three with flags (from the published world ranking)
let WTOP = null; try { WTOP = JSON.parse(read('data/rank/world.json')).profiles; } catch (e) { WTOP = {}; }
const worldTop = (k) => { const t = ((WTOP[k] || {}).top || []).slice(0, 3); return t.length ? `<span class="wtop">${t.map((x, i) => `<span>${i + 1}. ${flagImg(String(x[0]).split(':')[0], 11)} ${esc(x[1])}</span>`).join('')}</span>` : ''; };
function bestIndexPage() {
  const body = `<h1>Best places to live, by household</h1><p class="lede">${SHOWN.length} household rankings, one for each published standard profile (the same ${PROFN().h} profiles as in the app). Pick yours to see its best places worldwide and in each of the ${countries.length} countries, from Europe and the Americas to Asia, Africa and Oceania. Each card shows the current worldwide top three; places from the costliest countries do not appear in the top lists of cost-first profiles.</p>
<div class="tiles">${SHOWN.map((k) => `<a class="tile" href="${profilePath(k)}" style="--tone:${cfg.tones[k] || '#0e7490'}"><span class="ico">${ico(k, 20)}</span><span><b>${esc(engine.profiles[k].name)}</b><small>${esc(TILE_BLURB[k] || (engine.profiles[k].intro || '').split('.')[0])}</small>${worldTop(k)}</span></a>`).join('')}</div>
<div class="cta-band"><h2>Or build your own profile</h2><a class="btn" href="${appLink({ cc: 'CH', p: 'young_family' })}">Open the map</a></div>`;
  page({ p: '/best/', title: `Best places to live for every household, ${countries.length} countries | Nestlyzer`, desc: `${SHOWN.length} household rankings: families, retirees, students, commuters, remote workers and more, across ${countries.length} countries in Europe, North America, Asia and Oceania.`, body, crumbs: [['Home', '/'], ['Profiles', '/best/']] });
}
/* country tax facts, shared with the lazy module (src/more/more.js is the single source) */
const TAXF = (() => { const src = read('src/more/more.js'), grab = (n) => new Function(src.match(new RegExp('var ' + n + ' = \\{[\\s\\S]*?\\n?\\};'))[0] + '; return ' + n + ';')(); return { CIT: grab('CIT'), CF: grab('CFACTS'), WF: grab('WFACTS') }; })();
function businessClimate() {
  const rows = countries.map((c) => {
    const cf = TAXF.CF[c.cc] || [], wf = TAXF.WF[c.cc], vat = wf ? (/^\d/.test(wf[1]) && !wf[1].includes(wf[0]) ? `${esc(wf[0])} ${esc(wf[1])}` : esc(wf[1].charAt(0).toUpperCase() + wf[1].slice(1))) : cf[4] != null ? `VAT ${cf[4]}%` : '–';
    const top = (RANK[c.cc].business_owner || {}).list || [], b = top[0];
    return `<tr><td>${flagImg(c.cc, 16)} ${esc(c.name)}</td><td class="num">${TAXF.CIT[c.cc] != null ? String(TAXF.CIT[c.cc]) + '%' : '–'}</td><td>${vat}</td><td>${b ? placeLink(b.r, 'business_owner') : '–'}</td></tr>`;
  }).join('');
  return `<section class="card" style="margin-top:24px"><h2 style="font-size:var(--step-2)">Business climate by country</h2><p class="small muted">Corporate income tax is the combined statutory rate for 2025 (Tax Foundation, Corporate Tax Rates around the World 2025; Poland: the national rate). Consumption tax is the standard rate. Rule of law, property rights and the cost of business loans are not in the ranking yet. The place shown is each country's best match for business owners.</p><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Country</th><th class="num">Corporate income tax</th><th>VAT, GST or sales tax</th><th>Best place for business owners</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
/* r37: a region name used by two countries (Capital: Bahrain and Kuwait; Los Ríos: Chile and Ecuador) gets its country in the description */
let REGTWIN = null;
function regionTwin(nm) { if (!REGTWIN) { const seen = new Map(); for (const c of countries) { for (const n of new Set(Object.values(RRANK[c.cc] || {}).map((R0) => R0.reg && R0.reg.name))) if (n) seen.set(n, (seen.get(n) || 0) + 1); } REGTWIN = seen; } return (REGTWIN.get(nm) || 0) > 1; }
/* r36 (owner: "there is no north american place in the places to live top 20. all these things are totally weird" and
   "switzerland wins everything"): a profile page used to open with Switzerland's top 20 ("where the data runs deepest").
   It now opens with the worldwide top 20 (one place per metro area, at most three per country, evidence gate) and the
   best places of each continent; Switzerland's list stays on its country page and in the app. */
function worldTop20(p) {
  if (RT_G === undefined) { try { RT_G = JSON.parse(read('data/rank/global.json')); } catch (e) { RT_G = null; } }
  const W = RT_G && RT_G.scopes && RT_G.scopes.world, t = W && W.profiles[p]; if (!t || !t.top.length) return '';
  const cn = (cc) => (countries.find((c) => c.cc === cc) || { name: cc }).name;
  return `<section class="card"><h2 style="font-size:var(--step-2)">Worldwide top 20</h2><p class="small muted">Every place that passes this profile's minimums, worldwide. One place per metro area, at most three per country, and only places measured on at least three quarters of what this profile weighs.</p><ol class="rank-list rl2">${t.top.slice(0, 20).map((x, i) => { const cc = x[0].split(':')[0]; return `<li style="--s:${Math.round(x[2])}"><span class="n">${i + 1}</span><span>${flagImg(cc, 12)} ${PAGES[x[0]] ? `<a href="${PAGES[x[0]]}">${esc(x[1])}</a>` : esc(x[1])}<br><span class="small muted">${esc(cn(cc))}</span></span>${scoreCell(x[2])}</li>`; }).join('')}</ol><p class="small"><a href="/world/#p=${encodeURIComponent(p)}">The full worldwide ranking</a> · <a href="${countryPath('CH')}">Switzerland's own ranking</a></p></section>`;
}
function profilePage(p) {
  const P = engine.profiles[p];
  const w = Object.entries(P.weights).sort((a, b) => b[1] - a[1]);
  const strict = Object.entries(P.strict || {});
  const others = countries.filter((c) => c.cc !== 'CH').map((c) => [c, RANK[c.cc][p]]).filter(([, R]) => R.n);
  const body = `<h1>Best places to live for ${esc(AUDIENCE[p])}</h1><p class="lede">${esc(PROFILE_COPY[p] || ((P.intro || '') + ' ' + P.desc))}</p>
<style>.rank-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;margin:14px 0 18px}.rank-tile{display:block;border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:var(--surface);color:var(--ink);text-decoration:none}.rank-tile:hover,.rank-tile:focus-visible{border-color:var(--navy)}.rank-tile b{font-weight:700;font-size:1.1rem;display:block}.rank-tile span{display:block;color:var(--ink-3);font-size:13px}.rank-tile ol{margin:8px 0 6px;padding-left:20px}.rank-tile li{margin:2px 0}.rank-tile small{color:var(--ink-3)}.rank-tile em{display:block;font-style:normal;font-size:12px;color:var(--navy)}</style>${rankTiles(p, 'places')}${(() => { if (RT_G === undefined) { try { RT_G = JSON.parse(read('data/rank/global.json')); } catch (e) { RT_G = null; } } const t = RT_G && RT_G.scopes.world.profiles[p]; if (!t || t.top.length < 3) return ''; const cn = (cc) => (countries.find((c) => c.cc === cc) || { name: cc }).name; return rankingTake({ lead: 'The world first, every country on the same scale.', key: 'best|' + p, top: t.top.slice(0, 10).map((x) => ({ name: x[1], score: x[2], rg: cn(x[0].split(':')[0]) })), cname: 'the world', prof: P.name, n: t.ranked, regionTop: null }); })()}
<section class="card"><h2 style="font-size:var(--step-2);margin-bottom:8px">What this profile weighs</h2><div style="display:flex;flex-wrap:wrap;gap:6px">${w.map(([k, v]) => `<span class="chip">${esc(catName(k))} <b>${v >= 20 ? 'strong' : v >= 10 ? 'medium' : 'light'}</b></span>`).join('')}</div>${strict.length ? `<p class="small" style="margin-top:10px">Places must reach a minimum in: ${strict.map(([k]) => esc(catName(k))).join(', ')}.${P.minPop ? ` Places need at least ${fmtInt(P.minPop)} residents.` : ''}</p>` : P.minPop ? `<p class="small">Places need at least ${fmtInt(P.minPop)} residents.</p>` : ''}</section>
${(KPI.byProfile[p] || []).length ? `<section class="card"><h2 style="font-size:var(--step-2);margin-bottom:8px">Key figures for ${esc(AUDIENCE[p])}</h2><p class="small muted">What people in this situation compare. Place pages show each one with its period, area and source where the official figure exists.</p>${kpiList(P, p)}</section>` : ''}
<div class="cta-band"><h2>Rank any country for ${esc(AUDIENCE[p])}</h2><a class="btn" href="${appLink({ cc: 'CH', p })}">Open the map</a></div>
<div class="grid-2">${worldTop20(p)}
<section class="card"><h2 style="font-size:var(--step-2)">Across all countries</h2><p class="small muted">Best match per country among places with at least 5,000 residents (overseas territories such as French Guiana or Réunion are left out here). How much is measured differs by country: see the data depth on each country page.</p><ol class="cbars">${others.map(([c, R]) => { const eu = (r) => WORLD.includes(r.country) || (r.lat > 27 && r.lat < 72 && r.lon > -32 && r.lon < 45); const x = R.list.find((y) => y.r.popNow >= 5000 && eu(y.r)) || R.list.find((y) => eu(y.r)) || R.list[0]; return x ? [c, x] : null; }).filter(Boolean).sort((a, b) => b[1].overall - a[1].overall).map(([c, x]) => `<li style="--s:${Math.round(x.overall)}"><span class="cb-c">${flagImg(c.cc)} <a href="${countryPath(c.cc)}">${esc(c.name)}</a></span><span class="cb-p">${placeLink(x.r, p)}</span><span class="cb-b"><i></i><b>${Math.round(x.overall)}</b></span></li>`).join('')}</ol></section></div>
${p === 'business_owner' ? businessClimate() : ''}
<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">Other profiles</h2><ul class="linklist">${SHOWN.filter((k) => k !== p).map((k) => `<li><a href="${profilePath(k)}">${esc(engine.profiles[k].name)}</a></li>`).join('')}</ul></section>`;
  page({ canonical: (cfg.hhDormant || []).includes(p) ? profilePath(p === 'single' ? 'young_professional' : 'young_professional') : null, p: profilePath(p), title: fitTitle([`Best places for ${AUDIENCE[p]}`, ` in ${countries.length} countries`]), desc: `Where should ${AUDIENCE[p]} live? Rankings across Switzerland, Europe, North America, Asia and Oceania with what each profile weighs most, from public data.`, body, crumbs: [['Home', '/'], ['Profiles', '/#profiles'], [P.name, profilePath(p)]] });
}


// ------------------------------------------------------------------ business site profiles: their own pages, separate from households (2.10.1)
const BIZ = (cfg.bizOrder || []).filter((k) => engine.profiles[k]);
/* r21: one plain statement of what Nestlyzer is, used on the start page, in its metadata and structured data */
const IDENTITY_FN = (n, c) => `Nestlyzer is a free location-intelligence website. It ranks ${n} municipalities and city districts in ${c} countries for households choosing where to live and for companies choosing where to locate, using public statistics, and shows the source, period and geography of every figure. No account is needed.`;
// world and continental ranking tiles (household tiles on the start page, business tiles in the business section,
// which loads only in business mode and keeps the start page small)
let RT_G;
function rankTiles(pk, what) {   // 2.13.3: one set per business profile (was hard-coded to logistics, audit NZD-002)
  if (RT_G === undefined) { try { RT_G = JSON.parse(read('data/rank/global.json')); } catch (e) { RT_G = null; } }
  const G = RT_G; if (!G) return '';
  const sc = [['world', 'World'], ['europe', 'Europe'], ['americas', 'Americas'], ['asia_pacific', 'Asia-Pacific']];
  return '<div class="rank-tiles">' + sc.map(([k, n]) => { const t = ((G.scopes[k] || {}).profiles || {})[pk]; if (!t || !t.top.length) return '';
    return `<a class="rank-tile" href="${appLink({ cc: k === 'americas' ? 'US' : k === 'asia_pacific' ? 'JP' : 'DE', p: pk })}&g=${k}"><b>${n}</b><span>${fmtInt(t.ranked)} ${what} compared</span><ol>${t.top.slice(0, 3).map((x) => `<li>${esc(x[1].replace(/\s*\(.*\)$/, ''))} <small>${esc(x[0].split(':')[0])}</small></li>`).join('')}</ol><em>${esc(engine.profiles[pk].name)} · open the ranking</em></a>`; }).join('') + '</div>';
}
let INS_BIZ = '';   // 2.13.3: the business Insights band loads with the business sections (start-page size budget)
const BIZ_EXTRA = () => INS_BIZ + `<section class="band biz-only" id="business-sites"><h2>Locations for a business</h2><p class="lede">Separate from the household profiles: ${BIZ.length} kinds of company sites, each with its own weights, must-haves and the key figures a planner compares.</p>${(cfg.bizGroups || []).map((g) => `<h3 style="margin:16px 0 8px">${esc(g[0])}</h3><div class="tiles">${g[1].filter((k) => engine.profiles[k]).map((k) => `<a class="tile chip-tile" href="${bizPath(k)}" style="--tone:#0F7C7A"><span class="ico">${PICON[k] ? ico(k, 22) : ''}</span><span><b>${esc(engine.profiles[k].name)}</b><small>${esc((engine.profiles[k].intro || engine.profiles[k].desc || '').split('.')[0])}</small></span></a>`).join('')}</div>`).join('')}</section><section class="band" id="biz-rankings"><h2>Business sites across countries</h2><p class="lede">Company sites compared across borders for the kind of site you picked: national cost and talent levels, comparable site measures and rank in the country.</p>${BIZ.filter((k) => rankTiles(k, 'sites')).map((k, i) => `<div class="rank-set" data-rankp="${k}"${i ? ' hidden' : ''}><p class="small muted rank-for">Shown for: <b>${esc(engine.profiles[k].name)}</b>. Pick another kind of site above to change it.</p>${rankTiles(k, 'sites')}</div>`).join('')}</section><section class="band"><h2>From a site brief to a shortlist</h2><ol class="steps"><li><h3>Pick the kind of site</h3><p>${BIZ.length} site types, from a plant, a port site or a logistics hub to a lab, a data centre, a bank, a commodity desk or a crypto firm: each with its own weights, must-haves and key figures.</p></li><li><h3>Rank a country</h3><p>Freight and travel access, the labour pool, land and wage costs and the town's own pull, with the must-haves checked for every place.</p></li><li><h3>See why a site fits</h3><p>The ten strongest reasons for each site and the three against, then pay by occupation, employer labour cost, energy prices, local taxes and the industry mix, each with its period, area and source.</p></li></ol></section>
<section class="band faq"><h2>Questions companies ask</h2>${[['How does Nestlyzer rank places for a business site?', 'You pick the kind of site. Each one weights where similar companies already operate, freight access (motorway, rail, sea and inland ports), market reach, flat land, the labour pool and skills differently, and sets must-haves such as a motorway within 10 km or a major sea or inland port within 20 km. Every place in the country is checked and ranked; the weights and sources are on the Method page.'], ['Which key figures are shown?', 'Each site type lists the figures a location planner compares: pay by occupation, employer labour cost, industrial electricity and gas prices, grid connection, outages, local business tax, land prices, the industry mix and more. Place pages show each one with its period, area and source.'], ['Does a key figure change the ranking?', 'No. Key figures are shown with their source and never change the score, so a figure published in one country does not lift its places above another country\'s.'], ['Is this investment, tax or legal advice?', 'No. Nestlyzer is a decision aid built on public statistics. Check permits, grid capacity, plots and incentives with the local authorities and utilities.']].map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
`;   // business-only start sections, loaded when the visitor switches to business (keeps the start page small)
const KPI = JSON.parse(read('data/kpis.json'));   // KPI framework (build_business_profiles.py)
// the key figures a profile compares, grouped by domain (KPI framework, build/kpi_catalogue.py)
const kpiList = (P, pk) => { const K = KPI.kpis, g = {}; (KPI.byProfile[pk] || []).forEach((k) => { if (K[k]) (g[K[k].domain] ||= []).push(K[k]); });
  return Object.entries(g).map(([d, l]) => `<h3 style="font-size:var(--step-0);margin:12px 0 4px">${esc(d)}</h3><ul class="small" style="margin:0">${l.map((x) => `<li>${esc(x.name)} <span class="muted">(${esc(x.unit)}; ${esc(x.level)})</span></li>`).join('')}</ul>`).join(''); };
const bizPath = (p) => `/business/${slugify(engine.profiles[p].name)}/`;
const BRANK = {};
console.time('bizrank');
for (const c of (FAST ? [] : countries)) { BRANK[c.cc] = {};const recs=loadCountry(c.cc).recs,lookup=new Map(SH[c.cc].recs.map(r=>[r.id,r])); for (const p of BIZ) { const res = engine.rank(recs, p, { country: c.cc, subRanks: false }); BRANK[c.cc][p] = { n: res.scored.length, list: thinRows(res.scored.slice(0, 10),lookup) }; }loadedCountry=null;if(global.gc)global.gc(); }
console.timeEnd('bizrank');
function bizPage(p) {
  const P = engine.profiles[p], w = Object.entries(P.weights).sort((a, b) => b[1] - a[1]), K = KPI.kpis;
  const must = (P.must || []).map((m) => `<li>${esc(m.label.replace(/\s*\(no open data per place\)/, ''))}${m.k === 'none' ? ' <span class="muted small">(checked with the site owner or utility; not in open data per place)</span>' : ''}</li>`).join('');
  const kp = kpiList(P, p);
  const grp = (cfg.bizGroups || []).find((g) => g[1].includes(p));
  const lists = countries.map((c) => [c, (BRANK[c.cc] || {})[p]]).filter(([, R]) => R && R.n).sort((a, b) => b[0].n - a[0].n);
  const body = `<h1>Best locations for ${esc(aan(P.name))}</h1><p class="lede">${esc((P.intro || '') + ' ' + P.desc)}</p>
<section class="card"><p class="small">Ranked on freight and travel access, the labour pool, land and wage costs and the town's own pull, with the must-haves below. Each place page adds the key figures for this kind of site (pay by occupation, employer labour cost, energy prices, grid connection, local taxes, industry mix) with their period, area and source.</p></section>
<div class="grid-2"><section class="card"><h2 style="font-size:var(--step-2);margin-bottom:8px">What this profile weighs</h2><div style="display:flex;flex-wrap:wrap;gap:6px">${w.map(([k, v]) => `<span class="chip">${esc(catName(k))} <b>${v >= 20 ? 'strong' : v >= 10 ? 'medium' : 'light'}</b></span>`).join('')}</div>${must ? `<h3 style="margin-top:14px">Must-haves</h3><ul>${must}</ul>` : ''}${P.minPop ? `<p class="small muted">Places with at least ${fmtInt(P.minPop)} residents.</p>` : ''}${P.gics ? `<p class="small muted">Sector: ${esc(P.gics)}${grp ? ' · group: ' + esc(grp[0]) : ''}.</p>` : ''}</section>
<section class="card"><h2 style="font-size:var(--step-2);margin-bottom:8px">Key figures a planner compares</h2>${kp ? `<ul>${kp}</ul>` : ''}<p class="small muted">Shown on each place page with period, area and source where the official figure exists. They inform, they do not change the score.</p></section></div>
<div class="cta-band"><h2>Rank any country for ${esc(aan(P.name))}</h2><a class="btn" href="${appLink({ cc: 'DE', p })}">Open the map</a></div>
<div class="grid-2">${lists.slice(0, 16).map(([c, R]) => `<section class="card"><h2 style="font-size:var(--step-2)">${flagImg(c.cc, 18)} ${esc(c.name)}, top 5</h2><p class="small muted">${fmtInt(R.n)} places compared.</p>${topList(R.list.slice(0, 5).map((x, i) => ({ r: x.r, rank: i + 1, overall: x.overall })), c.cc, p)}</section>`).join('')}</div>
<section style="margin-top:28px"><h2 style="font-size:var(--step-2);margin-bottom:10px">Other business sites</h2><ul class="linklist">${BIZ.filter((k) => k !== p).map((k) => `<li><a href="${bizPath(k)}">${esc(engine.profiles[k].name)}</a></li>`).join('')}</ul><p class="small"><a href="/#profiles">Profiles for households</a></p></section>`;
  page({ p: bizPath(p), title: fitTitle([`Best locations for ${aan(P.name)}`, ` in ${countries.length} countries`]), desc: `Where to put ${aan(P.name)}: places across ${countries.length} countries ranked on access, labour pool, costs and local pull, with each profile's main focus, must-haves and key figures shown.`, body, crumbs: [['Home', '/'], ['Business sites', '/#business-sites'], [P.name, bizPath(p)]] });
}
// ------------------------------------------------------------------ method + legal
function methodPage() {
  const v28 = meta.factors.filter((x) => x.v28);
  const v28rows = v28.flatMap((x) => Object.entries(x.by_country || {}).map(([cc, b]) => [cc, x, b])).sort((a, b) => a[0].localeCompare(b[0]) || a[1].name.localeCompare(b[1].name));
  const LV = { place: 'place', place3: 'district or county', nuts3: 'district (NUTS 3)', admin2: 'district', nuts2: 'region (NUTS 2)', admin1: 'state or region', nuts1: 'large region', country: 'country' };
  const v28html = `<h2 id="v28" style="font-size:var(--step-2);margin:28px 0 10px">Official statistics by country</h2><p>${v28.length} measures from ${new Set(v28.flatMap((x) => Object.values(x.by_country || {}).map((b) => b.source_id))).size} official sources. “Scored” measures feed the categories; the others are shown on the place page for information.</p><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Country</th><th>Measure</th><th>Level</th><th>Year</th><th class="num">Places</th><th>Source and licence</th><th>Use</th></tr></thead><tbody>${v28rows.map(([cc, x, b]) => `<tr><td>${esc(cfg.countryNames && cfg.countryNames[cc] || cc)}</td><td>${esc(x.name)}</td><td>${esc(LV[b.level] || b.level)}</td><td>${esc(b.period)}</td><td class="num">${fmtInt(b.places)}</td><td class="small">${b.url ? `<a href="${esc(b.url)}">${esc(b.source_name)}</a>` : esc(b.source_name)}${b.dataset ? ', ' + esc(dsLabel(b.dataset)) : ''}${b.licence ? '. ' + esc(b.licence) : ''}</td><td>${x.score_role === 'scored' ? 'scored' : 'shown'}</td></tr>`).join('')}</tbody></table></div>`;
  const f = meta.factors.filter((x) => x.score_role === 'scored' || x.score_role === 'scored_access_proxy');
  const body = `<h1>How Nestlyzer scores places</h1><p class="lede">Every number on Nestlyzer comes from a public dataset, a visible weight or a documented rule. This page lists all of them.</p>
<section class="callout" id="fit-score"><h2 style="font-size:var(--step-1);margin:0 0 6px">The Nestlyzer Fit Score, method v2 (model ${esc(VERSION)})</h2><p>The score on every card is the <b>Nestlyzer Fit Score</b>: how well a place meets one profile, 0 to 100, compared with the other places of the same country. It is Nestlyzer's own analysis, <b>built from public sources</b>: the statistics belong to their publishers (listed below with their licences); the profiles, weights, rules, the score itself and the rankings are ours. Method v1 (the 2.14 model) stays available for comparison with <code>?method=v1</code>.</p><p id="our-analysis"><b>Our analysis</b> on each place page is computed by Nestlyzer: the place's population, density and five-year growth placed among all places of its country (official figures, listed under Sources below), and its Nestlyzer Fit Score and rank for its two strongest profiles. Comparisons never cross countries. How well it finds places that independent evidence names is shown on the <a href="/validation/">validation page</a>.</p><p id="nature-access"><b>Nature access</b> in the app and the Atlas is a display index from 0 to 100, never part of a Fit Score. It is the mean of up to three parts, and needs at least two: <i>water</i>, from the straight-line distance to the nearest sea, large lake, lake or river (100 at the shore, 80 at 5 km, 60 at 10 km, 30 at 25 km, 10 at 50 km, 0 from 80 km); <i>green and open land</i>, the share of the area; and <i>relief</i>, the height range around the place (100 from 800 m). Distances are straight lines from the place point, not travel times, and the parts show which data were available.</p></section>
<section class="card" id="beyond" style="margin:18px 0"><h2 style="font-size:var(--step-2);margin-bottom:8px">Beyond statistics: how Nestlyzer finds places that are really good</h2>
<p>A weighted average of statistics is easy to build and easy to get wrong: it can crown a place that nobody in your situation could afford or would choose. Nestlyzer adds five checks on top of the scores.</p>
<ol>
<li><b>Reality checks per life situation.</b> Each profile has must-haves. A retiree on a fixed income loses points where housing is out of reach, however good the doctors are. Coastal living needs the sea. A student needs a campus. A place that fails a must-have is ranked lower or left out, with the reason shown.</li>
<li><b>Missing and estimated inputs.</b> The active legacy model can reweight available categories. Coverage describes available model inputs, not a measured-data percentage. Essential unknowns can remain despite a high score.</li>
<li><b>Diagnostics and benchmarks.</b> Software and reference-location checks are separate from independent outcome validation. The <a href="/evidence-lab/">Evidence Lab</a> exposes descriptive comparisons, shared model inputs, geographic support and missing outcomes for every public profile and country. Population change is not cohort-specific migration, and industry concentration is not business success. No profile is certified as independently validated by these diagnostics.</li>
<li><b>Observed choices next to the model.</b> Where official migration evidence exists, the map shows where people like you actually move (for example retirement destinations) next to the score, so you can see both.</li>
<li><b>Local knowledge, not just averages.</b> Big cities are split into districts. Place pages name strengths, trade-offs and local context. Every figure links to its source and period.</li>
</ol>
<p class="small muted">Scores are decision aids, not advice. Weights are visible and can be changed in the app; your changes stay in your browser.</p></section>
<div class="prose"><h2>The short version</h2><p>Eligible factors use documented 0 to 100 transforms. Category scores also carry a letter grade for quick reading: A+ from 90, A from 80, B from 70, C from 60, D from 50, E from 40, F below 40; the grade is only another way of writing the score. Profile-specific source rules determine which observations can contribute to each category. When a category has no data for a place, the active (legacy) model leaves it out and spreads the profile weights over the categories that do have data; the score is then pulled towards the neutral 50 in proportion to the weight that is missing (full effect once less than 70% of the weight is covered). Categories backed only by stand-in values count at half weight. Profiles also set minimum population and, in Switzerland, minimum category scores, so a tiny village cannot win on one strong number.</p>
<p>Photos, coats of arms, Wikipedia text, contact details, nearby sights, cross-border notes and advertising never change a score.</p>
<h2>Data depth by country</h2><p>Switzerland has the deepest module. Since version 2.8 every country also carries official statistics from national statistics offices, tax authorities, police statistics and Eurostat: incomes, house prices and rents, local tax rates, crime, unemployment, life expectancy, doctors, education levels, distances to hospitals, universities and stations, and more. Where a figure exists only for the district or region, every place in it gets that figure and the app says so (\u201cregional value\u201d). The table <a href=\"#v28\">Official statistics by country</a> below lists every measure, its source, year and level.</p>
<p>A category with no eligible observation is left out of the average and the remaining weights are rescaled; the coverage figure shows how much of the profile's weight had data, and the pull towards 50 keeps a thinly covered place from outranking well-measured ones. Population density is not a housing-cost observation. Coverage describes model inputs, not proof that a place meets every essential need: essential unknowns are listed next to the score.</p>
<h2>Comparing countries</h2><p>Measures with one definition everywhere (Eurostat regional statistics in purchasing power standards, life expectancy, homicide rates, distances) are scored on one scale across all countries. Measures whose definitions differ by country (police-recorded crime, municipal tax rates, prices in national currency) are scored within the country. National conditions and supported local evidence retain their declared shares. Missing local evidence is not replaced by a national median or a score from another profile.</p>
<h2>What changed in method v2 (October 2026)</h2><ul>${Engine.METHOD_V2.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p>The previous method (v1) is kept for audit: add <code>&amp;method=v1</code> to any map link. Our regression suite checks that v1 still reproduces the old site's rankings exactly.</p>
<h2>Evidence and unresolved inputs</h2><p>The live score uses the legacy model described above: missing categories drop out, the other weights are rescaled and the result is pulled towards 50 by the share of weight that is missing. A prepared alternative (fixed weights, where a missing input keeps its share and the score becomes a range from supported points to a possible maximum) exists for audit but is not switched on, because it does not yet pass the plausibility checks. Neither is a statistical confidence interval or a forecast.</p><p>Observed access replaces population-based health and service substitutes. Residential property prices do not establish industrial-site costs. Poverty is not an offence rate, and total population growth is not retirement migration. Evidence cards state the population, reference period, geographic support and source.</p><p>Observed attraction is separate from suitability. The US retirement evidence layer includes official Census findings for The Villages area and other published retirement destinations. Historical state flows stay state-level. Profile weights have not been fitted to force familiar cities to the top.</p><p>These are transparent screening models. The supplied conditions do not establish an individual budget, medical entitlement, a permitted business activity or a deliverable site connection. Each profile has explicit evidence requirements, unresolved feasibility conditions and a versioned source chain. Numeric empirical validation is not claimed when the matching outcome panel is absent.</p></div>
<h2 style="font-size:var(--step-2);margin:28px 0 10px">All factors</h2><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Factor</th><th>Category</th><th>Better when</th><th>Countries</th><th>Source</th><th>What it measures</th></tr></thead><tbody>${f.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${esc(catName(x.category))}</td><td>${esc(x.direction)}</td><td>${esc((x.countries || ['all']).join(', '))}</td><td>${esc(x.v28 ? Object.values(x.by_country || {}).map((b) => b.source_name).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3).join('; ') : (meta.sources[x.source_id] || {}).name || x.source_id)}</td><td class="small">${esc(x.description)}</td></tr>`).join('')}</tbody></table></div>
<h2 style="font-size:var(--step-2);margin:28px 0 10px">All profiles and what they focus on</h2><p class="small muted">The model runs in your browser, so its configuration travels with the app and can be inspected; it is not a secret formula. The model, its calibration, the assembled data and the texts are Nestlyzer's work, protected by copyright and the database right; text-and-data mining is reserved.</p><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Profile</th><th>Main focus</th><th>Minimum required in</th><th class="num">Min. residents</th></tr></thead><tbody>${SHOWN.map((p) => { const P = engine.profiles[p]; return `<tr><td><a href="${profilePath(p)}">${esc(P.name)}</a></td><td class="small">${Object.entries(P.weights).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => esc(catName(k))).join(', ')}</td><td class="small">${Object.entries(P.strict || {}).map(([k]) => esc(catName(k))).join(', ') || '–'}</td><td class="num">${P.minPop ? fmtInt(P.minPop) : '–'}</td></tr>`; }).join('')}</tbody></table></div>
<h2 id="freshness" style="font-size:var(--step-2);margin:28px 0 10px">How fresh the data is</h2>
<div class="facts"><div class="fact"><span>Residents, density, growth</span><b>LAU ${(meta.population || {}).year || 2024} release</b></div><div class="fact"><span>Swiss residents counted on</span><b>31 Dec 2022</b></div><div class="fact"><span>Swiss portraits and tax</span><b>2021 / 2018</b></div><div class="fact"><span>Last build</span><b>${TODAY}</b></div></div>
<p>Every month Nestlyzer asks Eurostat whether a newer year of municipal population figures has been published. When one appears, the rankings are rebuilt and checked automatically: a country is updated only if at least 85% of its places match the new table and its total population moves by less than 12%, and a single place whose population jumps by more than half (usually a merger) keeps its previous figures until the change is understood. Terrain changes slowly; transport networks, facilities and climate observations have their own reference periods and refresh requirements. ${((meta.population || {}).kept_countries || []).length ? 'Kept at the previous year this time: ' + esc(meta.population.kept_countries.join(', ')) + '.' : ''}</p>
<p>The wider refresh runs on a calendar: each quarter the official sources that usually publish in those months are collected again (one download per file, no crawling), and each January every source is, so a new year is folded in while last year stays as history for the trends. A source that stops publishing keeps its last good figures, with their period shown, until a successor is found.</p>
<h2 id="sources" style="font-size:var(--step-2);margin:28px 0 10px">Sources</h2><ul>${Object.entries(meta.sources).filter(([k]) => /gisco|swiss_fso|estv|fso|statistik|ourairports|natural_earth|edjnet|nuts2json|swiss_maps|model_access/.test(k)).filter(([k, x], i, all) => all.findIndex(([, y]) => (y.url || y.name) === (x.url || x.name)) === i).map(([k, s]) => `<li><b>${esc(s.name || k)}</b>${/^https?:/.test(s.url || '') ? ` <a href="${esc(s.url)}">${esc(s.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>` : ''}${s.licence ? `. ${esc(s.licence)}` : ''}${s.note ? `. ${esc(s.note)}` : ''}</li>`).join('')}${(() => { try { const BM = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/boundaries_manifest.json'), 'utf8')); return `<li><b>Municipal boundaries on the map</b>: <a href="https://www.geoboundaries.org">geoboundaries.org</a> (gbOpen), drawn only where a boundary is confirmed for the place (its point inside, alone, same name and area). ${Object.entries(BM.countries).map(([cc, v]) => `${esc(cc)}: ${esc(v.source || 'geoBoundaries')}, ${esc(v.licence || 'licence as published')}`).join('; ')}. Switzerland: swisstopo.</li>`; } catch (e) { return ''; } })()}<li><b>WRI Global Power Plant Database</b> v1.3 <a href="https://github.com/wri/global-power-plant-database">github.com/wri/global-power-plant-database</a>. CC BY 4.0. Nuclear and coal power stations shown near each place, never scored.</li><li><b>Wikipedia, Wikidata and Wikimedia Commons</b> for photos, summaries, coats of arms and contact details, loaded in your browser and never scored.</li><li><b>OpenStreetMap</b> via Overpass for nearby sights, and OpenFreeMap vector tiles for the basemap. © OpenStreetMap contributors.</li></ul>
<h2 id="data" style="font-size:var(--step-2);margin:28px 0 10px">Every dataset Nestlyzer uses</h2><p>What Nestlyzer holds, at which level, for which countries, from which source and year, and whether it changes a score. Live figures load in your browser when you open a place and never change a score. In the app, open a place and choose “All data” to see every figure for it.</p>${catalogueTable()}
${v28html}<h2 id="kpis" style="font-size:var(--step-2);margin:28px 0 10px">Key figures by profile (${Object.keys(KPI.kpis).length})</h2><p>Every profile lists the figures people in that situation, or a location planner, compare. The list follows the dimensions used by established comparisons (OECD regional well-being, EIU and Mercer liveability, the Eurostat survey on quality of life in European cities, Swiss and German municipality ratings, fDi Benchmark, Kearney, IMD, the World Bank and the EU Regional Innovation Scoreboard); no data is taken from those publications. Where an official figure exists it is shown on the place page with its period, area and source; it does not change the score. Different concepts stay apart: a price per kWh is never mixed with an annual bill or a share of income, employee pay never with employer cost, a level never with a growth rate.</p><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Key figure</th><th>Area</th><th>For</th><th>Unit</th><th>Level wanted</th><th class="num">Profiles</th></tr></thead><tbody>${Object.entries(KPI.kpis).map(([k, v]) => `<tr><td>${esc(v.name)}</td><td>${esc(v.domain)}</td><td>${v.audience === 'business' ? 'Business' : 'Households'}</td><td>${esc(v.unit)}</td><td>${esc(v.level)}</td><td class="num">${Object.values(KPI.byProfile).filter((l) => l.includes(k)).length}</td></tr>`).join('')}</tbody></table></div>
<h2 id="audit" style="font-size:var(--step-2);margin:28px 0 10px">Data coverage</h2><p>Every figure on a place page names its source, period and the area it describes. Coverage by country is summarised under <a href="#data">Every dataset Nestlyzer uses</a>. Internal collection files, mapping tables and audit worksheets are not published.</p><h3 id="depth">Evidence depth by country</h3><p>How the scored inputs of the places in each country break down by where they were measured. <b>Place</b> means the figure belongs to the place itself (including distances and terrain computed for its centre). <b>District or region</b> means one regional figure is shown on every place in that area: it is one observation, not hundreds of local ones, so the last column counts the distinct regional observations behind those cells. <b>Country</b> means a national figure. <b>Estimates</b> are inputs standing in for a missing local figure (they count at half weight). A large number of places is not the same as deep local evidence; read this table before comparing countries.</p><div style="overflow-x:auto"><table class="table stack"><thead><tr><th>Country</th><th class="num">Places</th><th class="num">Inputs per place</th><th class="num">Place</th><th class="num">District or region</th><th class="num">Country</th><th class="num">Estimates</th><th class="num">Distinct regional observations</th></tr></thead><tbody>${EVD.map((e) => `<tr><td>${flagImg(e.cc)} <a href="${countryPath(e.cc)}">${esc(e.name)}</a></td><td class="num">${fmtInt(e.places)}</td><td class="num">${e.perPlace}</td><td class="num">${e.local}%</td><td class="num">${e.regional}%</td><td class="num">${e.national}%</td><td class="num">${e.estimated}%</td><td class="num">${fmtInt(e.distinctRegional)}</td></tr>`).join('')}</tbody></table></div>
<h2 style="font-size:var(--step-2);margin:28px 0 10px">Known limits</h2><ul class="prose"><li>Distances are straight lines from population-weighted centres, not travel times.</li><li>Local data still differs by country: the table above shows which measures exist where. Italy, Austria, Czechia and most of Central and South-Eastern Europe have regional (district) figures but few municipal ones; East Asia and New Zealand have the fewest local figures.</li><li>Police-recorded crime depends on how often people report and how police record offences; it is compared within a country only.</li><li>Swiss tax burden figures are from ESTV 2018 and are relative comparisons, not personal tax advice.</li><li>Municipalities abolished or merged before 2025 are kept out of rankings (2.8 roster repair from official change records); five Greek communities created after 2020 still have no point location.</li></ul>`;
  page({ p: '/method/', title: 'Methodology: how Nestlyzer ranks places to live | Nestlyzer', desc: 'Every factor, weight, source and rule behind Nestlyzer rankings, including data depth by country and known limits.', body, crumbs: [['Home', '/'], ['Method', '/method/']], jsonld: [{ '@context': 'https://schema.org', '@type': 'Dataset', name: 'Nestlyzer place rankings', description: `Rankings and official local figures for ${fmtInt(countries.reduce((a, c) => a + c.n, 0))} places in ${countries.length} countries, for households and business sites, with every factor, weight and source.`, url: SITE + '/method/', creator: { '@type': 'Organization', name: 'Nestlyzer', url: SITE + '/' }, spatialCoverage: countries.map((c) => c.name).join(', '), isAccessibleForFree: true, license: SITE + '/legal/#terms' }] });
  // Evidence Lab v2: stored diagnostics, full gap visibility and source lineage.
  { const LAB = JSON.parse(read('data/evidence/lab.json'));
    // r35: outcome checks for every profile against facts that no score uses (census, urbanisation, services, prices, internet nodes)
    const OCX = outcomeChecks({ ROOT, countries, loadRecs: (cc) => loadCountry(cc).recs, RANK, engine, order: cfg.order, bizOrder: cfg.bizOrder, esc });
    write('data/outcome-checks.json', JSON.stringify(OCX.json));
    /* r35 fairness monitor (owner: "Switzerland wins everything ... it also benefits from better data"): who fills the worldwide
       top-20 lists, against each country's share of all places */
    try { const GW = JSON.parse(read('data/rank/global.json')).scopes.world.profiles, cnt = {}, tot = { n: 0 }; for (const v of Object.values(GW)) for (const t of v.top.slice(0, 20)) { const c = t[0].split(':')[0]; cnt[c] = (cnt[c] || 0) + 1; tot.n++; }
      const all = countries.reduce((a, c) => a + (c.n || 0), 0) || 1;
      const rowsF = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([cc, n]) => { const c = countries.find((x) => x.cc === cc); const pl = (c && c.n) || 0; const a = 100 * n / tot.n, b = 100 * pl / all; return `<tr><td>${flagImg(cc)} ${esc(c ? c.name : cc)}</td><td class="num"><span class="fm-bar"><i style="width:${Math.min(100, a * 3).toFixed(0)}%"></i></span>${a.toFixed(1)}%</td><td class="num">${b.toFixed(1)}%</td><td class="num">${(a / Math.max(0.1, b)).toFixed(1)}×</td></tr>`; }).join('');
      OCX.html += `<section class="card" id="fairness"><h2>Who fills the worldwide top lists?</h2><p>If the method were unfair to countries with less detailed data, a few data-rich countries would fill every worldwide list. This table counts the places in all worldwide top-20 lists (every profile) by country, next to each country's share of all places. A country can deserve more than its share; a country with ten times its share deserves a second look. After the fixes on the <a href="/data-depth/">data depth</a> page, the cost knock-out and the fair ceiling, no country is far out of line.</p><div class="cmp-tw"><table class="cmp-t fm-t"><thead><tr><th scope="col">Country</th><th scope="col">Share of top-20 places</th><th scope="col">Share of all places</th><th scope="col">Ratio</th></tr></thead><tbody>${rowsF}</tbody></table></div><style>.fm-t td{padding:6px 8px;border-bottom:1px solid var(--line)}.fm-t td.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.fm-bar{display:inline-block;width:90px;height:8px;margin-right:8px;border-radius:4px;background:#e6eaee;vertical-align:middle;position:relative}.fm-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#3f74b8}</style></section>`; } catch (e) { console.log('fairness monitor skipped: ' + e.message); } console.log('outcomes: ' + OCX.json.supports + ' of ' + OCX.json.checks + ' checks support the scores');
    /* r36 (owner: "this place ticks 3 boxes and is the best place for a manufacturing location in the world? ... nothing can score
       without at least some evidence it deserves its score"): the evidence gate per profile, in plain numbers */
    try { const GW = JSON.parse(read('data/rank/global.json')).scopes.world.profiles, ks = [...cfg.order, ...cfg.bizOrder].filter((k) => GW[k] && engine.profiles[k]);
      const rowsE = ks.map((k) => { const v = GW[k], held = v.unproven || 0; return `<tr><td>${esc(engine.profiles[k].name)}</td><td>${(v.key || []).map((c) => esc(catName(c))).join(', ') || '–'}</td><td class="num">${fmtInt(v.ranked)}</td><td class="num">${fmtInt(held)} <span class="muted">(${Math.round(100 * held / Math.max(1, v.ranked))}%)</span></td></tr>`; }).join('');
      OCX.html += `<section class="card" id="evidence-gate"><h2>No score without evidence</h2><p>A place can only lead a worldwide or continental list if it is measured on what the profile weighs. Two rules, for every profile: (1) each criterion without a figure for the place pulls its score towards the middle (a criterion known only as a national figure counts half); (2) a place measured on less than three quarters of the profile, or without a <b>key criterion</b> (a fifth or more of the weight) that its country measures for most places, stays ranked in its own country but is held back from the world lists. Example: Saint-Henri in Quebec, with three of the manufacturing criteria measured, used to top manufacturing worldwide; it no longer enters the list.</p><div class="cmp-tw"><table class="cmp-t"><thead><tr><th scope="col">Profile</th><th scope="col">Key criteria</th><th scope="col">Places compared</th><th scope="col">Held back from world lists (evidence rule, or cost rule for cost-first profiles)</th></tr></thead><tbody>${rowsE}</tbody></table></div><p class="small">Places held back are not hidden: they keep their rank inside their country and on their own page, where "Score basis" names the criteria without a figure yet. More on the <a href="/data-depth/">data depth</a> page.</p></section>`;
    } catch (e) { console.log('evidence gate table skipped: ' + e.message); }
    write('assets/evidence-lab.css', read('src/evidence_lab/lab.css'));
    write('assets/evidence-lab.js', read('src/evidence_lab/lab.js'));
    /* r39b (owner: "the evidence lab may deserve a special site"): the On-the-ground records join the existing Lab page */
    const GROUND_LAB = `<section class="card" id="on-the-ground"><h2 class="nz-cellhead">On the ground: real places behind the scores</h2><p>A ranking is only as good as what it can see. This part of the Lab checks every place against real things on the ground, named and linked to their source, so you can see why a place scores as it does and judge it yourself.</p></section>
<section class="card"><h2 class="nz-cellhead">What it records</h2><ul class="ev-list">
<li><b>Industry where it really is.</b> Working industrial sites (an operator, a workforce or a product on record; heritage buildings and closed works left out) and large employers' head offices, with their industry, staff, opening year and closing year. An industry cluster near a place counts for the business profiles of that industry; recent openings and closures show where an industry is building and where it is cutting back.</li>
<li><b>International schools and kindergartens.</b> International, foreign-curriculum and Montessori schools within 10 km, for expat, family and high-net-worth profiles.</li>
<li><b>Hospitals.</b> Within 15 km, with operator and emergency department where recorded, for retirees, healthcare-first households and private clinics.</li>
<li><b>Coworking spaces.</b> Within 10 km, for remote workers and young professionals.</li>
<li><b>Luxury-house stores.</b> Stores of the leading luxury houses within 3 km, mapped by OpenStreetMap contributors.</li>
<li><b>Embassies and consulates.</b> Within 20 km, for international households and head offices.</li></ul></section>
<section class="card"><h2 class="nz-cellhead">Where it comes from</h2><p>Only open records, never typed in by hand: Wikidata (CC0), OpenStreetMap (© OpenStreetMap contributors, ODbL; the records taken from it, in the files under /data/ev/, stay available under the ODbL 1.0), the Eurofound European Restructuring Monitor, official staff counts per municipality where a statistics office publishes them (France: Urssaf; Germany: Regionalstatistik; the United States: County Business Patterns). The records are collected once a year in one bounded run and kept as yearly snapshots, so changes over time become visible.</p></section>
<section class="card"><h2 class="nz-cellhead">How it enters the rankings</h2><p>Each record type is one criterion with a modest weight in the profiles it matters to, scored within each country so a place is compared with its own neighbours. The first few records count most: a second international school matters more than a twentieth. Where no record exists the criterion is left out for that place and the other criteria carry the score; it is never guessed. Every place page lists the records behind its score in the section <b>On the ground</b>, nearest first, each with a link to its source, and the nearest ones appear as pins on the map.</p><p>A missing record means none is mapped yet, not that none exists. If you know a plant, school or hospital that is missing, adding it to OpenStreetMap or Wikidata brings it into the next yearly snapshot.</p><p><a class="btn" href="/#/explore">Open the ranking map</a> <a class="btn btn-ghost" href="/method/">How the scores work</a></p></section>`;
    page({p:'/evidence-lab/', title:'Evidence Lab: inspect ranking evidence | Nestlyzer',
      desc:'Inspect raw context, geographic support, input overlap and missing evidence for every Nestlyzer country and public profile. Diagnostics are not independent validation.',
      body:require('./evidence_lab_page.cjs').render(LAB).replace('</header>', () => '</header>' + OCX.html) + GROUND_LAB, crumbs:[['Home','/'],['Method','/method/'],['Evidence Lab','/evidence-lab/']]});
    write('evidence-lab/index.html', read('evidence-lab/index.html').replace(SITE_NOTE, '<details class="elab-info"><summary>General information, not individual advice</summary>'+SITE_NOTE+'</details>'));
  }
  worldPage({ ROOT, topojson, meta, esc, fmtInt, flagImg, PICON, appLink, page, VERSION, countryPath, pageOf: (id) => PAGES[id] || null });
  policyPages({ ROOT, esc, fmtInt, flagImg, page, countries, mega: megaZones({ SH, RANK, PAGES }) });
}
function legalPage() {
  const body = `<h1>Imprint and policies</h1><p class="lede">Last updated: 11 October 2026</p><div class="prose">
<nav class="toc" aria-label="On this page"><a href="#imprint">Imprint</a> · <a href="#privacy">Privacy policy</a> · <a href="#cookies">Cookies and consent</a> · <a href="#terms">Terms of use</a> · <a href="#advertising">Advertising</a> · <a href="#disclaimer">Disclaimer</a> · <a href="#report">Report a problem</a> · <a href="#accessibility">Accessibility</a> · <a href="#copyright">Sources and licences</a></nav>

<h2 id="imprint">Imprint</h2>
<p>Operator and responsible for content:<br>Torsten Sauter<br>Alte Landstrasse 77<br>8706 Meilen<br>Switzerland<br>Email: <a href="mailto:info@nestlyzer.com">info@nestlyzer.com</a></p>
<p>Nestlyzer.com is a privately operated information website. It is not a public authority and does not sell goods or services to visitors.</p>

<h2 id="privacy">Privacy policy</h2>
<p>This policy explains which personal data are processed when you use nestlyzer.com, for what purpose, on what legal basis and with whom they are shared. It follows the Swiss Federal Act on Data Protection (FADP), for visitors in the European Economic Area the EU General Data Protection Regulation (GDPR), and for visitors in the United Kingdom the UK GDPR.</p>

<h3>1. Controller</h3>
<p>Torsten Sauter, Alte Landstrasse 77, 8706 Meilen, Switzerland, <a href="mailto:info@nestlyzer.com">info@nestlyzer.com</a>. Write to this address for any privacy request.</p>

<h3>2. No account, no form, nothing stored on our side unless you email us</h3>
<p>Nestlyzer has no user accounts, no contact forms and no database of visitors. Your profile choice, filters, shortlist, guided-profile answers, theme and privacy choice are saved only in your own browser (local storage) so that the site remembers them. They are never sent to us. You can delete them at any time by clearing this site's data in your browser.</p>
<p>If you email us, for example through “Report a problem with this place” (it opens your own email program with the place, the search and the page link filled in, and sends nothing by itself), we receive your email address and your message. We use them only to answer you and to correct the data, never for marketing, and we never sell or pass on email addresses. We delete the message once the matter is closed, at the latest after 12 months. Legal basis: our legitimate interest in correct data and in answering you (GDPR Art. 6(1)(f); Swiss FADP Art. 31).</p>

<h3>3. Hosting</h3>
<p>The site is hosted on GitHub Pages, a service of GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. When you open a page, your browser sends technical data to GitHub, including your IP address, the page requested, date and time, and browser type. GitHub uses these data to deliver the site and to keep it secure and may keep them in server logs. Legal basis: our legitimate interest in a reliable and secure website (Art. 6(1)(f) GDPR). See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener">GitHub Privacy Statement</a>.</p>

<h3>4. Content loaded from other services</h3>
<p>To show maps, photos and local context, your browser loads content directly from the following services. They receive your IP address and the technical request data needed to deliver the content. Legal basis: our legitimate interest in showing maps and public information about places (Art. 6(1)(f) GDPR).</p>
<ul>
<li>Map tiles: OpenFreeMap (<a href="https://openfreemap.org" rel="noopener">openfreemap.org</a>), a free, independently run map service based on OpenStreetMap data.</li>
<li>Place descriptions, photos, coats of arms and official contact details: Wikipedia, Wikidata and Wikimedia Commons, operated by the Wikimedia Foundation, Inc., USA (<a href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy" rel="noopener">privacy policy</a>).</li>
<li>Nearby sights and the count of everyday places (schools, shops, doctors and similar) around a municipality: the OpenStreetMap Overpass API at overpass-api.de, operated in Germany.</li>
<li>Regional and national statistics (for example economic output, income, unemployment, age structure, foreign citizens, education, life expectancy, doctors and reported neighbourhood crime): the Eurostat dissemination API of the European Commission, Luxembourg.</li>
<li>Earthquakes recorded near a place, only when you open “All data” or show all data in a comparison: the earthquake catalogue of the US Geological Survey, USA.</li>
<li>Monthly weather averages: NASA POWER, a service of the US National Aeronautics and Space Administration, USA.</li>
<li>The outline of a place on its card: OpenStreetMap via the Overpass API (overpass-api.de, Germany), only when you open a place card.</li>
</ul>
<p>Fonts, icons and the map software are hosted on nestlyzer.com itself. No fonts are loaded from Google.</p>

${!ANALYTICS ? `<h3>5. No analytics</h3>
<p>Nestlyzer does not use Google Analytics or any other analytics, statistics or tracking service. We do not count or follow visitors.</p>

` : `<h3>5. Analytics (Google Analytics 4), only with your consent</h3>
<p>With your consent we use Google Analytics 4 to understand how the site is used, for example which countries and pages are popular, so that we can improve it. Provider for visitors in Europe: Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland; data may also be processed by Google LLC, 1600 Amphitheatre Parkway, Mountain View, CA 94043, USA. Google Analytics sets cookies (for example <code>_ga</code> and <code>_ga_*</code>, stored for up to two years) and processes usage data such as pages viewed, approximate location, device and browser. Google Analytics 4 does not store IP addresses. Your profile, filters and shortlist are not sent to Google Analytics; only the page path is recorded.</p>
<p>Google Analytics is loaded only after you agree. Without your consent it is not loaded, sets no cookies and sends nothing. Google signals and ad personalisation are switched off, so your visit is not linked to advertising profiles. Google acts as our processor for Analytics. Legal basis: your consent (Art. 6(1)(a) GDPR), which you can withdraw at any time under “Privacy settings”. More: <a href="https://policies.google.com/privacy" rel="noopener">Google Privacy Policy</a>, <a href="https://business.safety.google/privacy/" rel="noopener">Google business data responsibility</a>.</p>

`}<h3>6. Advertising (Google AdSense)</h3>
<p>Nestlyzer is free and financed by advertising from Google AdSense, a service of Google Ireland Limited (address above) and Google LLC, USA.</p>
${PRIVACY_STRICT ? '<p>Google asks every AdSense site to publish the following notes. They describe personalised advertising in general; Nestlyzer requests only non-personalised ads.</p>' : ''}
<ul>
<li>Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites.</li>
<li>Google's use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the internet.</li>
<li>You can opt out of personalised advertising in Google's <a href="https://myadcenter.google.com/" rel="noopener">My Ad Center</a> (ad settings). You can also opt out of some third-party vendors' use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/" rel="noopener">aboutads.info</a> or, in Europe, <a href="https://www.youronlinechoices.eu/" rel="noopener">youronlinechoices.eu</a>.</li>
<li>The third-party vendors and ad networks that may serve ads on this site are listed in ${PRIVACY_STRICT ? '' : 'the consent dialog and in '}<a href="https://support.google.com/admanager/answer/9012903" rel="noopener">Google's list of ad technology providers</a>.</li>
</ul>
<p>${PRIVACY_STRICT ? 'Ads on Nestlyzer are never personalised, and the ad service is not even loaded until you press “Accept all”. With “Only necessary”, your browser does not contact Google at all.' : 'Personalised ads are shown only with your consent.'} Advertising cookies (also those for non-personalised ads, which use cookies to limit how often an ad is shown and to prevent fraud) are set only with your consent. ${PRIVACY_STRICT ? 'Without your consent the ad service is not loaded at all, so no ads are shown and Google receives nothing from your visit.' : 'Without consent, Google can show only limited ads:'}${PRIVACY_STRICT ? '' : `  no cookies or other local storage are used for advertising, but Google still processes technical data (such as IP address and the page address) to deliver the ad, count it and prevent fraud. The AdSense script itself loads on every content page, with all consent signals set to "denied" until you choose, so that Google can show its consent dialog.`} For AdSense, Google is an independent controller. Legal basis: your consent (Art. 6(1)(a) GDPR) for ${PRIVACY_STRICT ? 'loading the ad service and its cookies.' : 'advertising cookies and personalised ads;'} ${PRIVACY_STRICT ? '' : 'our legitimate interest in financing the site (Art. 6(1)(f) GDPR) for limited ads.'} How Google uses data from sites that use its services: <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">policies.google.com/technologies/partner-sites</a>. Google's advertising cookies: <a href="https://business.safety.google/adscookies/" rel="noopener">business.safety.google/adscookies</a>.</p>

<h3>7. Transfers outside Switzerland and the EEA</h3>
<p>GitHub and Google may process data in the USA. GitHub, Inc. and Google LLC are certified under the EU-US Data Privacy Framework, its UK Extension and the Swiss-US Data Privacy Framework, which the European Commission, the UK government and the Swiss Federal Council recognise as providing an adequate level of data protection for certified companies. Wikipedia, Wikidata and Wikimedia Commons content is requested by your browser directly from the Wikimedia Foundation, whose servers may be in the USA; the Wikimedia Foundation is not certified under that framework, so the USA may not offer the same level of protection for these requests. The same applies to weather averages requested from NASA POWER and earthquake records requested from the US Geological Survey, both US government services. These requests name only the places the app is showing (the open place and the top picks on screen, by name, Wikidata number or coordinates), never anything about you, but each service sees your IP address. They start when the map or a place is shown, and you can switch them off: <button class="btn btn-sm" type="button" data-extoggle>Live content: on</button> (photos, nearby places, weather, everyday-life counts, regional statistics and earthquake records are then not loaded). Nestlyzer sends no data of its own to these services.</p>
<h3>8. Representative in the EU and the UK</h3>
<p>${EU_REP ? `For visitors in the European Union, our representative under Art. 27 GDPR is: ${EU_REP}. ` : ''}${UK_REP ? `For visitors in the United Kingdom, our representative under Art. 27 UK GDPR is: ${UK_REP}. ` : ''}${EU_REP || UK_REP ? 'You can contact the representative instead of the controller about anything in this policy.' : 'Visitors in the European Union and the United Kingdom can send every data protection request directly to the controller at the address above, in English, German or French. We answer within one month.'}</p>

<h3>9. How long data are kept</h3>
<p>Data in your browser stay until you delete them or change your choice. ${!ANALYTICS ? '' : 'Google Analytics keeps event-level data for the retention period set in our account (at most 14 months) and then deletes them automatically. '}Hosting logs and data processed by Google AdSense are kept by GitHub and Google according to their own policies linked above.</p>

<h3>10. Your rights</h3>
<p>You have the right to information about your data, to correction, deletion and restriction of processing, to object to processing based on legitimate interest, to data portability and to withdraw your consent at any time with effect for the future. To exercise these rights, write to the controller. You may also complain to a data protection authority: in Switzerland the Federal Data Protection and Information Commissioner (FDPIC, <a href="https://www.edoeb.admin.ch" rel="noopener">edoeb.admin.ch</a>); in the EEA the authority of your country of residence or work; in the United Kingdom the Information Commissioner's Office (ICO, <a href="https://ico.org.uk" rel="noopener">ico.org.uk</a>).</p>

<h3>11. Other points</h3>
<p>Using Nestlyzer does not require you to provide any personal data. Nestlyzer ranks places, not people: no decisions about you are made by automated means. The short texts about each place (“Why #1”, the good, the not-so-good and so on) are written automatically by fixed rules from the published data; no visitor data and no AI service are involved. The site is not directed at children under 16. We may update this policy when the site or the law changes; the date at the top shows the current version.</p>

<h2 id="cookies">Cookies and consent</h2>
${PRIVACY_STRICT ? `<p>When you first visit, Nestlyzer's own banner asks whether ${ANALYTICS ? 'visit statistics and ' : ''}the ad service may load, with two equal buttons. Until you press “Accept all”, no Google script is loaded and no cookie is set. With “Only necessary”, that stays so.${ANALYTICS ? ' “Accept all” allows both visit statistics (Google Analytics) and non-personalised ads.' : ' Nestlyzer uses no analytics.'}</p>` : `<p>When you first visit, you choose whether to allow analytics and advertising cookies. Where Google's consent dialog is shown (Google Privacy &amp; Messaging, a consent platform certified under the IAB Transparency and Consent Framework, used for the European Economic Area, the United Kingdom and Switzerland), you make the choice there and can decide per purpose and per vendor. Otherwise Nestlyzer's own banner asks, with two equal buttons. Until you choose, no Google cookies are set and Google Analytics is not loaded. The advertising script does load, with every consent signal set to "denied", so that Google can show its consent dialog and, if you decline, only limited ads without cookies.</p>`}
<p><button class="btn" type="button" data-privacy>Change privacy settings</button></p>
<table class="tbl"><thead><tr><th>Name</th><th>Set by</th><th>Purpose</th><th>Duration</th><th>Needs consent</th></tr></thead><tbody>
<tr><td>nz:theme, nz:saved, nz:cmp, nz:bizsaved, nz:bizcmp, nz:home, nz:builder, nz:custom, nz:scenarios, nz:lasthome, nz:lastbiz, nz:toporder, nz:biztoporder, nz:img, nz:toured, nz:gamebest, nz:ext; on the Business page nz-business-brief-v1</td><td>Nestlyzer (local storage)</td><td>Remember theme, your household and business shortlists (with notes, statuses and order) and the places ticked to compare, your home place, guided profile, saved What-if scenarios, the last profiles you used, loaded images, whether you saw the tour, your best game streak, whether live content is switched on, and a company brief you chose to save. Nothing of this is sent to Nestlyzer or anyone else; \"Your saved data\" in Tools downloads, restores or deletes it.</td><td>Until you delete them</td><td>No</td></tr>
<tr><td>nz:consent2</td><td>Nestlyzer (local storage)</td><td>Remember your privacy choice</td><td>Until you delete it</td><td>No</td></tr>
${PRIVACY_STRICT ? '' : '<tr><td>FCCDCF, FCNEC</td><td>Google consent dialog</td><td>Store your consent choice</td><td>Up to 13 months</td><td>No</td></tr>'}
${!ANALYTICS ? '' : '<tr><td>_ga, _ga_*</td><td>Google Analytics</td><td>Distinguish visitors and sessions for statistics</td><td>Up to 2 years</td><td>Yes</td></tr>'}
<tr><td>__gads, __gpi, __eoi, IDE and others</td><td>Google AdSense and ad partners</td><td>${PRIVACY_STRICT ? 'Show and measure non-personalised ads; limit how often an ad is shown; prevent fraud' : 'Show, personalise and measure ads; limit how often an ad is shown'}</td><td>Up to 13 months</td><td>Yes</td></tr>
</tbody></table>

<h2 id="terms">Terms of use</h2>
<p>By using nestlyzer.com you accept these terms. They are short because the service is simple: it is free, needs no account and sells nothing.</p>
<ol>
<li><b>What Nestlyzer is.</b> A free information service that ranks places using public statistics and Nestlyzer's own scoring model with fixed standard profiles. Rankings are opinions computed by that model, not facts about any place and not advice.</li>
<li><b>What you may do.</b> Read the site, link to it and quote individual results (for example a place's rank or score, or a short extract of a ranking) in personal, journalistic, academic and professional work, with the credit "Source: Nestlyzer (nestlyzer.com)" and a link to the page. The CSV files on ranking pages may be used for the same purposes on the same terms. You may also show the free <a href="/embed/">Nestlyzer widgets</a> on your own website, unchanged and with the credit link that comes with the code; we may change or withdraw a widget at any time.</li>
<li><b>What needs our written permission.</b> (a) Extracting rankings, scores, place pages or data systematically or in bulk, by scraping, crawling, scripts or by hand, including repeated extraction of small parts; (b) republishing, selling, licensing or building our rankings, scores or compilations into another product, service, app or database; (c) using our content to build or train machine-learning or AI models or a competing service; (d) reverse engineering or reconstructing the scoring model, weights, thresholds, profiles or code from the site, its files or downloads; (e) framing the site other than through the widgets offered on /embed/, or removing credits and notices; (f) interfering with its operation.</li>
<li><b>Our rights.</b> The site and its content belong to the operator: the scoring model, profiles, rankings, scores, charts, texts, design, icons and code, and the selection and arrangement of the data (© 2026 Torsten Sauter, all rights reserved). They are protected by Swiss copyright law, including the protection of collections (Art. 4 of the Swiss Copyright Act), by the Swiss Unfair Competition Act, which prohibits taking over another's market-ready work result by technical reproduction without reasonable effort of one's own (Art. 5 lit. c UWG), and by comparable copyright, database and unfair-competition laws elsewhere where they apply. "Nestlyzer" and its logo identify this service; do not use them in a way that suggests our endorsement. Using the site grants no rights beyond these terms. Statistics, maps, photos and texts from third parties remain under their own licences and are credited where shown.</li>
<li><b>Text and data mining.</b> We expressly reserve all rights to text and data mining, including under Art. 4(3) of EU Directive 2019/790 and comparable laws. The reservation is also given in machine-readable form in <a href="/robots.txt">robots.txt</a>. Search engines may index the site to show it in search results.</li>
<li><b>Enforcement.</b> We watch how our content is used. Breaches of these terms may lead to blocking, removal requests and legal claims, including for injunction, damages and the surrender of profits.</li>
<li><b>No warranty.</b> The site is provided as it is. We do not guarantee that it is available at all times, error-free, complete or up to date.</li>
<li><b>Liability.</b> To the extent permitted by applicable law, any liability of the operator for damage arising from the use or unavailability of nestlyzer.com, from reliance on its content or from decisions taken on its basis is excluded, including liability for indirect or consequential damage, lost profit and data loss, and for the content of linked websites. This does not limit liability for intent or gross negligence (Art. 100 of the Swiss Code of Obligations), liability for injury to life, body or health, or any other liability and consumer right that cannot be excluded under mandatory law, including the law of your country of residence. Nothing in these terms excludes liability further than the applicable law allows.</li>
<li><b>Free service.</b> The site is free of charge and offered without any commitment to provide it, to keep it available or to keep any content.</li>
<li><b>Changes.</b> We may change the site and these terms at any time. The version on this page applies.</li>
<li><b>Law and jurisdiction.</b> Swiss law applies, excluding conflict-of-law rules. The place of jurisdiction is Meilen, Switzerland, unless mandatory law gives you the right to sue or be sued at your place of residence.</li>
</ol>

<h2 id="advertising">Advertising policy</h2>
<p>Ads are shown by Google AdSense and labelled as advertising. Ads and sponsorships never influence scores, rankings, confidence values, map colours, factor weights or editorial text. Sponsorship enquiries are handled by email only; any sponsored content would be clearly labelled as such. Nestlyzer does not use affiliate links.</p>

<h2 id="disclaimer">Disclaimer: general information, no individual advice</h2>
<p><b>Nestlyzer publishes general location information and statistical comparisons. It does not give individual advice of any kind.</b> In particular it is not tax advice, legal advice, financial or investment advice, immigration or residence advice, real-estate, medical or insurance advice, and it does not represent anyone before an authority.</p>
<ul>
<li><b>Fixed standard profiles.</b> Every ranking is computed for a published standard profile (for example "young family" or "logistics hub") with fixed weights. Nestlyzer never asks for and never considers your income, wealth, nationality, family situation, health or business plans. A result is therefore never a statement about your own case.</li>
<li><b>No entitlement or eligibility.</b> Information about taxes, tax rates, incentives, subsidies, special zones, trade agreements, schools, residence or citizenship describes published general rules or standard cases. It does not confirm that you, your family or your company qualify, how much you would pay or receive, or that a permit, payment, place or approval is available.</li>
<li><b>Tax figures are standard cases.</b> Where taxes are shown, they are the published burden of a defined standard case in a stated year, for comparison between places. They are not your tax bill and not a tax plan. Tax law changes; the year is shown next to each figure.</li>
<li><b>Model results, not recommendations.</b> Scores and rankings are the output of a documented method applied to public data (see the <a href="/method/">method page</a>). They are not personal recommendations, official assessments, ratings by any authority, forecasts or guarantees.</li>
<li><b>Data limits.</b> Public statistics can be incomplete, out of date, estimated or wrong, and different countries measure differently. Places marked "Thin evidence" rest mainly on estimates. The source and reference period are shown with each figure.</li>
<li><b>Check before acting.</b> Before any decision about moving, buying, renting, investing, founding or relocating a company, applying for a programme or a permit, check the current rules and your own situation with the competent authority or a qualified, licensed adviser.</li>
<li><b>No adviser relationship.</b> Using the site, contacting us or reporting an error creates no advisory, agency or contractual relationship beyond these terms.</li>
<li><b>Links.</b> Links to other websites and official sources are provided for information; their operators are responsible for their content.</li>
</ul>

<h2 id="report">Report a problem or a rights issue</h2>
<p>If a place is described wrongly, a photo infringes your rights, personal data appear that should not, or anything on the site is unlawful, write to <a href="mailto:info@nestlyzer.com?subject=Nestlyzer%20report">info@nestlyzer.com</a> with the page address and what is wrong. We check every report and remove or correct content promptly, usually within a few days. Photos and texts from Wikimedia Commons, Wikipedia and Wikidata can also be corrected at their source.</p>

<h2 id="accessibility">Accessibility</h2>
<p>Nestlyzer aims to be usable by everyone: it works with a keyboard (<kbd>/</kbd> opens search, <kbd>Esc</kbd> closes panels), supports screen readers with labelled controls, respects reduced-motion settings, offers a dark theme and scales with your browser's text size. The map itself is visual; every ranking it shows is also available as a list. If something is hard to use for you, tell us at the address above.</p>

<h2 id="copyright">Sources and licences</h2>
<p>Statistics come from official public sources, listed with their licences on the <a href="/method/#sources">method page</a>. Map data © OpenStreetMap contributors (ODbL). Boundaries © EuroGeographics and Swiss Federal Office of Topography where stated. Places outside Europe: <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0); regions outside Europe and other geography: Natural Earth (public domain); airports: OurAirports (public domain). Photos and texts from Wikimedia projects remain under their own licences, credited where shown. Coats of arms are shown only when their file on Wikimedia Commons is public domain or under CC0, CC BY or CC BY-SA; the author and licence appear on the image and link to the file page. Coats of arms are official insignia: their use for other purposes may be restricted by national law regardless of copyright. Nestlyzer's scoring model, rankings, scores, charts, texts, design and code © 2026 Torsten Sauter, all rights reserved; results may be cited with credit under the <a href="/legal/#terms">terms of use</a>. For corrections to place data or contact details, write to the email address above.</p>
</div>`;
  page({ p: '/legal/', title: 'Imprint, privacy policy and cookies | Nestlyzer', desc: 'Operator, privacy policy, cookies and consent, advertising policy, disclaimer and licences for Nestlyzer.com.', body, crumbs: [['Home', '/'], ['Imprint and policies', '/legal/']] });
}

// ------------------------------------------------------------------ hero map (Switzerland, young family, SVG)
function heroSvg() {
  let t = JSON.parse(read('data/geo/ch.topo.json'));
  if (!OFFLINE_BUILD) { const simp = require('topojson-simplify'); t = simp.presimplify(t); t = simp.simplify(t, simp.quantile(t, 0.35)); }
  const ramp = ['#E7ECF1', '#C5E4D2', '#86C9A2', '#35A6A3', '#1E6FD9', '#0B2E5C'];
  const col = (v) => !Number.isFinite(v) ? '#EEF1EC' : v >= 85 ? ramp[5] : v >= 72 ? ramp[4] : v >= 60 ? ramp[3] : v >= 48 ? ramp[2] : v >= 34 ? ramp[1] : ramp[0];
  const k = Math.cos(46.8 * Math.PI / 180), x0 = 5.95, y0 = 47.81, S = 1000 / ((10.5 - 5.95) * k);
  const P = ([lon, lat]) => [Math.round((lon - x0) * k * S), Math.round((y0 - lat) * S)];
  const ring = (r) => { let out = [], last = null; for (const c of r) { const p = P(c); if (!last || p[0] !== last[0] || p[1] !== last[1]) out.push(p); last = p; } return out.length > 2 ? 'M' + out.map((p) => p.join(' ')).join('L') + 'Z' : ''; };
  const geomPath = (g) => !g ? '' : (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly) => poly.map(ring).join('')).join('');
  const byCol = {};
  for (const g of t.objects.municipalities.geometries) { const r = SH.CH.recs.find((x) => x.oid === String(g.id)); if (!r) continue; const c = col(engine.surface(r, 'young_family', 'score', 'CH')); (byCol[c] ||= []).push(g); }
  const fills = Object.entries(byCol).map(([c, gs]) => `<path fill="${c}" d="${geomPath(topojson.merge(t, gs))}"/>`).join('');
  const mesh = geomPathLines(topojson.mesh(t, t.objects.municipalities, (a, b) => a !== b));
  function geomPathLines(m) { return m.coordinates.map((line) => { const pts = line.map(P); return 'M' + pts.map((p) => p.join(' ')).join('L'); }).join(''); }
  const cant = geomPathLines(topojson.mesh(t, t.objects.cantons, (a, b) => a !== b));
  const lakes = topojson.feature(t, t.objects.lakes);
  const H = Math.round((47.81 - 45.81) * S);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${H}" role="img" aria-label="Switzerland municipalities coloured by young-family fit">${fills}<path fill="none" stroke="#fff" stroke-width="1.6" d="${cant}"/><path fill="#B9D8EE" d="${lakes.features.map((f) => geomPath(f.geometry)).join('')}"/></svg>`;
  write('assets/hero-ch.svg', svg);
  return { kb: Math.round(svg.length / 1024), ramp };
}

// ------------------------------------------------------------------ landing (index)
function landing() {
  const totalN = countries.reduce((a, c) => a + c.n, 0), totalPop = countries.reduce((a, c) => a + c.pop, 0);
  const IDENTITY = IDENTITY_FN(fmtInt(totalN), countries.length);
  // one manifest for every count the site and the README state (NZ-GLOBAL-036)
  const manifest = { version: VERSION, places_ranked: totalN, countries: countries.length, residents: totalPop, official_measures: meta.factors.filter((f) => f.v28).length,
    all_measures: meta.factors.length, household_profiles: (meta.config.order || []).length, business_profiles: (meta.config.bizOrder || []).length,
    by_depth: countries.reduce((a, c) => { const k = DEPTH_CLS(c); a[k] = (a[k] || 0) + 1; return a; }, {}) };
  fs.writeFileSync(path.join(ROOT, 'docs', 'manifest.json'), JSON.stringify(manifest, null, 1));
  try { const rp = path.join(ROOT, 'README.md'), rm = fs.readFileSync(rp, 'utf8'), line = `<!-- counts -->Nestlyzer ranks ${fmtInt(totalN)} places in ${countries.length} countries for households and businesses: ${manifest.household_profiles} household profiles, ${manifest.business_profiles} business profiles and ${manifest.official_measures} official measures, each with its source (version ${VERSION}, counts from docs/manifest.json).<!-- /counts -->`;
    fs.writeFileSync(rp, /<!-- counts -->[\s\S]*?<!-- \/counts -->/.test(rm) ? rm.replace(/<!-- counts -->[\s\S]*?<!-- \/counts -->/, line) : rm); } catch (e) {}
  const nf = meta.factors.filter((f) => f.score_role === 'scored').length;
  const who = WHO8;
  const faq = [
    ['How does Nestlyzer decide where I should live?', 'You pick who is moving, for example a young family or a retired couple. Each profile weights categories such as costs, safety, family, jobs, mobility and environment. Nestlyzer scores every municipality in the country you choose and ranks them. Every weight and source is listed on the methodology page.'],
    ['Which countries are covered?', `${countries.length} countries (${countries.filter((c) => !NON_EU_CC.has(c.cc)).length} in Europe, plus ${countries.filter((c) => NON_EU_CC.has(c.cc)).map((c) => c.name).join(', ')}), with ${fmtInt(totalN)} places in all. How deep the data goes differs by country: the most inputs measured at the place itself, per place, are in ${(() => { const t = EVD.filter((e) => e.places >= 200).map((e) => Object.assign({ lc: e.perPlace * e.local / 100 }, e)).sort((x, y) => y.lc - x.lc).slice(0, 5); return t.map((e) => e.name + ' (about ' + Math.round(e.lc) + ')').join(', '); })()}; elsewhere fewer inputs are local and more come from district, regional or national figures. The method page has the full table, country by country, under Evidence depth.`],
    ['Is it free and do I need an account?', 'It is free and there is no account. Your shortlist and custom profile stay in your browser.'],
    ['Can I build my own profile?', 'Yes. Answer a few short questions about household, budget, daily anchor, mobility, tax sensitivity, climate, language and target countries, then fine-tune the weights. Nestlyzer shows which standard profiles are closest to yours.'],
    ['Is this financial, tax or legal advice?', 'No. Nestlyzer is a decision aid built on public statistics. Check taxes, permits, schools, healthcare and housing with the responsible authority or a qualified adviser.'],
    ['Where does the data come from?', `${Object.keys(meta.sources || {}).length} public sources, each listed with its licence on the Method page: national statistics offices (among them the Swiss FSO and Tax Administration, Statistics Austria, Destatis, INSEE, ISTAT, INE, CBS, the US Census Bureau and Statistics Japan), Eurostat, the World Bank, the ECB, OpenStreetMap, Natural Earth, OurAirports and Wikidata. Photos and descriptions come from Wikimedia projects and never affect scores.`],
  ];
  const CH = RANK.CH && RANK.CH.young_family ? RANK.CH.young_family.list.slice(0, 5) : [];
  const html = `<section class="cine" id="cine" aria-labelledby="cine-h">
<canvas id="cine-a" class="cine-layer" aria-hidden="true"></canvas><canvas id="cine-b" class="cine-biz-globe" aria-hidden="true"></canvas><div class="cine-vignette" aria-hidden="true"></div>
<div class="cine-inner"><div class="cine-copy">
<div class="hmode" role="group" aria-label="What are you looking for?"><button type="button" data-hmode="home" aria-pressed="true">${ico('mode_home', 17)}Places to live</button><button type="button" data-hmode="biz" aria-pressed="false">${ico('mode_biz', 17)}Business locations</button><a class="hmode-ins" href="/insights/">${ico('ui_chart', 17)}Insights and records</a></div>
<h1 id="cine-h" data-h-home="Where to&lt;br&gt;settle best?" data-h-biz="Where should your&lt;br&gt;business settle?">Where to<br>settle best?</h1>
<p class="cine-lede cine-lede-biz" hidden>A location comparison engine for your business. Compare workforce, premises, infrastructure and operating conditions. Inspect the sources, gaps and site checks behind each result.</p><p class="cine-lede cine-lede-home">Like a property search, but for whole places. Compare where to live across ${countries.length} countries by costs, services and the priorities that matter to you. See each place's strengths, trade-offs and evidence.</p><p class="cine-why cine-why-home"><span class="cw-what"><b>What we do:</b> we compare more than ${fmtInt(Math.floor(FACTS.places / 10000) * 10000)} towns and cities in more than ${Math.floor(FACTS.countries / 10) * 10} countries for the way you want to live. </span><b>Why you will love it:</b> it finds places you would never have thought of, and shows you exactly why they fit.</p><p class="cine-why cine-why-biz" hidden><span class="cw-what"><b>What we do:</b> we check more than ${fmtInt(Math.floor(FACTS.places / 10000) * 10000)} locations in more than ${Math.floor(FACTS.countries / 10) * 10} countries against what your site needs. </span><b>Why you will love it:</b> your shortlist comes with the figures and sources to back every choice.</p>
<div class="cine-card"><div class="first-steps" id="first-steps" hidden><p class="fs-h">New here? Three steps:</p><ol><li data-fs="1"><b>Choose who is moving</b> below, or what your business site is for.</li><li data-fs="2"><b>Pick a country</b>, or search all countries at once.</li><li data-fs="3"><b>Press &ldquo;Show my places&rdquo;</b>, then tap any place to see why it ranks where it does.</li></ol><button type="button" class="fs-skip" data-fs-close aria-label="Skip the guide">Skip</button></div><p class="cine-standard">(Standard profiles below. You can customise your search.)</p><p class="cine-q" data-q-home="Who is moving?" data-q-biz="What is the site for?">Who is moving?</p><div class="who" role="group" aria-label="Household">${who.map((k, i) => `<button type="button" data-who="${k}" aria-pressed="${i === 0}">${ico(k, 17)}${esc(SHORT[k] || engine.profiles[k].name)}</button>`).join('')}<button type="button" class="more" data-whomore aria-expanded="false" aria-controls="who-more">${ico('ui_users', 17)}<span>More households</span></button><button type="button" class="more" data-start="builder">${ico('self_fit', 17)}Build my own</button><button type="button" class="more" data-start="quick">${ico('ui_users', 17)}Not sure? Five questions</button></div>
<div class="who who-more" id="who-more" role="group" aria-label="More households" hidden></div>
<div class="who who-biz" role="group" aria-label="Business site" hidden>${(() => {
  // 2.12.3: like the household card, the site types companies choose most often come first; every other type sits one
  // click away under "More business types", grouped (nothing removed)
  const top = (cfg.bizTop || []).filter((k) => engine.profiles[k]);
  const chip = (k) => `<button type="button" data-who="${k}" aria-pressed="false" data-ico>${esc(engine.profiles[k].name)}</button>`;
  return top.map(chip).join('') + `<button type="button" class="more" data-bizmore aria-expanded="false" aria-controls="who-biz-more">${ico('ui_list', 17)}<span>More business types</span></button>`
    + `<button type="button" class="more" data-start="builder">Customise this search</button><div class="who-biz-more" id="who-biz-more" hidden></div>`;   // filled on first use from the profile config (start page budget)
})()}</div>
<div class="go"><div class="field"><label for="start-country" class="visually-hidden">Country</label><select class="select" id="start-country">${countryGroupsB().map(([g, cs]) => `<optgroup label="${esc(g)}">${cs.map((c) => `<option value="${c.cc}"${c.cc === 'US' ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select></div><a class="btn btn-sun" href="/#/explore?cc=US&p=young_family" data-start="go" data-go-home="Show my places" data-go-biz="Rank business sites">Show my places</a></div><p class="go-for" id="go-for" aria-live="polite">For: young family</p><p class="wx-entry"><a href="/world/">Or search all countries at once</a></p><p class="biz-entry" hidden><a href="/business/?cc=CH" data-bizlink>Country data, taxes and contacts</a> <span class="muted">for the countries you compare</span></p><p class="nz-note nz-note-s" role="note">General information on standard profiles, not tax, legal, financial or immigration advice. <a href="/legal/#disclaimer">Limits</a></p></div>
</div></div>
<p class="cine-legend" aria-live="polite"><span>Each light is one of ${fmtInt(totalN)} places. The brightest are each country's best fit for a <b id="cine-prof">young family</b>.</span><span class="ramp"><em>weaker fit</em><i style="background:#1b4565"></i><i style="background:#21868f"></i><i style="background:#5cc29c"></i><i style="background:#cde79a"></i><i style="background:#f7cf74"></i><i style="background:#fff4d6"></i><em>best fit</em></span></p>
</section>
<div class="stats"><div>${ico('ui_map', 22)}<b data-count="${totalN}">${fmtInt(totalN)}</b><span>places ranked</span></div><div>${ico('ui_globe', 22)}<b>${countries.length}</b><span>countries, one method</span></div><div>${ico('ui_users', 22)}<b>${PROFN().h} + ${PROFN().b}</b><span>household and business profiles, or build your own</span></div><div>${ico('ui_database', 22)}<b>${totalPop >= 1e9 ? fmt(totalPop / 1e9, 2) + ' billion' : fmt(totalPop / 1e6, 0) + ' million'}</b><span>residents covered by public data</span></div></div>
<p class="nz-identity">${esc(IDENTITY)}</p>
${(() => { const B = JSON.parse(read('data/bizclimate.json')), NJ = JSON.parse(read('data/national.json')), nm = (cc) => countries.find((c) => c.cc === cc).name;
  const cl = (cc) => { let n = 0, d = 0; for (const k of B.keys) { const v = (B.countries[cc].cats || {})[k]; if (Number.isFinite(v)) { n += B.default[k] * v; d += B.default[k]; } } return d ? n / d : -1; };
  const LK = ['jobs', 'affordability', 'safety', 'health', 'environment', 'family', 'foundation', 'mobility'], ll = (cc) => { const v = LK.map((k) => ((NJ.countries[cc] || {}).cats || {})[k]).filter(Number.isFinite); return v.length >= 5 ? v.reduce((a, b) => a + b, 0) / v.length : -1; };
  const crown = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M3 18h18l-1.6-10-4.9 4L12 5l-2.5 7-4.9-4z"/></svg>';
  const pod = (f) => Object.keys(B.countries).filter((cc) => countries.some((c) => c.cc === cc)).sort((a, b) => f(b) - f(a)).slice(0, 3).map((cc, i) => `<span><span class="medal m${i + 1}">${i ? i + 1 : crown}</span>${flagImg(cc, 14)} ${esc(nm(cc))}</span>`).join('');
  const band = (cls, h, lede, f, main, links) => `<section class="band ins-band ${cls}" id="${cls === 'biz-only' ? 'insights-biz' : 'insights'}"${cls === 'biz-only' ? ' hidden' : ''}><div class="ins-band-copy"><h2>${h}</h2><p class="lede">${lede}</p><p class="ins-podium">${pod(f)}</p><p><a class="btn btn-primary" href="/insights/${main[0]}">${main[1]}</a></p></div><div class="ins-band-links">${links.map(([u, t]) => `<a href="/insights/${u}/">${t}</a>`).join('')}</div></section>`;
  return band('home-only', 'Compare places to live', `Costs, safety, health, clean air, jobs and family support in ${countries.length} countries, plus local rents and incomes where published.`, ll, ['quality-of-life/', 'Quality-of-life ranking'], [['cost-of-living', 'Where money goes furthest'], ['safety', 'Safest countries'], ['health-and-longevity', 'Who lives longest'], ['best-places-to-live', 'Best places to live, all countries'], ['family-friendly-countries', 'Family-friendly countries']]).replace('</div></section>', '</div></section>') +   // 2.15.1: global links; the country's own study is added for the selected country
    ((INS_BIZ = band('biz-only', 'Compare business locations', 'Red tape, courts, taxes, credit, power and growth in 54 countries, as charts you can print.', cl, ['business-climate/', 'Business-climate ranking'], [['labour-cost-vs-talent', 'Labour cost against talent'], ['growth-momentum', 'Who speeds up, who slows down'], ['tax-vs-rule-of-law', 'Low tax, firm law'], ['red-tape', 'Days to open a company'], ['best-business-locations', 'Best sites by kind of business']]).replace(' hidden>', '>')), ''); })()}
<section class="band explore-band" aria-labelledby="xb-h"><h2 id="xb-h">More to explore</h2><p class="lede">Beyond the rankings: the parts of Nestlyzer that are worth a rainy evening.</p><div class="xb-grid"><a href="/insights/"><b>Insights</b><span>Charts and explainers on every country we cover, written to be read, not endured.</span></a><a href="/insights/#change"><b>A decade of change</b><span>Who got healthier, richer, cleaner and safer in ten years, and who slipped.</span></a><a href="/districts/"><b>City zones</b><span>Districts of Paris, Berlin, London, Tokyo, New York and more, ranked within each city.</span></a><a href="/immigration/"><b>Immigration routes</b><span>Visas, residence and citizenship routes, country by country.</span></a><a href="/incentives/"><b>Tax regimes and zones</b><span>Flat taxes, non-dom rules, free zones and patent boxes.</span></a><a href="/world/"><b>The world map</b><span>Freeports, special zones and the business globe in one view.</span></a></div></section>
<style>.explore-band .xb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:12px;margin-top:12px}.explore-band .xb-grid a{display:flex;flex-direction:column;gap:6px;padding:16px 18px;border:1px solid var(--line);border-left:4px solid var(--blue);border-radius:14px;background:var(--surface);text-decoration:none;color:var(--ink)}.explore-band .xb-grid a:hover{border-color:var(--blue)}.explore-band b{font-size:1.08rem}.explore-band span{color:var(--ink-2);font-size:.93rem}</style>
${(() => { const d0 = Math.floor(Date.now() / 864e5), m = MAPS[d0 % MAPS.length], h = RM().map(m, 'EU', { w: 760 }); return h ? `<section class="band map-band" aria-labelledby="mapday-h"><div class="td-head"><h2 id="mapday-h">Map of the day</h2><p class="lede">One question, every district of Europe. <a href="/maps/">All maps</a></p></div><style>${read('src/css/r31.css').split('\n').filter((l) => /rmap/.test(l)).join('')}#mapday{max-width:940px}</style><div class="card" id="mapday" data-cur="${m.id}" data-ids="debt,${MAPS.map((x) => x.id).join(',')}">${h}</div>
<script>(function(){try{var e=document.getElementById('mapday'),ids=e.dataset.ids.split(','),id=ids[Math.floor(Date.now()/864e5)%ids.length];if(e.dataset.cur!==id)fetch('/assets/maps/'+id+'.html').then(function(r){return r.ok?r.text():null}).then(function(t){if(t)e.innerHTML=t;});}catch(x){}})();</script></section>` : ''; })()}
<section class="band today-band" id="today" aria-labelledby="today-h"><div class="td-head"><h2 id="today-h">Today on Nestlyzer</h2><p class="lede">A new place and a new chart every day. Come back tomorrow for the next one.</p></div><div class="td-grid"><article class="td-card td-place"><small>Place of the day</small><div class="td-pl">__TODAY_PLACE__</div><div class="td-act"><button class="btn btn-sm" type="button" data-td-next>Show me another place</button></div></article><article class="td-card td-chart"><small>Chart of the day</small><div class="td-ch">__TODAY_CHART__</div></article></div></section>
<style>.today-band .td-head{max-width:68ch}.today-band .td-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px;margin-top:14px;align-items:start}@media (max-width:900px){.today-band .td-grid{grid-template-columns:minmax(0,1fr)}}.today-band .td-card{border:1px solid var(--line);border-radius:16px;padding:18px 20px;background:var(--surface);min-width:0}.today-band small{display:block;font-weight:700;color:var(--amber,#b7791f);margin-bottom:8px}.today-band .td-pl h3{margin:0 0 4px;font-size:1.45rem;line-height:1.15}.today-band .td-pl h3 a{color:var(--ink);text-decoration:none}.today-band .td-pl h3 a:hover{text-decoration:underline}.today-band .td-meta{font-size:.9rem;color:var(--ink-2);margin:0 0 10px}.today-band .td-pl p{margin:0 0 10px;line-height:1.55;max-width:68ch}.today-band .td-act{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:6px}.today-band .td-more{font-weight:650}.today-band .td-ch a.td-t{display:block;text-decoration:none;color:var(--ink)}.today-band .td-ch b{display:block;font-size:1.15rem;line-height:1.25;margin-bottom:4px}.today-band .td-ch span{display:block;color:var(--ink-2);font-size:.95rem;line-height:1.45}.today-band .td-why{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}.today-band .td-why p{margin:0 0 8px;font-size:.95rem;line-height:1.55;color:var(--ink-2)}.today-band .td-why b{display:inline;font-size:inherit;margin:0;color:var(--ink)}.today-band .td-fig{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}.today-band .td-fig svg{width:100%;max-width:420px;height:auto;display:block;margin:0 auto;overflow:visible;pointer-events:none}.td-fig .g{stroke:var(--line,#dde3e8);stroke-width:1}.td-fig .md{stroke:#8a97a6;stroke-dasharray:4 4;stroke-width:1}.td-fig .tk{font-size:11px;fill:var(--ink-3,#6b7785)}.td-fig .ax{font-size:12.5px;font-weight:650;fill:var(--ink,#132238)}.td-fig .tr{fill:none;stroke:#d9822b;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round;opacity:.95}.td-fig .lb{font-size:12px;font-weight:650;fill:var(--ink,#132238);paint-order:stroke;stroke:var(--surface,#fff);stroke-width:3px;stroke-linejoin:round}.td-fig .pt circle{fill:#5f8fc2;opacity:.8}.td-fig .pt.on circle{fill:#d9822b;opacity:1;stroke:#fff;stroke-width:1.2}.td-fig .gd{fill:#2a9c96;opacity:.10}.td-fig .bd{fill:#c0504d;opacity:.07}.td-fig .ql{font-size:12px;font-weight:700;paint-order:stroke;stroke:var(--surface,#fff);stroke-width:3px}.td-fig .ql.qg{fill:#1e7f5c}.td-fig .ql.qb{fill:#b23b3b}.td-fig .p.s{fill:#3b78a5;opacity:.32}</style><script src="/assets/today.js?v=${VERSION}" defer></script>
<section class="band rec-band"><a class="rec-link" href="/insights/records/"><span class="rec-k">New: the Nestlyzer Book of Records</span><b>Biggest, highest, fastest growing, fastest shrinking</b><span>Records from every place we cover, the great metro areas compared, countries that break the pattern and the top business clusters by sector, all in charts with the story behind them.</span><span class="rec-go">Open the records</span></a><nav class="rec-chips" aria-label="Records chapters"><a href="/insights/records/#growth">Growing and shrinking</a><a href="/insights/records/#metros">Metro areas</a><a href="/insights/records/#countries">Country anomalies</a><a href="/insights/records/#clusters">Business clusters</a><a href="/insights/records/#height">Highest and lowest</a><a href="/insights/">All insights</a></nav></section>
<style>.rec-band .rec-link{display:flex;flex-direction:column;gap:8px;padding:22px 24px;border-radius:18px;text-decoration:none;color:#fff;background:linear-gradient(120deg,#1b4565 0%,#21868f 100%)}.rec-band .rec-k{font-size:14px;font-weight:700;opacity:.85}.rec-band b{font-size:clamp(22px,3.2vw,30px);line-height:1.2}.rec-band .rec-link span{max-width:70ch;line-height:1.5}.rec-band .rec-go{font-weight:700;text-decoration:underline}.rec-band .rec-link:hover{filter:brightness(1.07)}.rec-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.rec-chips a{padding:6px 12px;border:1px solid var(--line);border-radius:999px;text-decoration:none;font-weight:600;font-size:.92rem;background:var(--surface)}.rec-chips a:hover{border-color:var(--blue)}</style>
<section class="band"><h2>More than a ranking</h2><p class="lede">Every place comes with the numbers, the photos and the story behind them.</p><div class="ftiles">
<div class="ftile"><span>📸</span><b>Photos from the street</b><p>Openly licensed pictures taken in and around each place, with credits.</p></div>
<div class="ftile"><span>👍</span><b>The good and the not-so-good</b><p>Plain-language highlights, watch-outs and the unusual, written from the data.</p></div>
<div class="ftile"><span>🌦️</span><b>Weather through the year</b><p>Highs, lows and rain by month, plus the climate type.</p></div>
<div class="ftile"><span>🏔️</span><b>Land, water and rails</b><p>Terrain, lakes, rivers, the sea, railway lines, motorways and borders for every municipality.</p></div>
<div class="ftile"><span>♥</span><b>Shortlist and compare</b><p>Save places with notes, tick two or three to see them side by side, and set your home to compare everything against.</p></div>
<div class="ftile"><span>🃏</span><b>Records, look-alikes and a game</b><p>Find the extremes, the places most like yours in other countries, and test yourself.</p></div>
</div></section>
<section class="band home-only"><h2>From “where?” to a shortlist in three moves</h2><ol class="steps"><li>${ico('ui_users', 26)}<h3>Say who is moving</h3><p>Pick one of ${PROFN().h} household profiles or answer a few questions to build your own. Every result shows what drives it, so you always know why a place ranks.</p></li><li>${ico('ui_map', 26)}<h3>Choose where to look</h3><p>A whole country, a region or a single canton or département. Narrow it by size, airport, big-city or sea distance.</p></li><li>${ico('ui_scale', 26)}<h3>Compare and decide</h3><p>Every place gets a scorecard, trends, close alternatives and local context. Save favourites, compare side by side and print a booklet for the visit.</p></li></ol></section>
<section class="band feature home-only" id="feat"><div class="feature-copy"><h2 id="feat-h">Switzerland, down to the last commune</h2><p class="lede" id="feat-l">${fmtInt(countries.find((c) => c.cc === 'CH').n || 0)} municipalities, with about 28 local measures each. This is the young family fit, right now:</p><ol class="rank-list" id="feat-ol">${CH.map((x) => `<li><span class="n">${x.rank}</span><span>${PAGES[x.r.id] ? `<a href="${PAGES[x.r.id]}">${esc(x.r.name)}</a>` : esc(x.r.name)}<br><span class="small muted">${esc(x.r.cantonName)}, ${fmtInt(x.r.popNow)} residents</span></span><span class="chip tone-good"><b>${fmt(x.overall)}</b></span></li>`).join('')}</ol><a class="btn btn-primary" id="feat-a" href="/#/explore?cc=CH&p=young_family">Open Switzerland</a></div><figure class="feature-map" id="feat-fig"><img src="/assets/hero-ch.svg?v=${VERSION}" alt="Swiss municipalities coloured by fit for young families" width="1000" height="652" loading="lazy" decoding="async"><figcaption>Young family fit, municipality by municipality</figcaption></figure></section>
<section class="band home-only" id="profiles"><h2>A profile for every kind of move</h2><p class="small muted" style="margin-top:-6px">For households. Company sites and small businesses have <a href="#business-sites">their own profiles</a>.</p><p class="lede">Each profile is a clear set of priorities. Open one to see its best places across all ${countries.length} countries.</p><div class="tiles">${SHOWN.map((k) => `<a class="tile" href="${profilePath(k)}" style="--tone:${cfg.tones[k] || '#0e7490'}"><span class="ico">${`<i data-pico="${k}"></i>`}</span><span><b>${esc(engine.profiles[k].name)}</b><small>${esc(TILE_BLURB[k] || (engine.profiles[k].intro || '').split('.')[0])}</small></span></a>`).join('')}</div></section>

<section class="band home-only" id="rankings"><h2>World and continental rankings</h2><p class="lede">Places compared across borders: national standing, comparable measures and rank in the country.</p>${rankTiles('young_family', 'towns and cities')}</section>
<div id="biz-extra" class="biz-only" hidden></div>
<section class="band" id="countries"><h2>${countries.length} countries, honest about depth</h2><p class="lede"><span class="depth detailed"></span>Local official data (${countries.filter((c) => DEPTH_CLS(c) === 'detailed').length}) <span class="depth partial" style="margin-left:12px"></span>Regional official data (${countries.filter((c) => DEPTH_CLS(c) === 'partial').length}) <span class="depth foundation" style="margin-left:12px"></span>Regional overview (${countries.filter((c) => DEPTH_CLS(c) === 'foundation').length}). Each country page lists what is measured there.</p><div class="tiles" id="country-tiles"><p class="ctry-links">${countries.map((c) => `<a href="${countryPath(c.cc)}">${esc(c.name)}</a>`).join(' ')}</p></div></section>
<section class="band"><div class="card ad-card"><div style="max-width:62ch"><h2 style="font-size:var(--step-1)">Partner placement <span class="chip" style="margin-left:6px">Advertising</span></h2><p class="small" style="margin:6px 0 0">Paid messages are clearly labelled and stay separate from rankings, scores and editorial place context. <a href="/legal/#advertising">Advertising policy</a></p></div><a class="btn" href="mailto:info@nestlyzer.com?subject=Nestlyzer%20advertising%20inquiry">Contact for sponsorship</a></div></section>
<section class="band faq home-only"><h2>Questions people ask</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section><div style="height:72px"></div>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Nestlyzer', url: SITE + '/', description: IDENTITY, publisher: { '@id': SITE + '/#org' }, potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: SITE + '/?q={search_term_string}' }, 'query-input': 'required name=search_term_string' } },
    { '@context': 'https://schema.org', '@type': 'Organization', '@id': SITE + '/#org', name: 'Nestlyzer', url: SITE + '/', logo: SITE + '/assets/icon-512.png', email: 'info@nestlyzer.com', description: IDENTITY },
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Nestlyzer', url: SITE + '/', applicationCategory: 'ReferenceApplication', operatingSystem: 'Any web browser', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, description: IDENTITY, publisher: { '@id': SITE + '/#org' }, featureList: ['Rank ' + fmtInt(totalN) + ' places in ' + countries.length + ' countries for ' + PROFN().h + ' household and ' + PROFN().b + ' business profiles', 'Source, period and geography shown for every figure', 'No account; saved places stay in the browser'] }];   // 2.13.1: FAQPage markup dropped on the start page (Google shows FAQ results only for government and health sites); the questions stay on the page
  return { html, ld };
}

// ------------------------------------------------------------------ hero point cloud (landing)
function heroBin() {
  const pts = [];
  for (const c of countries) for (const r of SH[c.cc].recs) if (Number.isFinite(r.lat) && Number.isFinite(r.lon) && !r.whole) pts.push(r);
  pts.sort((a, b) => a.population - b.population);
  const P = HERO_PROFILES.length, NB = Math.ceil(P / 2), n = pts.length, buf = Buffer.alloc(4 + n * (2 + 2 + 1 + NB));
  buf.writeUInt32LE(n, 0);
  let o = 4;
  for (const r of pts) { buf.writeUInt16LE(Math.round((r.lon + 180) / 360 * 65535), o); o += 2; }
  for (const r of pts) { buf.writeUInt16LE(Math.round((r.lat + 90) / 180 * 65535), o); o += 2; }
  for (const r of pts) { buf.writeUInt8(Math.max(0, Math.min(255, Math.round(Math.log10(Math.max(r.population, 10)) * 40))), o); o += 1; }
  // Country-relative visual bands; the lookup is not an additional score input.
  const band=HERO_PROFILES.map(()=>new Map());
  for(const c of countries){const full=loadCountry(c.cc).recs,ids=new Set(full.filter(r=>Number.isFinite(r.lat)&&Number.isFinite(r.lon)&&!r.whole).map(r=>r.id));
   HERO_PROFILES.forEach((p,pi)=>{const values=[];for(const r of full){if(!ids.has(r.id))continue;const sr=engine.scoreRaw(r,p,55,r.country);if(!sr||engine.eligibilityFail(r,p,r.country)){band[pi].set(r.id,1);continue;}values.push([r.id,sr.score]);}values.sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]));values.forEach(([id],i)=>band[pi].set(id,Math.max(2,Math.min(15,2+Math.floor(13*(i+0.5)/values.length)))));});
   loadedCountry=null;if(global.gc)global.gc();
  }
  for (const r of pts) {
    for (let k = 0; k < P; k += 2) { buf.writeUInt8((band[k].get(r.id) << 4) | (k + 1 < P ? band[k + 1].get(r.id) : 0), o); o += 1; }
  }
  fs.writeFileSync(path.join(ROOT, 'data/hero.bin'), buf);
  // r16: the same bytes gzipped (GitHub Pages does not compress .bin); the globe inflates it with DecompressionStream, hero.bin stays as fallback
  fs.writeFileSync(path.join(ROOT, 'data/hero.bin.gz'), zlib.gzipSync(buf, { level: 9 }));
  write('data/hero.json', JSON.stringify({ v: VERSION, profiles: HERO_PROFILES, n, bytes: NB, frame: { lon: [-180, 180], lat: [-90, 90] }, layout: 'u32 n | u16 lon[n] | u16 lat[n] | u8 log10(pop)*40 [n] | u8 two 4-bit scores [n*bytes] in profile order; 0 = no value, 1..15 = score bands' }));
  return n;
}


// ------------------------------------------------------------------ Business locations · Beta (separate static page)
/* The supplied Business Beta (build/source/business/, 16 Oct 2026) restyled in a Nestlyzer Business variant: the same
   fonts, logo, header and paper as the residential site, with a teal and copper accent instead of blue and sun yellow.
   Its code and data are kept as supplied; only the theme, the header and the honest counts change: the UK and Sweden
   raw overlays it describes are not part of this build, so their counts are shown as 0. */
function businessPage() {
  const srcP = 'build/source/business/Nestlyzer_Business_Beta_2026-10-16.html';
  let h = read(srcP);
  /* 2.9 repairs to the supplied beta, each asserted so a changed source fails loudly (re-audit 18 Oct 2026):
     NZ-GLOBAL-051 a blank or invalid quantity is unknown or invalid, never zero; NZ-GLOBAL-052 the screen and the brief
     share one annual consumption and the brief records the screen it was made from. */
  const bizPatch = (from, to) => { if (h.split(from).length !== 2) throw new Error('business page patch target not found once: ' + from.slice(0, 60)); h = h.replace(from, to); };
  bizPatch("function num(id,defaultValue=0){const v=Number($(id).value);return Number.isFinite(v)?Math.max(0,v):defaultValue;}",
    "function qty(id){const el=$(id),s=String(el.value).trim();if(s==='')return{v:null,status:'unknown'};const v=Number(s);if(!Number.isFinite(v)||v<0||(el.max!==''&&v>Number(el.max)))return{v:null,status:'invalid'};return{v:v,status:'known'};}" +
    "function num(id,defaultValue=0){const q=qty(id);return q.status==='known'?q.v:defaultValue;}function qv(id){return qty(id).v;}");
  bizPatch("k=$('industry').value,kwh=Math.min(num('energy-kwh'),1e12);", "k=$('industry').value,kq=qty('energy-kwh'),kwh=kq.v;");
  bizPatch("['Illustrative annual electricity, USD',s=>fmt(energy(s,kwh),0)]", "['Illustrative annual electricity, USD',s=>kwh==null?(kq.status==='invalid'?'Check the consumption figure':'Enter annual consumption'):fmt(energy(s,kwh),0)]");
  bizPatch("planned_headcount:num('brief-headcount'),premises_m2:num('brief-area'),peak_power_mw:num('brief-power'),annual_electricity_kwh:num('brief-kwh'),",
    "planned_headcount:qv('brief-headcount'),premises_m2:qv('brief-area'),peak_power_mw:qv('brief-power'),annual_electricity_kwh:qv('brief-kwh')," +
    "quantity_status:{planned_headcount:qty('brief-headcount').status,premises_m2:qty('brief-area').status,peak_power_mw:qty('brief-power').status,annual_electricity_kwh:qty('brief-kwh').status}," +
    "screening:{industry:$('industry').value,min_industry_jobs:qv('min-jobs'),max_industrial_price_us_cents_kwh:qv('max-price'),weights:{employment_scale:+$('w-scale').value,location_quotient:+$('w-lq').value,electricity_price:+$('w-price').value},compared_states:[$('state-a').value,$('state-b').value],top_states:stateRank().slice(0,5).map(s=>s.code)},");
  bizPatch("{schema:'nestlyzer-company-brief-v1',", "{schema:'nestlyzer-company-brief-v2',");
  bizPatch("annual_electricity_kwh:'brief-kwh',notes:'brief-notes'}))if(b[key]!=null)$(id).value=b[key];",
    "annual_electricity_kwh:'brief-kwh',notes:'brief-notes'}))if(b[key]!=null)$(id).value=b[key];else if(key in b&&b.schema==='nestlyzer-company-brief-v2')$(id).value='';if($('brief-kwh').value!==$('energy-kwh').value){$('energy-kwh').value=$('brief-kwh').value;}");
  bizPatch("['industry','min-jobs','max-price','energy-kwh','w-scale','w-lq','w-price'].forEach(id=>$(id).addEventListener('input',renderStates));",
    "['industry','min-jobs','max-price','energy-kwh','w-scale','w-lq','w-price'].forEach(id=>$(id).addEventListener('input',renderStates));" +
    "$('energy-kwh').addEventListener('input',()=>{$('brief-kwh').value=$('energy-kwh').value;});$('brief-kwh').addEventListener('input',()=>{$('energy-kwh').value=$('brief-kwh').value;renderStates();});");
  h = h.replace(/(<script type="application\/json" id="business-data">)([\s\S]*?)(<\/script>)/, (m, a, json, c) => {
    const d = JSON.parse(json);
    d.counts.native_overlay_values = 0; d.counts.native_overlay_places = 0; d.counts.overlay_by_country = {};
    (d.coverage || []).forEach((x) => { x.raw_overlay_values = 0; x.raw_overlay_places = 0; });
    d.integration_note = 'UK and Sweden raw overlays from the 16 Oct 2026 package are not part of this website build.';
    return a + JSON.stringify(d).replace(/</g, '\\u003c') + c;
  });
  const font = (f) => '/assets/fonts/' + encodeURIComponent(f);
  const theme = `<style id="nz-business-theme">
#back-home{white-space:nowrap}
@font-face{font-family:"Bricolage";font-weight:200 800;font-stretch:75% 100%;font-display:swap;src:url(${font('bricolage-grotesque-latin-standard-normal.woff2')}) format("woff2")}
@font-face{font-family:"Public Sans";font-weight:100 900;font-display:swap;src:url(${font('public-sans-latin-wght-normal.woff2')}) format("woff2")}
:root{--ink:#132238;--muted:#4f5d6e;--line:#dfe3e8;--paper:#f6f4ef;--navy:#0B2E5C;--teal:#C2410C;--soft:#fff1e8;--warm:#fde7d6;--copper:#F97316}
body{font-family:"Public Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:var(--paper)}
h1,h2,h3,.stat b,.brand{font-family:"Bricolage","Public Sans",ui-sans-serif,system-ui,sans-serif}
h1{font-stretch:85%;letter-spacing:-.01em}
header{background:linear-gradient(90deg,#08223f 0%,#0B2E5C 55%,#0d3f55 100%);border-bottom:3px solid var(--teal)}
.nzb-brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none}.nzb-brand b{font:700 25px "Bricolage",sans-serif;font-stretch:85%}
.nzb-brand span{font:500 18px "Public Sans",sans-serif;color:#FDBA74}.nzb-brand small{font:700 12px "Public Sans",sans-serif;background:var(--copper);color:#fff;padding:3px 8px;border-radius:999px}
.mark .mk-pin{fill:var(--teal)}
nav button[aria-selected=true]{background:var(--teal);border-color:var(--teal)}
.pill.warn{background:var(--warm);color:#7a3f0c}.barfill{background:linear-gradient(90deg,var(--teal),#FB923C)}
a{color:#0B2E5C}button:focus-visible,a:focus-visible,input:focus,select:focus{outline-color:var(--copper)}
.card,.stat{border-radius:14px}
</style>`;
  const mark = MARK_INLINE.replace('fill="#F5B700"', 'fill="#F97316"');
  h = h.replace(/<meta name="robots" content="noindex">/g, '');   // 2.15.14: /business/ is a full public page and listed in the sitemap: it must be indexable (Search Console noindex warning)
  h = h.replace('</head>', '<meta name="description" content="Compare business locations using public sources, fixed profile weights, disclosed data gaps and explicit site-feasibility requirements.">' + theme + '</head>')
    .replace(/<div class="brand">Nestlyzer <span style="font-weight:400">Business<\/span><small>Beta<\/small><\/div>/, `<a class="nzb-brand" href="/" aria-label="Nestlyzer home">${mark}<b>Nestlyzer</b><span>Business</span></a>`)
    .replace('<a id="back-home" href="../index.html">Residential Nestlyzer</a>', '<a id="back-home" href="/">Places to live</a>')
    .replace(/<title>[^<]*Beta<\/title>/, '<title>Nestlyzer Business: country data, taxes and site screening</title>');   // 2.12: no beta labels (owner request 31 Oct)
  // the Business globe: hexagon land cells, a radar sweep, the two compared economies lit (src/business/globe.js)
  const hex = read('build/source/business/globe_hex.json');
  const gjs = read('src/business/globe.js');
  h = h.replace(/(<section class="intro">[\s\S]*?<h1>)[\s\S]*?(<\/h1>)/, '$1Where should your business settle?$2');
  h = h.replace(/(<section class="intro">[\s\S]*?<h1>[\s\S]*?<\/h1>)\s*<p>[\s\S]*?<\/p>/, '$1<p>A location comparison engine for companies. Compare operating conditions, costs and the evidence behind each location.</p><p>(Standard profiles below. You can customise your search.)</p>');
  const introEnd = h.indexOf('</section>', h.indexOf('<section class="intro">'));
  if (introEnd < 0) throw new Error('business page: intro section not found');
  h = h.slice(0, introEnd) + '<div class="nzb-globe"><canvas id="nzb-globe" role="img" aria-label="Globe: land as hexagons; economies with data are brighter; the two compared economies are highlighted"></canvas><p class="nzb-key"><span><i class="ka"></i>Economy A</span> <span><i class="kb"></i>Economy B</span> <span><i class="kd"></i>Places ranked</span></p></div>' + h.slice(introEnd);
  const cta = '<p class="nzb-cta"><a class="button" id="nzb-rank" href="/#/explore?cc=CH&amp;p=biz_manufacturing">Rank municipalities for a business site</a> <span class="small muted">Manufacturing, logistics, tech, labs, offices and HQ, with must-haves</span></p>';
  const ctaJs = "(function(){var a=document.getElementById('nzb-rank'),s=document.getElementById('country-a'),ok=" + JSON.stringify(countries.map((c) => c.cc)) + ",map={GB:'UK',GR:'EL'};function u(){var c=map[s.value]||s.value;if(ok.indexOf(c)<0)c='CH';a.href='/#/explore?cc='+c+'&p=biz_manufacturing';}if(a&&s){s.addEventListener('change',u);u();}})();";
  // 2.15.12: twin of the household profiles page — the company profiles as icon tiles with their worldwide top three (flags)
  const bizTiles = `<section class="nzb-prof" aria-labelledby="nzb-prof-h"><h2 id="nzb-prof-h">Best places for your business site</h2><p class="nzb-lede">${BIZ.length} company profiles, each a clear set of priorities and must-haves. Pick the kind of site to see its best municipalities in ${countries.length} countries.</p>${(cfg.bizGroups || [['Business locations', BIZ]]).map(([g, ks]) => { const K = ks.filter((k) => BIZ.includes(k)); return K.length ? `<h3>${esc(g)}</h3><div class="nzb-tiles">${K.map((k) => `<a class="nzb-tile" href="${bizPath(k)}"><span class="ico">${ico(k, 20)}</span><span><b>${esc(engine.profiles[k].name)}</b><small>${esc((engine.profiles[k].intro || '').split('.')[0])}</small>${worldTop(k)}</span></a>`).join('')}</div>` : ''; }).join('')}</section>`;
  const bizTileCss = '<style>.nzb-prof{margin:18px 0 26px}.nzb-prof h2{font-size:clamp(1.5rem,4vw,2.2rem);margin:0 0 6px}.nzb-lede{color:var(--muted);max-width:62ch;margin:0 0 10px}.nzb-prof h3{font-size:1rem;margin:16px 0 8px;color:var(--muted)}.nzb-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:10px}.nzb-tile{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--line);border-radius:14px;padding:14px;background:var(--surface);color:var(--ink);text-decoration:none;transition:border-color .15s}.nzb-tile:hover{border-color:#EA580C}.nzb-tile .ico{display:grid;place-items:center;width:38px;height:38px;flex:none;border-radius:12px;background:#fff1e8;color:#EA580C}.nzb-tile .ico svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nzb-cta .button,#nzb-rank{background:#C2410C!important;border-color:#C2410C!important;color:#fff!important}.nzb-tile b{display:block}.nzb-tile small{display:block;color:var(--muted);font-size:13px;margin-top:2px}.wtop{display:grid;gap:1px;margin-top:6px;font-size:12px;color:var(--muted)}.wtop span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wtop .flag{vertical-align:-1px}</style>';
  h = h.replace('</head>', bizTileCss + '</head>');
  h = h.replace('<div class="nzb-globe">', cta + bizTiles + '<div class="nzb-globe">');
  h = h.replace('</body>', '<script>window.NZB_HEX=' + hex + ';</script><script>' + gjs + '</script><script>' + ctaJs + '</script></body>');
  h = h.replace('</style>\n</head>', '</style></head>').replace('<style id="nz-business-theme">', '<style id="nz-business-theme">.intro{grid-template-columns:1fr minmax(220px,300px)!important;align-items:start;grid-template-rows:auto auto auto 1fr;row-gap:14px}.intro>div:first-child{grid-column:1}.nzb-cta{grid-column:1;margin:4px 0 0}.nzb-cta .button{background:#0F7C7A;color:#fff;border-color:#0F7C7A;font-weight:700}.intro>.pill{grid-column:1;justify-self:start}.nzb-globe{grid-column:2;grid-row:1 / span 4;align-self:start}.nzb-globe canvas{display:block;width:100%;aspect-ratio:1}.nzb-key{margin:6px 0 0;font-size:12px;color:var(--muted);text-align:center}.nzb-key span{white-space:nowrap}.nzb-key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 4px 0 10px;vertical-align:-1px}.nzb-key .ka{background:#e08b3c}.nzb-key .kb{background:#5fd0c4}.nzb-key .kd{background:rgba(95,208,196,.55)}@media (max-width:760px){.intro{grid-template-columns:1fr!important}.nzb-globe{grid-column:1;grid-row:auto;max-width:260px;margin:0 auto;order:-1}}\n');
  if (!h.includes('nz-business-theme') || !h.includes('nzb-brand')) throw new Error('business page: theme or header not applied');
  if (!/rel="canonical"/.test(h)) h = h.replace('</head>', `<link rel="canonical" href="${SITE}/business/"></head>`);   // 2.12.4: self-referencing canonical
  // 2.13.3: the advice notice on the country business data page too (taxes, incentives and costs are shown here)
  /* r38 (owner: "disclaimers at the end") */ h = h.replace('</main>', SITE_NOTE.replace('<p class="nz-note"', '<p class="nz-note nz-note-end" style="font-size:12.5px;line-height:1.45;margin:24px auto 8px;max-width:1120px"') + '</main>');
  if (!h.includes('General location information, no individual advice')) throw new Error('business page: advice notice not placed');
  write('business/index.html', h); SITEMAP.push('/business/');
}

// ------------------------------------------------------------------ run
const t0 = Date.now();
const B = await bundle();
if (process.env.NZ_BUNDLES_ONLY === '1') { write('assets/app.css', B.css + '.pre-explore .landing,.pre-explore .site-footer{display:none}'); write('assets/app.js', B.js); console.log('Shared bundles rebuilt; no HTML, rankings or data model changes.'); process.exit(0); }
const hero = heroSvg();
console.time('heroBin'); const heroN = heroBin(); console.timeEnd('heroBin');
const L = landing();
let shell = read('src/shell.html');
shell = shell.replace('__CSS__', () => B.css).replace('__JS__', () => B.js).replace('__LANDING__', () => L.html).replace('__HEADER__', () => header(true)).replace('__FOOTER__', () => studioHTML() + footer()).replace('__TRACKING__', () => tracking()).replace('__CONSENT_HTML__', () => CONSENT_HTML).replace('__CONSENT_JS__', () => '<script>' + CONSENT_SRC + '</script>')
  .replace('__JSONLD__', () => JSON.stringify(L.ld).replace(/</g, '\\u003c')).replace(/__VERSION__/g, VERSION).replace(/__TOTAL__/g, TOTAL).replace(/__COUNTRIES__/g, countries.length)
  .replace('__FIT__', ICON.fit).replace('__MAP__', ICON.map).replace('__LIST__', ICON.list).replace('__PIN__', ICON.pin).replace(/__SPARK__/g, ICON.spark).replace(/__SLIDERS__/g, ICON_X.sliders).replace(/__HEART__/g, ICON_X.heart).replace(/__CLOSE__/g, ICON_X.close);
write('assets/app.css', B.css + '.pre-explore .landing,.pre-explore .site-footer{display:none}');
write('assets/app.js', B.js);
shell = shell.replace('<style>' + B.css + ' .pre-explore .landing,.pre-explore .site-footer{display:none}</style>', '<link rel="stylesheet" href="/assets/app.css?v=' + VERSION + '">').replace('<script>' + B.js + '</script>', '<script defer src="/assets/app.js?v=' + VERSION + '"></script>');
write('index.html', emojiSvg(shell, true));
write('data/start_biz.html', emojiSvg(BIZ_EXTRA()));
// 2.15: the country tiles load after first paint (start page budget), and the feature band follows the selected country
write('data/start_countries.html', countries.map((c) => `<a class="tile" href="${countryPath(c.cc)}"><span class="ico flagico">${flagImg(c.cc, 20)}</span><span><b><span class="depth ${DEPTH_CLS(c)}"></span>${esc(c.name)}</b><small>${units(c.cc, c.n).replace(/ (municipalities|places)$/, ' places')}</small></span></a>`).join(''));
if (!FAST) for (const c of countries) {
  const recs = SH[c.cc].recs, fc = recs.map((r) => r.availableFactorCount || 0).sort((a, b) => a - b), top = {};
  for (const p of profiles) { const R = RANK[c.cc][p]; if (R) top[p] = R.list.slice(0, 5).map((x) => [x.r.id, x.r.name, localOf(x.r) || '', x.r.popNow || x.r.population || 0, Math.round(x.overall * 10) / 10, PAGES[x.r.id] || '']); }
  write(`data/feature/${c.cc}.json`, JSON.stringify({ ins: { FR: ['france-rent-vs-income', 'Rent against income in 31,000 French towns'], CH: ['switzerland-income-tax-by-commune', 'Swiss income tax, commune by commune'], DE: ['germany-rents-and-property-tax', 'German rents and property tax'], IT: ['italy-rental-yields', 'Italian rental yields'], ES: ['spain-income-and-inequality', 'Spanish income and inequality'], SE: ['sweden-tax-and-income', 'Swedish tax and income'], UK: ['uk-house-prices-vs-pay', 'UK house prices against pay'], US: ['us-income-and-life-expectancy', 'US income and life expectancy'] }[c.cc] || null, cc: c.cc, name: c.name, units: units(c.cc, c.n), unit1: unitW(c.cc, 1), nf: fc[fc.length >> 1] || 0, top }));
}
write('assets/site.css', B.siteCss + '.card.oa{margin-top:18px}.card.oa h2{font-size:var(--step-2);margin-bottom:8px}.trend-cells{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:10px 0 6px}.trend-cells li{border:1px solid var(--line);border-radius:10px;padding:6px 10px;display:flex;flex-direction:column;min-width:84px}.trend-cells b{font-variant-numeric:tabular-nums}.trend-cells span{font-size:.8rem;color:var(--muted)}.trend-cells .up b{color:#1a7f4b}.trend-cells .down b{color:#b3261e}@media(prefers-color-scheme:dark){.trend-cells .up b{color:#6fd39a}.trend-cells .down b{color:#ff8a80}}');
// 2.15.16: renderer for the place-page profile table (keeps the 18,000 rich pages light enough to publish every place)
write('assets/ranks.js', '(function(){var P=' + JSON.stringify(SHOWN.map((p) => [p, engine.profiles[p].name, profilePath(p)])) + ',B=' + JSON.stringify(bins) + ';' + "function e(s){return String(s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}function n(v){return Math.round(v).toLocaleString('en-GB')}\ndocument.querySelectorAll('script.nzr').forEach(function(s){var t=s.previousElementSibling,b=t&&t.tBodies[0];if(!b)return;var h=[].map.call(t.tHead.rows[0].cells,function(c){return c.textContent.trim()}),cc=s.dataset.cc,id=s.dataset.id,o='';\nJSON.parse(s.textContent).forEach(function(x){var p=P[x[0]],a=x[1]!=null,bin=a?B.filter(function(v){return x[1]>=v}).length:0,tone=a?(x[1]>=70?'tone-good':x[1]>=50?'tone-mid':'tone-bad'):'';\no+='<tr><td data-l=\"'+e(h[0])+'\"><a href=\"'+p[2]+'\">'+e(p[1])+'</a></td><td data-l=\"'+e(h[1])+'\" class=\"num nowrap\">'+(a?'<span class=\"sbar\"><i class=\"dm-'+bin+'\" style=\"width:'+Math.round(x[1])+'%\"></i></span><span class=\"chip '+tone+'\"><b>'+n(x[1])+'</b></span>':'')+'</td>'\n+'<td data-l=\"'+e(h[2])+'\" class=\"num\">'+(a?'#'+n(x[2])+' of '+n(x[3]):'<span class=\"small muted\">not ranked: '+e(x[6]||'')+'</span>')+'</td><td data-l=\"'+e(h[3])+'\" class=\"num\">'+(x[4]!=null?'#'+x[4]+' of '+x[5]:'\u2013')+'</td>'\n+'<td class=\"nowrap\"><a class=\"small\" href=\"/#/explore?cc='+cc+'&p='+p[0]+'&sel='+encodeURIComponent(id)+'\" aria-label=\"'+e(p[1])+' on the map\">Map</a></td></tr>'});b.insertAdjacentHTML('beforeend',o)})})();");
// clean previously generated page folders
if (!FAST) {
const GEN_ROOTS = new Set([...countries.map((c) => cslug(c.cc)), 'best', 'method', 'legal', 'incentives', 'districts', 'immigration']);
for (const d of GEN_ROOTS) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });
SITEMAP.length = 0; SITEMAP.push('/');
methodPage(); legalPage(); aboutPage();
businessPage();
{ const seen = new Map(); for (const r of pageRecs) { const k = r.country + '|' + r.name; seen.set(k, (seen.get(k) || 0) + 1); } for (const [k, n] of seen) if (n > 1) DUPNAME.add(k); }
bestIndexPage();
for (const p of profiles) profilePage(p);
if (!FAST) { for (const d of fs.readdirSync(path.join(ROOT, 'business'), { withFileTypes: true })) if (d.isDirectory()) fs.rmSync(path.join(ROOT, 'business', d.name), { recursive: true, force: true }); for (const p of BIZ) bizPage(p); }
for (const c of countries) { countryPage(c); for (const code of Object.keys(RRANK[c.cc])) regionPage(c.cc, code); for (const m of metrosOf(c.cc)) metroPage(c.cc, m); }
for (const r of pageRecs) placePage(r);   // 2.15.16: the rich place pages stay in every build (the SEO expansion keeps them and adds compact pages for the rest)
write('data/pages.json', JSON.stringify(PAGES));
write('data/facts.json', JSON.stringify({ ...FACTS, version: VERSION }, null, 1));
// static page → app view, used by the single-file offline copy so its links stay inside the app
const ROUTES = {};
for (const c of countries) {
  ROUTES[countryPath(c.cc)] = appLink({ cc: c.cc, p: 'young_family' });
  for (const code of Object.keys(RRANK[c.cc])) ROUTES[regionPath(c.cc, RRANK[c.cc][code].reg)] = appLink({ cc: c.cc, p: 'young_family', ...(c.cc === 'CH' ? { a: code } : { r: code }) });
  for (const m of metrosOf(c.cc)) ROUTES[metroPath(c.cc, m.name)] = appLink({ cc: c.cc, p: 'young_family', r: 'M:' + m.name });
}
for (const p of profiles) ROUTES[profilePath(p)] = appLink({ cc: 'CH', p });
ROUTES['/best/'] = appLink({ cc: 'CH', p: 'young_family' });
for (const [id, pth] of Object.entries(PAGES)) ROUTES[pth] = appLink({ cc: id.split(':')[0], p: 'young_family', sel: id });
write('data/routes.json', JSON.stringify(ROUTES));
/* r31 (owner: "allow munis or agencies etc to add us ... we need backlinks"): widgets for other websites. Town halls,
   relocation and service agencies, estate agents, schools, the press and business-location operators can show a place's
   strengths, the best places for a profile (country or region) or a place search on their own site. The code they copy
   is a framed widget plus one plain, visible link to the matching Nestlyzer page (the credit and the backlink). */
{
  const HHK = SHOWN.filter((p) => engine.profiles[p] && AUDIENCE[p]), NICHE_E = new Set(['swiss_lottery', 'hnw']), BZK = BIZ;
  const idx = { v: VERSION, c: '© 2026 Torsten Sauter, Nestlyzer. All rights reserved. Terms: ' + SITE + '/legal/#terms', countries: countries.map((c) => [c.cc, c.name]).sort((a, b) => a[1].localeCompare(b[1])), hh: HHK.map((p) => [p, engine.profiles[p].name, AUDIENCE[p]]), biz: BZK.map((p) => [p, engine.profiles[p].name]), rankPaths: {}, countryPaths: {} };
  let total = 0, files = 0;
  for (const c of countries) {
    const cc = c.cc, recs = SH[cc].recs.filter((r) => !r.superseded && !r.sup), regs = [], ri = {}, pos = new Map(), pl = [];
    const RG = RRANK[cc] || {};
    for (const [code, o] of Object.entries(RG)) { ri[code] = regs.length; regs.push([code, o.reg.name]); }
    const regOfId = new Map(); for (const [code, o] of Object.entries(RG)) for (const r of o.recs) if (r) regOfId.set(r.id, ri[code]);
    for (const r of recs) {
      const st = HHK.map((p, i) => [i, RANK[cc][p].byId[r.id], RANK[cc][p].n]).filter((x) => x[1] && x[2] >= 20 && !NICHE_E.has(HHK[x[0]])).sort((a, b) => a[1].rank / a[2] - b[1].rank / b[2]).slice(0, 5).map((x) => [x[0], x[1].rank, x[2]]);
      if (!st.length && !PAGES[r.id]) continue;
      pos.set(r.id, pl.length); pl.push([r.id, r.name, regOfId.has(r.id) ? regOfId.get(r.id) : -1, Math.round(r.popNow || r.population || 0), PAGES[r.id] || '', st].concat(WCM[r.id] ? [WCM[r.id].map((v) => Math.round(v))] : []));   // r34: monthly climate (WorldClim) for the climate widget
    }
    const top = {}, rtop = {}, biz = {};
    HHK.forEach((p, i) => { top[i] = (RANK[cc][p].list || []).slice(0, 20).map((x) => pos.get(x.id)).filter((v) => v !== undefined); });
    for (const [code, o] of Object.entries(RG)) { const k = ri[code]; rtop[k] = {}; HHK.forEach((p, i) => { const L = (o.p[p] && o.p[p].list) || []; const a = L.slice(0, 15).map((x) => pos.get(x.id)).filter((v) => v !== undefined); if (a.length) rtop[k][i] = a; }); }
    BZK.forEach((p, i) => { const L = ((BRANK[cc] || {})[p] || {}).list || []; biz[i] = L.map((x) => pos.get(x.id)).filter((v) => v !== undefined); });
    /* r35 (owner: "we may need a map and more eye candy"): each place's position, 12 bits per axis inside the country's frame
       (mainland frame: the middle 99% of places), two characters per number, so the widget can draw the country as dots */
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', RBI = new Map(recs.map((r) => [r.id, r])), rr = pl.map((x) => RBI.get(x[0]));
    let xy = '', bb = null; { const la = rr.map((r) => r && r.lat).filter(Number.isFinite).sort((a, b) => a - b), lo = rr.map((r) => r && r.lon).filter(Number.isFinite).sort((a, b) => a - b), q = (a, f) => a[Math.min(a.length - 1, Math.max(0, Math.floor(f * a.length)))];
      if (la.length) { bb = [q(lo, 0.005), q(la, 0.005), q(lo, 0.995), q(la, 0.995)].map((v) => Math.round(v * 1000) / 1000); const enc = (v) => B64[v >> 6] + B64[v & 63];
        for (const r of rr) { if (!r || !Number.isFinite(r.lat) || r.lon < bb[0] || r.lon > bb[2] || r.lat < bb[1] || r.lat > bb[3]) { xy += '____'; continue; } xy += enc(Math.round(4094 * (r.lon - bb[0]) / ((bb[2] - bb[0]) || 1))) + enc(Math.round(4094 * (r.lat - bb[1]) / ((bb[3] - bb[1]) || 1))); } } }
    const s = JSON.stringify({ v: VERSION, c: '© 2026 Torsten Sauter, Nestlyzer. All rights reserved. Terms: ' + SITE + '/legal/#terms', cc, regs, pl, top, rtop, biz, bb, xy }); write('data/embed/' + cc + '.json', s); total += s.length; files++;
    idx.rankPaths[cc] = {}; for (const p of HHK.concat(BZK)) { const rp = `/rankings/${/^biz_/.test(p) ? 'business' : 'households'}/${cc.toLowerCase()}/${p.replace(/_/g, '-')}/`; if (/^biz_/.test(p) ? ((BRANK[cc] || {})[p] || {}).n > 0 : RANK[cc][p].n > 0) idx.rankPaths[cc][p] = rp; }
    idx.countryPaths[cc] = countryPath(cc);
  }
  write('data/embed/index.json', JSON.stringify(idx));
  write('embed/w/index.html', read('src/embed/widget.html'));
  write('assets/embed-builder.js', read('src/embed/builder.js'));
  // r35: optional auto-height for partner pages that allow scripts: the widget reports its height, this sets the frame to it
  write('embed/resize.js', "/* Nestlyzer widget height, https://nestlyzer.com/embed/ */(function(){if(window.__nzResize)return;window.__nzResize=1;addEventListener('message',function(e){if(e.origin!=='https://nestlyzer.com'||!e.data||e.data.nestlyzer!=='height')return;var f=document.querySelectorAll('iframe[src^=\"https://nestlyzer.com/embed/w/\"]');for(var i=0;i<f.length;i++)if(f[i].contentWindow===e.source){var h=Math.min(2400,Math.max(120,+e.data.h||0));f[i].style.height=(h+2)+'px';f[i].setAttribute('height',h+2);}});})();");
  /* r34 (owner 8 Dec: georank.org capability and "Hans Rosling type" dynamism): /compare/ compares every country in the
     World Bank's data side by side, as moving bubbles over the years and in a sortable table. The table is plain HTML,
     so the figures can be read and cited without the script. */
  { const CMP = JSON.parse(read('build/source/compare_countries.json')), have = new Set(countries.map((c) => c.cc));
    CMP.flags = {}; CMP.pages = {}; for (const c of CMP.c) if (have.has(c.cc)) { CMP.flags[c.cc] = 1; CMP.pages[c.cc] = countryPath(c.cc); }
    write('data/compare.json', JSON.stringify(CMP)); write('assets/compare.js', read('src/compare/compare.js'));
    const IXc = Object.fromEntries(CMP.ind.map((m) => [m[0], m])), last = (c, k) => { const s = c.s[k]; if (!s) return null; for (let i = s.length - 1; i >= Math.max(0, s.length - 11); i--) if (s[i] != null) return [s[i], CMP.y0 + i]; return null; };   // the latest figure of the last ten years only
    const COLS = ['pop', 'gdppc', 'life', 'imr', 'homi', 'unemp', 'infl', 'gini', 'bb', 'pm25', 'debt'];
    const f = (v, d) => v == null ? '–' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(Math.abs(v) >= 1e7 ? 0 : 1) + ' m' : Number(v).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
    const rowsT = CMP.c.slice().sort((a, b) => ((last(b, 'pop') || [0])[0]) - ((last(a, 'pop') || [0])[0])).map((c) => `<tr><td data-v="${esc(c.n)}">${have.has(c.cc) ? flagImg(c.cc) + ' <a href="' + countryPath(c.cc) + '">' + esc(c.n) + '</a>' : esc(c.n)}</td>${COLS.map((k) => { const l = last(c, k); return `<td data-v="${l ? l[0] : ''}">${l ? f(l[0], IXc[k][5]) : '–'}</td>`; }).join('')}</tr>`).join('');
    const IN = CMP.c.find((c) => c.cc === 'IN'), in0 = IN && IN.s.life && IN.s.life[0], in1 = IN && last(IN, 'life');
    const CONTC = { Europe: '#2f6fb0', Asia: '#d0782a', Africa: '#3f9a5a', 'North America': '#b8476a', 'South America': '#8a5bb0', Oceania: '#1f9aa8' };
    page({ p: '/compare/', title: 'Compare countries: income, health, safety and more, 1990 to today | Nestlyzer',
      desc: `Compare any two of ${CMP.c.length} countries on ${CMP.ind.length} World Bank measures, watch income and life expectancy move from ${CMP.y0} to ${CMP.y1}, and sort every country by the measure you care about.`,
      crumbs: [['Home', '/'], ['Worldwide', '/world/'], ['Compare countries', '/compare/']],
      jsonld: [{ '@context': 'https://schema.org', '@type': 'Dataset', name: 'Country comparison, ' + CMP.y0 + ' to ' + CMP.y1, description: 'Country figures on population, economy, health, safety, fairness, education and environment from the World Bank World Development Indicators.', url: SITE + '/compare/', creator: { '@type': 'Organization', name: 'Nestlyzer' }, isBasedOn: 'https://databank.worldbank.org/source/world-development-indicators', license: 'https://creativecommons.org/licenses/by/4.0/', temporalCoverage: CMP.y0 + '/' + CMP.y1 }],
      body: `<h1>Compare countries</h1><p class="lede">Pick two countries and see where each one is ahead, from income and life expectancy to air quality, homicides and broadband. Then press Play and watch ${CMP.c.length} countries move from ${CMP.y0} to ${CMP.y1}: the bubble chart Hans Rosling made famous, with the World Bank's own figures.</p>
<div id="cmp">
<section class="card"><h2>Two countries side by side</h2><div class="cmp-pick"><label>First country<select id="cmp-a"></select></label><button type="button" class="btn btn-sm" id="cmp-swap" aria-label="Swap the two countries">⇄ Swap</button><label>Second country<select id="cmp-b"></select></label></div><div id="cmp-vs" aria-live="polite"><p class="small">Loading the figures…</p></div></section>
<section class="card"><h2>How the world moved, ${CMP.y0} to ${CMP.y1}</h2><p class="small">Each bubble is a country, sized by the third measure and coloured by continent. Press Play, drag the year or pick other measures. The two countries chosen above are highlighted; click a bubble to compare it.${in0 && in1 ? ` In ${CMP.y0} a child born in India could expect to live ${f(in0, 0)} years; in ${in1[1]} it was ${f(in1[0], 0)}.` : ''}</p>
<div class="cmp-ctl"><button type="button" class="btn btn-primary" id="cmp-play">Play</button><input type="range" id="cmp-yr" min="0" value="0" aria-label="Year"><label>Across<select id="cmp-x"></select></label><label>Up<select id="cmp-y"></select></label><label>Bubble size<select id="cmp-s"></select></label></div>
<div class="cmp-bubwrap" id="cmp-bub"><div class="cmp-tip" id="cmp-tip" hidden></div></div><p class="small" id="cmp-n"></p>
<p class="cmp-leg">${Object.entries(CONTC).map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}</p></section>
<section class="card"><h2>Every country, latest figures</h2><p class="small">Click a column to sort. The year behind each figure differs by country; the side-by-side view above shows it. Countries with a link have their places ranked on Nestlyzer.</p>
<div class="cmp-tw"><table class="cmp-t" id="cmp-table"><thead><tr><th data-k="n" scope="col">Country</th>${COLS.map((k) => `<th data-k="${k}" scope="col" title="${esc(IXc[k][2])}">${esc(IXc[k][1])}</th>`).join('')}</tr></thead><tbody>${rowsT}</tbody></table></div></section>
</div>
<section class="card"><h2>Where the figures come from</h2><p>${esc(CMP.src)}. Country names follow the World Bank; regional groups and aggregates are left out. A figure missing for a year is carried forward at most four years in the moving chart and never invented. Inside the ${countries.length} countries Nestlyzer covers, places are compared on their own local data: see <a href="/world/">Worldwide</a> and <a href="/method/">Method</a>.</p></section>
<style>.cmp-pick{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end;margin-bottom:14px}.cmp-pick label,.cmp-ctl label{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:14px;min-width:0}.cmp-pick select,.cmp-ctl select{font:inherit;font-weight:400;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);max-width:100%}
.cmp-head,.cmp-row{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:center}.cmp-head{position:sticky;top:0;background:var(--surface);padding:8px 0;border-bottom:2px solid var(--line);z-index:1}.cmp-h{font-weight:700}.cmp-h.a{color:#2f6fb0}.cmp-h.b{color:#b8476a}
.cmp-row{padding:8px 0;border-bottom:1px solid var(--line)}.cmp-m b{display:block;font-size:14.5px}.cmp-m small,.cmp-v small{color:var(--ink-3);font-size:12px}.cmp-v{display:flex;flex-direction:column;gap:3px;font-variant-numeric:tabular-nums;min-width:0}.cmp-v.lead span{font-weight:700}.cmp-v.lead span::after{content:" ✓";color:#1e7f5c}
.cmp-bar{display:block;height:7px;border-radius:4px;background:var(--surface-2,#eef1f4);overflow:hidden}.cmp-bar i{display:block;height:100%}.cmp-bar.a i{background:#2f6fb0}.cmp-bar.b i{background:#b8476a}.cmp-sum{color:var(--ink-2);margin:10px 0 0}#cmp-vs h3{margin:18px 0 4px;font-size:15px}.cmp-more{margin-top:14px}
.cmp-ctl{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end;margin:8px 0}.cmp-ctl input[type=range]{flex:1 1 160px;min-width:120px}.cmp-bubwrap{position:relative;width:100%;max-width:100%;overflow:hidden}.cmp-bubwrap svg{display:block;width:100%;height:auto}
.cmp-dot{fill-opacity:.72;stroke:#fff;stroke-width:.8;transition:cx .38s linear,cy .38s linear,r .38s linear;cursor:pointer}.cmp-dot.hot{fill-opacity:1;stroke:#132238;stroke-width:2.2}@media (prefers-reduced-motion:reduce){.cmp-dot{transition:none}}
.cmp-grid{stroke:var(--line,#dde3e8);stroke-width:1}.cmp-tick{font-size:12px;fill:var(--ink-3,#6b7785)}.cmp-axl{font-size:13px;font-weight:600;fill:var(--ink-2,#46505c)}.cmp-year{font-size:72px;font-weight:800;fill:var(--ink,#132238);opacity:.12}.cmp-lab{font-size:12px;fill:var(--ink-2,#46505c);paint-order:stroke;stroke:var(--surface,#fff);stroke-width:3px}.cmp-lab.hot{font-weight:700;fill:var(--ink,#132238);font-size:13px}
.cmp-tip{position:absolute;z-index:2;background:var(--surface,#fff);border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.45;box-shadow:0 6px 18px rgba(0,0,0,.12);pointer-events:none;max-width:220px}
.cmp-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:var(--ink-2)}.cmp-leg i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.cmp-tw{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}.cmp-t{border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums;min-width:860px}.cmp-t th{cursor:pointer;text-align:right;padding:8px;border-bottom:2px solid var(--line);white-space:nowrap;background:var(--surface)}.cmp-t th:first-child,.cmp-t td:first-child{text-align:left}.cmp-t td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:right}.cmp-t th[aria-sort]::after{content:" ↕"}
@media (max-width:640px){.cmp-head,.cmp-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.cmp-head>div:first-child{display:none}.cmp-m{grid-column:1/-1}}</style>
<script src="/assets/compare.js?v=${VERSION}" defer></script>` });
    console.log('compare: ' + CMP.c.length + ' countries, ' + CMP.ind.length + ' measures'); }
  /* r34 region maps of Europe: /maps/ shows every map; each map is also written as a fragment the home page rotates daily */
  { const IMFD = JSON.parse(read('build/source/gov_debt_wdi.json'));
    const DEBTMAP = worldMap({ ROOT, topojson, meta, esc }, { values: IMFD.values, title: 'Where governments owe the most', unit: 'Government debt, % of GDP (Eurostat 2025 for EU members, World Bank latest year elsewhere)', why: 'Public debt shapes future taxes, public services and interest rates for every household and firm in a country. High debt is not automatically bad, but it narrows the room for tax cuts and new spending.', source: 'Eurostat gov_10dd_edpt1 (EU members, 2025); World Bank WDI, CC BY 4.0 (elsewhere)' });
    if (DEBTMAP) { write('assets/maps/debt.html', DEBTMAP); }
    const EU = MAPS.map((m) => [m, RM().map(m, 'EU', { w: 760 })]).filter((x) => x[1]); if (DEBTMAP) EU.unshift([{ id: 'debt', t: 'Where governments owe the most' }, DEBTMAP]);
    for (const [m, h] of EU) write('assets/maps/' + m.id + '.html', h);   // debt is written twice, harmless
    write('assets/maps/index.json', JSON.stringify(EU.map(([m]) => m.id)));
    const euNuts = countries.filter((c) => ['AL','AT','BE','BG','CH','CY','CZ','DE','DK','EE','EL','ES','FI','FR','HR','HU','IE','IS','IT','LI','LT','LU','LV','MK','MT','NL','NO','PL','PT','RO','RS','SE','SI','SK','TR','UK'].includes(c.cc));
    page({ p: '/maps/', title: 'Europe in maps: poverty, income, jobs, age and more by district | Nestlyzer',
      desc: `${EU.length} maps of Europe's districts: risk of poverty, disposable income, unemployment, output, ageing, migration, life expectancy and degrees, each with the highest and lowest district and its source.`,
      crumbs: [['Home', '/'], ['Insights', '/insights/'], ['Europe in maps', '/maps/']],
      body: `<h1>Europe in maps</h1><p class="lede">Where money is tight and where it is not, where the jobs are, who is moving where and where people live longest. Every district of Europe in one colour scale per question, with the highest and the lowest named, and one map of the world: who owes the most.</p>
<div class="rmap-grid">${EU.map(([m, h]) => `<section class="card" id="${m.id}">${h}</section>`).join('')}</div>
<section class="card" style="margin-top:22px"><h2>The same maps for one country</h2><p>Each country page shows its districts on the poverty, income and unemployment maps: ${euNuts.map((c) => `<a href="${countryPath(c.cc)}">${esc(c.name)}</a>`).join(', ')}.</p>
<p class="small">Why no map of household over-indebtedness? District figures on private over-indebtedness (for Germany the SchuldnerAtlas) are licensed, not open data. The risk-of-poverty map is the closest open measure; national government debt for every country is on <a href="/compare/">Compare countries</a>. Regions side by side across borders, on one scale: <a href="/across-borders/">Regions across borders</a>.</p></section>` });
    console.log('maps: ' + EU.length + ' Europe maps'); }
  /* r35 regions across borders (owner, with the IWP chart of cantons and Länder on one scale) */
  { const XB = borders({ ROOT, countries, loadRecs: (cc) => loadCountry(cc).recs, esc, topojson });
    for (const g of XB.data.groups) for (const k of Object.keys(g.rows)) write(`assets/borders/${g.id}-${k}.html`, XB.svg(g.id, k));
    write('data/borders.json', JSON.stringify(XB.data));
    const g0 = XB.data.groups.find((g) => g.id === 'dach') || XB.data.groups[0], k0 = g0.rows.gdp ? 'gdp' : Object.keys(g0.rows)[0];
    const opts = (L, cur) => L.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
    page({ p: '/across-borders/', jsonld: [{ '@context': 'https://schema.org', '@type': 'Dataset', name: 'Regions across borders: European regions on one scale', description: 'Regional output and household income per person in purchasing power, unemployment, life expectancy, degrees, poverty risk and the EU Census 2021 age and migration mix for regions of European countries, grouped across national borders.', url: SITE + '/across-borders/', creator: { '@type': 'Organization', name: 'Nestlyzer', url: SITE }, isBasedOn: ['https://ec.europa.eu/eurostat'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + '/data/borders.json' }] }], title: 'Regions across borders: cantons, Länder and regions on one scale | Nestlyzer',
      desc: 'Swiss cantons next to German and Austrian Länder, Italian regions next to Spanish ones: output, income, jobs, life expectancy, degrees, poverty and the Census 2021 age and migration mix, one definition and one scale for every region.',
      crumbs: [['Home', '/'], ['Insights', '/insights/'], ['Regions across borders', '/across-borders/']],
      body: `<h1>Regions across borders</h1><p class="lede">National rankings stop at the border; people and firms do not. Here every region sits on one scale with its neighbours across the border: Zug next to Hamburg, Bolzano next to Tyrol. Only figures with the same definition in every country are used, and money is counted in purchasing power, so a euro in Bucharest and one in Munich buy the same.</p>
<section class="card xb-card"><div class="xb-ctl"><label>Region group<select id="xb-g">${opts(XB.data.groups.map((g) => [g.id, g.t]), g0.id)}</select></label><label>Measure<select id="xb-k">${opts(XB.data.measures.map((m) => [m.k, m.t]), k0)}</select></label></div>
<div id="xb-out" aria-live="polite" data-have="${XB.data.groups.flatMap((g) => Object.keys(g.rows).map((k) => g.id + '-' + k)).join(' ')}">${XB.svg(g0.id, k0)}</div>
<p class="small">How it is built: each country is cut at the level its people know (German and Austrian Länder, Swiss cantons, Italian and Spanish regions, French régions, Polish voivodeships, Czech and Slovak kraje, Swedish and Norwegian counties). A region takes the population-weighted value of its municipalities; a region is left out when fewer than six in ten of its residents have the figure. Grey bars are national averages. Output and income are Eurostat regional accounts in purchasing power standards; the age and migration mix comes from the EU Census 2021, counted per municipality from the 1 km population grid. Downloads: <a href="/data/borders.json">all groups and measures (JSON)</a>.</p></section>
<section class="card"><h2>Why this matters for a move</h2><p>A family weighing Basel against Freiburg, or a firm weighing Ticino against Lombardy, compares across a border. National statistics answer only half the question. The same harmonised figures sit on every place page (Census 2021 age mix and new arrivals, settlement type, nearest hospital and school) and feed the <a href="/evidence-lab/#outcomes">Evidence Lab</a>, where every profile's Fit Score is checked against them.</p></section>
<style>.xb-ctl{display:flex;flex-wrap:wrap;gap:10px 16px;margin-bottom:14px}.xb-ctl label{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:14px;min-width:min(100%,260px)}.xb-ctl select{font:inherit;font-weight:400;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)}
.xb{margin:0}.xb figcaption b{display:block;font-size:1.15rem;color:var(--ink)}.xb figcaption span{display:block;color:var(--ink-3);font-size:.88rem;margin-top:2px}.xb-key{display:flex;flex-wrap:wrap;gap:4px 14px;margin:10px 0;font-size:13px;color:var(--ink-2)}.xb-key i{display:inline-block;width:12px;height:12px;border-radius:2px;margin-right:6px;vertical-align:-1px}
.xb svg{display:block;width:100%;height:auto;max-width:900px}.xb-map{margin:6px 0 18px;max-width:900px}.xb-map svg{background:#f3f6f8;border-radius:12px}.xb-map path:hover{opacity:.8}.xb-leg{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font-size:12px;color:var(--ink-2)}.xb-leg i{display:inline-block;width:14px;height:11px;border-radius:2px;margin-right:5px;vertical-align:-1px}.xb-lt{color:var(--ink-3)}.xb-n{font-size:12px;fill:var(--ink-2,#3c4752)}.xb-a{font-weight:700;fill:var(--ink,#132238)}.xb-v{font-size:11.5px;fill:var(--ink-2,#3c4752);font-variant-numeric:tabular-nums}
@media (max-width:640px){.xb-n{font-size:15px}.xb-v{font-size:14px}}</style>
<script>(function(){var g=document.getElementById('xb-g'),k=document.getElementById('xb-k'),o=document.getElementById('xb-out');function go(){var id=g.value+'-'+k.value;if((' '+o.dataset.have+' ').indexOf(' '+id+' ')<0){o.innerHTML='<p class="small">This measure has too few regions with figures in this group; please choose another.</p>';return;}fetch('/assets/borders/'+id+'.html').then(function(r){return r.ok?r.text():'<p class="small">This measure has too few regions with figures in this group; please choose another.</p>';}).then(function(t){o.innerHTML=t;}).catch(function(){});}g.addEventListener('change',go);k.addEventListener('change',go);})();</script>` });
    console.log('borders: ' + XB.data.groups.length + ' groups, ' + XB.data.groups.reduce((a, g) => a + Object.keys(g.rows).length, 0) + ' charts'); }
  /* r34 (owner: "more data seems to yield higher rankings ... find an adjustment formula"; brief N1 data depth) */
  { const DP = RM().depth(), rowsD = countries.slice().map((c) => [c, DP[c.cc]]).filter((x) => x[1]).sort((a, b) => b[1].local - a[1].local || a[0].name.localeCompare(b[0].name));
    const tot = (d) => DEPTHC.reduce((a, [k]) => a + (d[k] || 0), 0);
    page({ p: '/data-depth/', title: 'How deep the data goes, country by country | Nestlyzer',
      desc: `For each of the ${countries.length} countries: how many measures a typical place has, and how many are its own figures, district, regional or national figures, or modelled. And how Nestlyzer keeps data-rich countries from winning by default.`,
      crumbs: [['Home', '/'], ['Method', '/method/'], ['Data depth', '/data-depth/']],
      body: `<h1>How deep the data goes</h1><p class="lede">Some countries publish dozens of figures for every municipality; others only for provinces or for the country as a whole. Here is the depth for every country, and what Nestlyzer does so that more data does not simply mean a higher rank.</p>
<section class="card dd-why"><h2>The problem in one sentence</h2>
<p class="dd-big">A country that measures more about its towns produces towns that look more extreme, and extreme looks like "best".</p>
<p>Switzerland is the clearest case: over 2,000 small municipalities with 40 or more figures each. Spain or Japan are described mostly by provinces. Ranked inside their own country, Swiss towns spread further apart, and the best of them looked better than the best Spanish town, partly because of the data, not only because of the town. Cheap credit and low inflation also lifted Switzerland to the middle on cost of living, although it is the costliest country we cover.</p></section>
<section class="card"><h2>Six fixes, in plain words</h2>
<div class="dd-fix">
<div><b>1. Same ceiling for everyone</b><p>Being first of a long list is not a quality in itself. The top of every country is cut at the same point (the best 1 in 400 places), whether the country has 60 towns or 10,000.</p></div>
<div><b>2. Thin data is not punished</b><p>Where a country's local figures barely differ between towns, its internal order counts a little less (by at most a fifth), so a good town in a country with regional statistics is not buried under towns that simply have more numbers.</p></div>
<div><b>3. Cost of living is the price level</b><p>For households, what counts is what things cost. The national cost score now rests on the price level; inflation and interest rates only nudge it.</p></div>
<div><b>4. Knock-out for cost-first profiles</b><p>Low-income households, budget movers, first-home buyers, single parents and rural-value seekers do not see the costliest countries (national cost score under 30 of 100) in the worldwide and continental top lists. Those towns stay ranked inside their own country.</p></div>
<div><b>5. No score without evidence</b><p>A place only keeps its full distance from the middle if it is measured on what the profile weighs. Each missing criterion pulls the cross-country score towards 50; a criterion known only as a national average counts half. A place measured on less than three quarters of what counts does not enter the worldwide and continental top lists.</p></div>
<div><b>6. Key criteria must be measured</b><p>A criterion carrying a fifth or more of a profile (jobs for business sites, schools for families) is a key criterion. Where a country measures it for most of its places, a place without the figure cannot lead the world lists. Example: Saint-Henri in Quebec, measured on only three of the criteria, no longer tops manufacturing worldwide.</p></div></div>
<p class="small">The result, measured on this build: ${(() => { try { const G = JSON.parse(read('data/rank/global.json')).scopes.world.profiles; let ch = 0, n = 0, c3 = 0, n3 = 0; for (const v of Object.values(G)) { for (const t of v.top.slice(0, 20)) { n++; if (t[0].startsWith('CH:')) ch++; } for (const t of v.top.slice(0, 3)) { n3++; if (t[0].startsWith('CH:')) c3++; } } return `Swiss places hold ${Math.round(100 * ch / n)}% of all worldwide top-20 places (before the fixes: about 21%) and ${Math.round(100 * c3 / n3)}% of the top-3 places (before: 37%), with 1.4% of the places`; } catch (e) { return 'see the Evidence Lab'; } })()}. Agreement with published rankings (EIU liveability, IMD competitiveness, fDi Cities of the Future, Prologis logistics markets, the Bilanz/IAZI Swiss towns ranking) stayed practically the same. Technical form: place level L = 50 + 18 × z(min(p, 1 − 1/800)) × (0.8 + 0.2 × depth), p the percentile inside the country, depth the share of the profile measured at place level; the country's standing on comparable national figures is added as before.</p></section>
<style>.dd-big{font-size:1.25rem;line-height:1.45;color:var(--ink);font-weight:600;max-width:60ch}.dd-fix{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:14px;margin:6px 0 14px}.dd-fix>div{padding:14px 16px;border-radius:12px;background:var(--surface-2,#f3f5f7);border-top:3px solid var(--amber,#E8B53A)}.dd-fix b{display:block;color:var(--ink);margin-bottom:6px}.dd-fix p{margin:0;font-size:.95rem;line-height:1.5;color:var(--ink-2)}</style>
<section class="card"><h2>Every country</h2><p class="small">Median over places. "Own place" includes figures measured for the place itself (municipal statistics) and distances and counts from open map data; "district" is a county or NUTS 3 figure; "region" a state, province or NUTS 2 figure; "modelled" an estimate shown as such on the place page.</p><p class="small dd-key">${DEPTHC.map(([, l, c]) => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;background:${c}"></i>${l}</span>`).join(' &nbsp; ')}</p>
<div class="cmp-tw"><table class="cmp-t dd-t"><thead><tr><th scope="col">Country</th><th scope="col">Measures per place</th><th scope="col">Own place</th><th scope="col">District</th><th scope="col">Region</th><th scope="col">National</th><th scope="col">Modelled</th><th scope="col">Mix</th></tr></thead><tbody>
${rowsD.map(([c, d]) => `<tr><td>${flagImg(c.cc)} <a href="${countryPath(c.cc)}">${esc(c.name)}</a></td><td>${tot(d)}</td><td>${d.local}</td><td>${d.district}</td><td>${d.region}</td><td>${d.national}</td><td>${d.est}</td><td style="min-width:140px">${depthBar(d)}</td></tr>`).join('')}</tbody></table></div>
<p class="dd-leg">${DEPTHC.map(([, l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</p></section>` });
    write('data/depth.json', JSON.stringify(DP)); }
  /* r34 partner programme (owner brief "Partner ecosystem, embeddable widgets"): one builder, used on /embed/ and on five
     partner pages written for the people who would put Nestlyzer on their own site. Each page opens with a live widget
     already filled with real figures, says what the partner gets, and how to install it on the common website builders. */
  const WHO = [['town', 'Town hall or municipality', 'Show your own place and what it does best, with the full profile one click away.'],
    ['agency', 'Relocation and service agency', 'Let clients look up any town in a country or region and see where it is strong.'],
    ['estate', 'Estate agent or property portal', 'Show the best places for families, retirees or commuters in your area.'],
    ['school', 'School, club or association', 'Give newcomers a short, neutral list of good places to live nearby.'],
    ['press', 'Newspaper, magazine or blog', 'Put a live map or ranking in an article; it updates when the data does.'],
    ['operator', 'Business-location or economic-development office', 'Show the strongest locations for a type of company.'],
    ['tourism', 'Tourist office or hotel', 'Show a place’s climate month by month, next to what it is good for.']];
  const BUILDER = (who, cc) => `<section class="card" id="eb" data-w="place" data-who="${who || ''}" data-cc="${cc || 'CH'}"><h2>Build your widget</h2><p class="small">It opens with a real place already filled in. Change anything; the preview is the widget exactly as your visitors will see it.</p>
<div class="eb-grid"><label>You are<select id="eb-who">${WHO.map((w) => `<option value="${w[0]}"${w[0] === who ? ' selected' : ''}>${esc(w[1])}</option>`).join('')}</select></label>
<label>Widget<select id="eb-w"><option value="place">One place: its strengths</option><option value="best">Best places for a profile</option><option value="search">Place search for your area</option><option value="climate">One place: climate month by month</option><option value="compare">Two places side by side</option><option value="map">A map of Europe by district</option></select></label>
<label class="eb-cc">Country<select id="eb-cc"></select></label>
<label class="eb-place">Place<input id="eb-q" type="search" autocomplete="off" placeholder="Type a place name"><input id="eb-id" type="hidden"></label>
<label class="eb-two">Second place<input id="eb-q2" type="search" autocomplete="off" placeholder="Type a place name"><input id="eb-id2" type="hidden"></label>
<label class="eb-best">Profile<select id="eb-p"></select></label>
<label class="eb-reg">Region<select id="eb-r"><option value="">Whole country</option></select></label>
<label class="eb-best">Places shown<select id="eb-n"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></label>
<label class="eb-map">Map<select id="eb-m"><option value="debt">Where governments owe the most (world)</option>${MAPS.map((m) => `<option value="${m.id}">${esc(m.t)}</option>`).join('')}</select></label>
<label>Your heading (optional)<input id="eb-t" type="text" maxlength="80" placeholder="Leave empty for the standard heading"></label>
<label>Size<select id="eb-sz"><option value="standard">Standard</option><option value="compact">Compact</option></select></label>
<label>Colours<select id="eb-th"><option value="light">Light</option><option value="dark">Dark</option></select></label><label>Height<select id="eb-fit"><option value="fixed">Fixed (works on every site)</option><option value="grow">Grows to fit (adds one small script)</option></select></label></div>
<div id="eb-hits" class="eb-hits" aria-live="polite"></div><div id="eb-hits2" class="eb-hits" aria-live="polite"></div><p id="eb-hint" class="small" aria-live="polite"></p>
<div id="eb-out" hidden><h3>Preview</h3><div id="eb-prev" class="eb-prev"></div><h3>Your code</h3><p class="small">Paste it where the widget should appear. The line under the widget names the source and links to the matching page; please keep it.</p>
<textarea id="eb-code" readonly rows="6" aria-label="Widget code"></textarea><p><button type="button" class="btn btn-primary" id="eb-copy">Copy the code</button></p></div></section>
<style>.eb-who{margin:0;padding-left:18px}.eb-who li{margin:4px 0}.eb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px 14px}.eb-grid label{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:14px;min-width:0}.eb-grid select,.eb-grid input{font:inherit;font-weight:400;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);min-width:0;width:100%}
#eb .eb-best,#eb .eb-reg,#eb .eb-place,#eb .eb-two,#eb .eb-map{display:none}#eb[data-w=place] .eb-place,#eb[data-w=climate] .eb-place,#eb[data-w=compare] .eb-place,#eb[data-w=compare] .eb-two,#eb[data-w=best] .eb-best,#eb[data-w=best] .eb-reg,#eb[data-w=search] .eb-reg,#eb[data-w=map] .eb-map{display:flex}#eb[data-w=map] .eb-cc{display:none}
.eb-hits{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.eb-hits small{color:var(--ink-3)}.eb-prev{max-width:900px;margin-bottom:18px}#eb-out h3{margin:16px 0 6px}#eb-code{width:100%;font:13px/1.4 ui-monospace,Menlo,Consolas,monospace;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2,#f3f5f7);color:var(--ink);box-sizing:border-box}
.pt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:14px}.pt-grid a.card{display:block;text-decoration:none;color:inherit}.pt-grid a.card b{display:block;font-size:1.05rem;margin-bottom:4px;color:var(--ink)}.pt-steps li{margin:6px 0}</style>
<script src="/assets/embed-builder.js?v=${VERSION}" defer></script>`;
  const INSTALL = `<section class="card"><h2>Installing it</h2><ol class="pt-steps"><li><b>WordPress:</b> edit the page, add a <i>Custom HTML</i> block, paste the code, publish.</li><li><b>Wix:</b> Add, then <i>Embed code</i>, then <i>Embed HTML</i>; paste the code and stretch the box to the height in the code.</li><li><b>Squarespace:</b> add a <i>Code</i> block, paste the code, save.</li><li><b>Webflow, Jimdo, TYPO3, Drupal and plain HTML:</b> any block that accepts HTML works; the code is a standard iframe plus one link.</li></ol><p class="small">No account, no key, no cookies, no tracking and no advertising in the widget. It reads the same public data as Nestlyzer's pages and updates when they do. A widget is free; please keep the credit line under it. Something missing or wrong? Write to <a href="mailto:info@nestlyzer.com?subject=Nestlyzer%20widget">info@nestlyzer.com</a>.</p></section>`;
  page({ p: '/embed/', title: 'Nestlyzer on your website: free widgets for towns, agencies and media | Nestlyzer',
    desc: `Free widgets for town halls, relocation agencies, estate agents, schools, the press, tourist offices and location offices: a place's strengths, its climate, the best places in a region, a place search, two places side by side or a map of Europe, from ${fmtInt(FACTS.places)} places in ${countries.length} countries.`,
    crumbs: [['Home', '/'], ['Widgets for your website', '/embed/']],
    body: `<h1>Nestlyzer on your website</h1><p class="lede">Show your visitors how places compare, on your own site. Free for town halls, agencies, estate agents, schools, clubs, the press, tourist offices and location offices. The widget updates by itself whenever Nestlyzer's data does, sets no cookies and tracks no one.</p><ul class="ev-list"><li><b>Why add it.</b> Visitors who are weighing a move, a school or a site get an independent comparison on your page instead of leaving to search for one.</li><li><b>It stays right.</b> Figures refresh by themselves whenever Nestlyzer's data does; you never update anything.</li><li><b>Clean and quiet.</b> Carries the Nestlyzer mark and a link to the full evidence, no ads, no cookies, no tracking.</li></ul>
<section class="card"><h2>Who uses it, and for what</h2><ul class="eb-who">${WHO.map((w) => `<li><b>${esc(w[1])}.</b> ${esc(w[2])}</li>`).join('')}</ul><p class="small">Pages written for you: <a href="/partners/municipalities/">town halls</a>, <a href="/partners/relocation/">relocation agencies</a>, <a href="/partners/real-estate/">estate agents</a>, <a href="/partners/business-location/">location offices</a>, <a href="/partners/media/">the press</a>.</p></section>
${BUILDER('town', 'CH')}
${INSTALL}
<section class="card"><h2>Good to know</h2><ul><li>The figures are model results from public statistics, the same as on Nestlyzer's pages, with sources on every place page. They are general information, not advice.</li><li>The quickest way: every place, ranking and country page has an “Add this to your website” button that copies the right code in one click. Places in a top 10 can also show a badge. Logos and ready-made texts are in the <a href="/press/">press kit</a>.</li></ul></section>` });
  const SEG = [
    ['municipalities', 'town', 'Town halls and municipalities', 'Show how your municipality compares, on your own website',
      'Newcomers, families and firms compare places before they move. A widget on the town website answers the question they are already asking, with independent figures you do not have to maintain.',
      [['What residents and newcomers get', 'The place’s strongest profiles in plain words (“top 4% for young families in the country”), how it ranks, and a link to the full profile with every source.'], ['What the town gets', 'Independent, sourced figures for the “Living here” page, updated without staff time, and a neutral comparison that does not read like marketing.'], ['Good places for it', 'The “Living here” or “New residents” page, the economic-development page, the welcome pack PDF (with the link) and the annual report.']],
      'A municipality cannot change its score through the widget, and nothing on Nestlyzer is paid for. If a figure about your town is wrong, write to us with the source and we correct it at the source data.'],
    ['relocation', 'agency', 'Relocation and service agencies', 'Help clients choose where to live, on your own site',
      'International moves start with the question “where, exactly?”. A place search for the region you serve lets clients see each town’s strengths for their kind of household before the first call.',
      [['What clients get', 'A search across every town in your country or region; each result shows the town’s strongest household profiles, its size and a link to the full profile.'], ['What the agency gets', 'A useful tool on the services page, longer visits, better-prepared first meetings, and neutral figures you can point to.'], ['Good places for it', 'The “Where to live” guide, the destination pages for each city, and onboarding e-mails (link to the page with the widget).']],
      'Profiles cover families, single professionals, retired couples, remote workers, commuters and twenty more; the expat-professional profile is a good start for international moves.'],
    ['real-estate', 'estate', 'Estate agents and property portals', 'Put neutral place rankings next to your listings',
      'Buyers buy the place as much as the house. A ranking of the best places for families, retirees or commuters in your area gives your listings context that buyers trust because it is not yours.',
      [['What buyers get', 'The best places in the region for their household, with residents and a link to each place’s profile; or one place’s strengths on a listing page.'], ['What the agency gets', 'Content that keeps buyers on your site, a reason for regional pages to rank, and figures that answer “is this a good area for us?”.'], ['Good places for it', 'Area guides, listing pages (one-place widget), the “Buying in” pages for each town and the newsletter landing page.']],
      'Rankings are country-relative model results from public statistics; Nestlyzer has no house prices and does not value property.'],
    ['business-location', 'operator', 'Location offices, business parks and economic development', 'Show investors where your region is strong',
      'Site-selection starts with a long list. A widget with the strongest locations for a type of company (logistics, manufacturing, data centres, labs, offices and more) shows investors your region’s strengths with figures they can check.',
      [['What investors get', 'The best locations in the country for their type of site, from sixteen business profiles, each with a link to the evidence and sources.'], ['What the region gets', 'Independent support for the investor pitch, a living ranking for the website and the brochure link, and a neutral starting point for the first conversation.'], ['Good places for it', 'The “Why here” page, sector pages, the investor-relations section and conference handouts (with the link).']],
      'Business rankings combine local access, labour and infrastructure with each country’s business climate; the method page explains every weight.'],
    ['media', 'press', 'Newspapers, magazines and blogs', 'Live maps and rankings for your articles',
      'Data stories need charts that stay correct. A map of Europe by district or a regional ranking embedded in an article updates when the data does and credits the source for you.',
      [['What readers get', 'A clear map or ranking with the highest and lowest named, the source and a link to the full data.'], ['What the newsroom gets', 'A ready chart for stories on poverty, income, jobs, ageing, migration and where to live, free to embed, with the method one click away.'], ['Good places for it', 'Data stories, regional comparisons, moving and property sections, and explainers. Quotes and figures are free to use with a link (see the press kit).']],
      'For a story, the press kit has logos, photos and a fact sheet; the key facts page lists every count with its date.']];
  for (const [slug, who, name, h1, lede, items, note] of SEG) page({ p: `/partners/${slug}/`, title: `${h1} | Nestlyzer for ${name.toLowerCase()}`, desc: lede.slice(0, 155),
    crumbs: [['Home', '/'], ['Partners', '/partners/'], [name, `/partners/${slug}/`]],
    body: `<h1>${esc(h1)}</h1><p class="lede">${esc(lede)}</p><div class="pt-grid">${items.map(([t, d]) => `<section class="card"><h2 style="font-size:var(--step-1)">${esc(t)}</h2><p>${esc(d)}</p></section>`).join('')}</div>
${BUILDER(who, 'CH')}${INSTALL}<section class="card"><h2>Worth knowing</h2><p>${esc(note)}</p><p class="small">All widgets and partner pages: <a href="/partners/">Partners</a> · <a href="/embed/">Widget builder</a></p></section>` });
  page({ p: '/partners/', title: 'Partners: put Nestlyzer on your website | Nestlyzer',
    desc: 'Free Nestlyzer widgets for town halls, relocation agencies, estate agents, location offices and the press: what each gets, which widget fits, and how to install it.',
    crumbs: [['Home', '/'], ['Partners', '/partners/']],
    body: `<h1>Partners</h1><p class="lede">Nestlyzer is free and has no paid placements. Organisations that help people and firms choose a place can show its figures on their own websites, at no cost, with a widget that updates itself.</p>
<div class="pt-grid">${SEG.map(([slug, , name, h1, lede]) => `<a class="card" href="/partners/${slug}/"><b>${esc(name)}</b><span class="small">${esc(h1)}</span></a>`).join('')}<a class="card" href="/embed/"><b>Everyone else</b><span class="small">Schools, clubs, tourist offices and hotels: the full widget builder</span></a></div>
<section class="card"><h2>What a partner gets, and what not</h2><ul><li>A free widget, a link to the matching Nestlyzer page and figures with their sources.</li><li>No influence on scores or rankings: nothing on Nestlyzer is paid for, and a widget changes nothing in the data.</li><li>Corrections go through the sources: if a figure is wrong, write with the source and it is fixed for everyone.</li><li>Paid placements on Nestlyzer, if ever offered, are labelled as advertising and kept apart from rankings.</li></ul></section>
${INSTALL}` });
  console.log('embed: ' + files + ' country files, ' + (total / 1e6).toFixed(1) + ' MB');
}
}
// 2.13: Insights, business-location analyses with charts
const INSIGHTS_N = buildInsights({ ROOT, page, esc, fmt, fmtInt, countries, flagImg, appLink, cslug, bizPath, profilePath, PAGES, SITE });
const ATLAS_N = FAST ? 0 : buildAtlas({ ROOT, page, esc, fmt, fmtInt, countries, flagImg, cslug, PAGES, SITE, engine, loadCountry, write });   // r21: country atlas (strategy maps)
console.log('insights pages', INSIGHTS_N.n);
// 404, sitemap(s), robots, manifest
write('ads.txt', ADS_TXT);
write('assets/consent.js', CONSENT_SRC);
/* r21: the compact SEO pages (rankings, directories) load the site stylesheet, so their header uses the same brand classes
   (word mark, colour, fonts); their markup stays compact because there are about 150,000 of them */
fs.mkdirSync(path.join(ROOT, '.cache', 'seo'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '.cache', 'seo', 'chrome.json'), JSON.stringify({ css: '/assets/site.css?v=' + VERSION }));
write('assets/badge.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="132" height="36" viewBox="0 0 132 36" role="img" aria-label="Ranked on Nestlyzer"><rect x=".5" y=".5" width="131" height="35" rx="8" fill="#fff" stroke="#0B2E5C"/><g transform="translate(8 5) scale(.4)"><path d="M32 61.5C26.4 54.6 8.5 41 8.5 25.3 8.5 12.4 19 2.5 32 2.5s23.5 9.9 23.5 22.8C55.5 41 37.6 54.6 32 61.5Z" fill="#0B2E5C"/><ellipse cx="32" cy="21.8" rx="7.2" ry="9" fill="#fff"/><path d="M16.8 24.6h30.4c0 9-6.8 15.4-15.2 15.4s-15.2-6.4-15.2-15.4Z" fill="#F5B700"/></g><text x="38" y="15" font-family="system-ui,Segoe UI,Helvetica,Arial,sans-serif" font-size="9.5" fill="#465467">Ranked on</text><text x="38" y="28" font-family="system-ui,Segoe UI,Helvetica,Arial,sans-serif" font-size="14" font-weight="700" fill="#0B2E5C">Nestlyzer</text></svg>');   // 2.15.30-r5: embeddable badge
write('assets/arms.js', read('src/js/33-emblem-identity.js')+'\n'+read('build/arms.static.js'));    // 2.15.30: coats of arms on static place pages
write('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><script>/* r30: a short place record that is no longer a page of its own opens in the app */(function(){var m=location.pathname.match(new RegExp('^/places/([a-z]{2})/([^/]+)/?$'));if(m&&m[2]!=='page'){var c=m[1].toUpperCase();location.replace('/#/explore?cc='+c+'&sel='+encodeURIComponent(c+':'+decodeURIComponent(m[2])));}})();</script><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | Nestlyzer</title><meta name="robots" content="noindex"><meta name="google-adsense-account" content="${ADS_CLIENT}"><link rel="stylesheet" href="/assets/site.css?v=${VERSION}"><script>${STATIC_JS}</script></head><body>${header(false)}<main class="page"><h1>This page moved or never existed</h1><p class="lede">Search every place on the map instead, or start from a country.</p><p><a class="btn btn-primary" href="/#/explore?cc=CH&p=young_family">Open the map</a> <a class="btn" href="/">Home</a></p></main>${footer()}</body></html>`);
if (!FAST) {
const LM = {}; for (const u of SITEMAP) { const h = LASTMOD_SEEN[u], o = LASTMOD_OLD[u]; LM[u] = [h || (o && o[0]) || '', o && o[0] === h ? o[1] : TODAY]; }
fs.mkdirSync(path.dirname(LASTMOD_FILE), { recursive: true }); fs.writeFileSync(LASTMOD_FILE, JSON.stringify(LM));
// one sitemap per kind of page, listed in the sitemap index (only canonical, indexable pages; at most 45,000 URLs per file)
const kindOf = (u) => u.startsWith('/insights/') ? 'insights' : u === '/' || /^\/(method|legal|about|business)\/$/.test(u) ? 'static' : /^\/(best|business)\//.test(u) ? 'profiles' : (u.match(/\//g) || []).length === 2 ? 'countries' : (u.match(/\//g) || []).length === 3 ? 'regions' : 'places';
const groups = {}; for (const u of SITEMAP) (groups[kindOf(u)] = groups[kindOf(u)] || []).push(u);
const urlset = (list) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${LM[u][1]}</lastmod></url>`).join('\n')}\n</urlset>\n`;
const files = []; for (const k of ['static', 'insights', 'profiles', 'countries', 'regions', 'places']) { const L = groups[k] || []; for (let i = 0; i < L.length; i += 45000) { const part = L.slice(i, i + 45000), name = `sitemap-${k}${i ? '-' + (i / 45000 + 1) : ''}.xml`; write(name, urlset(part)); files.push([name, part.reduce((m, u) => LM[u][1] > m ? LM[u][1] : m, '')]); } }
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map(([n, d]) => `<sitemap><loc>${SITE}/${n}</loc><lastmod>${d}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>\n`);
}
// r22: every page gets the same header and footer. The compact pages ship a small crawlable header; top.js (loaded on all of them)
if (!FAST) { const {buildAtlasExplorer}=await import('./build_atlas_explorer.mjs'); buildAtlasExplorer(ROOT); } // Atlas Explorer additive hook
// swaps in the site header and footer, so a visitor sees one design everywhere. The theme switch needs the full page's script, so it is left out there.
write('assets/top.js', 'window.__NZS=' + JSON.stringify(STUDIO_LINE) + ';window.__NZH=' + JSON.stringify(header(false).replace(/<button[^>]*data-theme-toggle[\s\S]*?<\/button>/, '')) + ';window.__NZF=' + JSON.stringify(footer().replace(/<button[^>]*data-privacy[\s\S]*?<\/button>/, '')) + ';\n' + read('src/top/top.js'));   // r8: back-to-top button for every page that loads it
write('robots.txt', `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: anthropic-ai\nUser-agent: CCBot\nUser-agent: Google-Extended\nUser-agent: Applebot-Extended\nUser-agent: Bytespider\nUser-agent: meta-externalagent\nUser-agent: cohere-training-data-crawler\nUser-agent: Diffbot\nUser-agent: omgili\nUser-agent: Timpibot\nUser-agent: ImagesiftBot\nDisallow: /\n\n# Text and data mining rights reserved (Art. 4(3) EU Directive 2019/790); terms: https://nestlyzer.com/legal/#terms\nSitemap: ${SITE}/sitemap.xml\n`);
// r8 (owner IP rule): machine-readable text-and-data-mining reservation (W3C TDMRep)
write('.well-known/tdmrep.json', JSON.stringify([{ location: '/', 'tdm-reservation': 1, 'tdm-policy': SITE + '/legal/#terms' }]));
write('sw.js', SW_SRC.replace(/__VERSION__/g, VERSION));
write('offline.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline | Nestlyzer</title><meta name="robots" content="noindex"><link rel="stylesheet" href="/assets/site.css?v=${VERSION}"></head><body><main class="page"><h1>You are offline</h1><p class="lede">Nestlyzer needs a connection for the first visit to each country. Places you have opened before still work. Check your connection and <a href="/">try again</a>.</p></main></body></html>`);
write('site.webmanifest', JSON.stringify({ id: '/', name: 'Nestlyzer: find where you fit', short_name: 'Nestlyzer', description: `Find where you fit: rank places in ${countries.length} countries for your household or your business site.`, lang: 'en', dir: 'ltr', scope: '/', start_url: '/?source=app', display: 'standalone', display_override: ['standalone', 'minimal-ui'], orientation: 'any', categories: ['lifestyle', 'travel', 'business', 'utilities'], launch_handler: { client_mode: ['navigate-existing', 'auto'] }, handle_links: 'preferred', prefer_related_applications: false, background_color: '#F2F4F0', theme_color: '#0B2E5C',
  shortcuts: [{ name: 'Explore the map', short_name: 'Map', url: '/#/explore?cc=CH&p=young_family' }, { name: 'My shortlist', short_name: 'Shortlist', url: '/#/explore?cc=CH&p=young_family&lt=saved' }, { name: 'Best places for families', short_name: 'Families', url: profilePath('young_family') }, { name: 'Business sites', short_name: 'Business', url: '/#/explore?cc=DE&p=biz_manufacturing' }, { name: 'Insights', short_name: 'Insights', url: '/insights/' }],
  icons: [{ src: '/assets/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/assets/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/assets/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1));
write('CNAME', 'nestlyzer.com\n');
write('.nojekyll', '\n');
// r16: "Today on Nestlyzer" on the home page: a place of the day (its own two-paragraph story) and a chart of the day
{ const hsh = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const byCc = {}; for (const e of TODAY_POOL) (byCc[e.cc] = byCc[e.cc] || []).push(e);
  for (const k in byCc) byCc[k].sort((a, b) => hsh(a.id) - hsh(b.id));
  const order = Object.keys(byCc).sort((a, b) => hsh(a) - hsh(b)), places = [];
  for (let i = 0; places.length < 730 && order.some((k) => byCc[k].length > i); i++) for (const k of order) if (byCc[k][i] && places.length < 730) places.push(byCc[k][i]);
  const charts = []; const ID = path.join(ROOT, 'insights');
  if (fs.existsSync(ID)) for (const d of fs.readdirSync(ID).sort()) { if (!/^(change|links)-/.test(d)) continue; const f = path.join(ID, d, 'index.html'); if (!fs.existsSync(f)) continue; const h = fs.readFileSync(f, 'utf8');
    const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1], ds = (h.match(/<meta name="?description"? content="([^"]*)"/) || [])[1]; if (t && /viewBox="0 0 380 430"/.test(h)) { const un = (x) => String(x || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
      /* r31 (owner: the chart of the day needs a real explanation): the chart's own reading and caption, and the chapter's opening, travel with it */
      const k = h.indexOf('viewBox="0 0 380 430"'), fg = h.slice(h.lastIndexOf('<figure', k), h.indexOf('</figure>', k)), cut = (x, n) => { x = un(x); if (x.length <= n) return x; const j = x.lastIndexOf('. ', n); return j > 80 ? x.slice(0, j + 1) : x.slice(0, n).replace(/\s+\S*$/, '') + '…'; };
      const what = cut(((fg.match(/<p class="ins-read">([\s\S]*?)<\/p>/) || [])[1] || '').replace(/^<b>What it shows\.<\/b>\s*/, '') + ' ' + ((fg.match(/<p class="ins-cap">([\s\S]*?)<\/p>/) || [])[1] || ''), 520), why = cut((h.match(/<p class="lede">([\s\S]*?)<\/p>/) || [])[1], 260);
      charts.push(['/insights/' + d + '/', un(t.replace(/ \| Nestlyzer$/, '')), un(ds), why, what]); } }
  charts.sort((a, b) => hsh(a[0]) - hsh(b[0]));
  write('data/today.json', JSON.stringify({ v: VERSION, places: places.map((e) => [e.id, e.cc, e.n, e.c, e.h, e.t, e.u, e.b]), charts }));
  write('assets/today.js', read('src/today/today.js'));
  // the home page carries today's selection as plain HTML (readable without JavaScript); the script swaps in the visitor's day
  const day = Math.floor(Date.now() / 864e5), P = places.length ? places[(day * 7919) % places.length] : null, C = charts.length ? charts[day % charts.length] : null;
  const ph = P ? `<h3><a href="${P.h}">${flagImg(P.cc, 16)} ${esc(P.n)}</a></h3><p class="td-meta">${esc(P.c)}${P.b ? ' · best for ' + esc(P.b) : ''}</p><p>${P.t}</p><p>${P.u}</p><a class="td-more" href="${P.h}">Read the full page on ${esc(P.n)}</a>` : '';
  const chh = C ? `<a class="td-t" href="${C[0]}"><b>${esc(C[1])}</b><span>${esc(C[2])}</span></a>${C[3] || C[4] ? `<div class="td-why">${C[3] ? `<p><b>Why it matters.</b> ${esc(C[3])}</p>` : ''}${C[4] ? `<p><b>What the chart shows.</b> ${esc(C[4])}</p>` : ''}</div>` : ''}` : '';
  const home = path.join(ROOT, 'index.html'); if (fs.existsSync(home)) { const hh = fs.readFileSync(home, 'utf8'); if (hh.includes('__TODAY_PLACE__')) fs.writeFileSync(home, hh.replace('__TODAY_PLACE__', ph).replace('__TODAY_CHART__', chh)); }
  console.log('today: ' + places.length + ' places, ' + charts.length + ' charts'); }
// 2.15.1: content fingerprints. SHA-256 of every published data file, so anyone can check that a figure was not changed after release
{ const fp = {}, walk = (d) => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = d + '/' + f, st = fs.statSync(path.join(ROOT, p)); if (st.isDirectory()) walk(p); else if (f !== 'fingerprints.json' && !/^data\/(audit|downloads)\//.test(p)) fp[p] = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex'); } };
  // Fingerprint the complete public data tree after page generators have finished.
  if (fs.existsSync(path.join(ROOT, 'data'))) walk('data');
  write('data/fingerprints.json', JSON.stringify({ version: VERSION, algorithm: 'SHA-256', files: fp })); }
/* r19 (audit NZ9-13): the live site names its release tag, so the deploy guide's version check is one line */
const RELEASE_TAG = (() => { try { return fs.readFileSync(path.join(ROOT, 'build', 'release_tag.txt'), 'utf8').trim(); } catch (e) { return ''; } })();
write('VERSION.txt', `Nestlyzer ${VERSION}\nrelease ${RELEASE_TAG}\nbuilt ${new Date().toISOString()}\ndata ${meta.v}\npages ${SITEMAP.length}\n`);
console.log(`built ${SITEMAP.length} pages, index ${Math.round(shell.length / 1024)} KB (js ${Math.round(B.js.length / 1024)} KB, css ${Math.round(B.css.length / 1024)} KB), hero ${hero.kb} KB in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (FULLSEO && process.env.NZ_NATIVE_ONLY !== '1') {   // coordinator runs postprocessing after the native process ends
  const { spawnSync } = await import('node:child_process');
  for (const a of [['build/seo_expand.mjs', '--root', '.', '--out', '.', '--cache', '.cache/seo'], ['build/fingerprint_data.mjs']]) {
    const r = spawnSync(process.execPath, a, { cwd: ROOT, stdio: 'inherit', env: process.env });
    if (r.status !== 0) throw new Error('SEO step failed: ' + a[0]);
  }
}
