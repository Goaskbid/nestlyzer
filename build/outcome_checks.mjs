/* r35 Evidence Lab, "Do the scores match the real world?" (owner, 12 Dec 2026: "the evidence lab needs to be much bigger and
   add relevance to our proprietary scores across all profiles and especially in b2b").
   For every public profile (households and business sites) and every European country, the Fit Score of each place is set
   against observed facts that are NOT inputs of any score: EU Census 2021 (age mix, new arrivals, people born abroad, people
   in work), the EU degree of urbanisation, GISCO hospitals and schools, DVF sale prices (France), data centres (Wikidata) and
   internet exchanges (Wikipedia). Each check states the direction we expect and why; the result is a rank correlation inside
   each country (Spearman), its median across countries, the share of countries that agree, and the top tenth against the
   rest. Failures are shown as they are. */
import fs from 'node:fs';
import path from 'node:path';

const M = {
  kids: ['Children under 15', '%', (r) => r.x && r.x.c21_kids, 'Census 2021'],
  old: ['Residents 65 and over', '%', (r) => r.x && r.x.c21_old, 'Census 2021'],
  moved: ['New arrivals within a year', '%', (r) => r.x && r.x.c21_moved, 'Census 2021'],
  abroad: ['Arrived from abroad within a year', '%', (r) => r.x && r.x.c21_abroad, 'Census 2021'],
  born: ['Born abroad', '%', (r) => r.x && r.x.c21_foreign, 'Census 2021'],
  work: ['In work per 100 aged 15 to 64', '', (r) => r.x && r.x.c21_work, 'Census 2021'],
  urban: ['How urban (EU degree of urbanisation)', 'class', (r) => r.x && [1, 2, 3].includes(r.x.degurba) ? 4 - r.x.degurba : null, 'Eurostat DEGURBA'],
  hosp: ['Distance to the nearest hospital', 'km', (r) => r.x && r.x.hosp_km, 'GISCO'],
  school: ['Distance to the nearest secondary school', 'km', (r) => r.x && r.x.school2_km, 'GISCO'],
  price: ['Home sale prices per m²', 'EUR', (r) => r.x && r.x.dvf_m2, 'DVF, France'],
  dc: ['Data centres within 50 km', '', (r) => r._dc, 'Wikidata'],
  ixp: ['Internet exchange within 60 km', 'share', (r) => r._ixp, 'Wikipedia']
};
// [measure, expected direction, why]
const C = {
  young_family: [['kids', 1, 'families settle where children already are'], ['school', -1, 'a secondary school close by'], ['moved', 1, 'young families move']],
  low_income: [['price', -1, 'homes cost less'], ['hosp', -1, 'services within reach']],
  single_parent: [['school', -1, 'school close by'], ['hosp', -1, 'care close by'], ['price', -1, 'homes cost less']],
  pensioner: [['old', 1, 'retirees already live there'], ['hosp', -1, 'a hospital close by']],
  early_retiree: [['old', 1, 'retirees already live there'], ['price', -1, 'homes cost less']],
  young_professional: [['moved', 1, 'young people move in'], ['urban', 1, 'jobs and city life'], ['work', 1, 'a working labour market']],
  dinks: [['urban', 1, 'city life'], ['moved', 1, 'people move in'], ['price', 1, 'demand shows in prices']],
  remote: [['moved', 1, 'people move in'], ['price', -1, 'space costs less']],
  commuter: [['work', 1, 'people in work'], ['moved', 1, 'people move in']],
  car_free: [['urban', 1, 'dense places'], ['school', -1, 'services on foot']],
  student: [['urban', 1, 'university towns are urban'], ['moved', 1, 'students move in']],
  first_home: [['price', -1, 'homes cost less'], ['kids', 1, 'young households']],
  budget: [['price', -1, 'homes cost less'], ['urban', -1, 'smaller places cost less']],
  urban: [['urban', 1, 'it is a city'], ['born', 1, 'international mix'], ['moved', 1, 'people move in']],
  expat_professional: [['born', 1, 'international residents'], ['abroad', 1, 'people arrive from abroad'], ['urban', 1, 'cities']],
  healthcare_first: [['hosp', -1, 'a hospital close by'], ['old', 1, 'older people live there']],
  nature: [['urban', -1, 'away from cities'], ['price', -1, 'land costs less']],
  sun_retiree: [['old', 1, 'retirees live there'], ['abroad', 1, 'retirees arrive from abroad']],
  cross_border: [['abroad', 1, 'people arrive from abroad'], ['born', 1, 'border regions mix']],
  outdoor: [['urban', -1, 'away from cities']],
  rural_value: [['urban', -1, 'rural'], ['price', -1, 'homes cost less']],
  hnw: [['price', 1, 'wealth shows in prices'], ['born', 1, 'international residents']],
  climate: [['moved', 1, 'people move in']],
  coastal: [['price', 1, 'coasts are sought after'], ['moved', 1, 'people move in']],
  business_owner: [['work', 1, 'an active local economy'], ['moved', 1, 'people move in']],
  digital_native: [['urban', 1, 'cities'], ['ixp', 1, 'an internet exchange close by'], ['moved', 1, 'people move in']],
  biz_manufacturing: [['work', 1, 'a working labour pool'], ['born', 1, 'international engineers']],
  biz_logistics: [['work', 1, 'a working labour pool'], ['moved', 1, 'workers move in']],
  biz_tech: [['ixp', 1, 'an internet exchange close by'], ['born', 1, 'international talent'], ['urban', 1, 'talent lives in cities']],
  biz_services: [['urban', 1, 'clients and staff in cities'], ['work', 1, 'a working labour pool'], ['moved', 1, 'talent moves in']],
  biz_lab: [['born', 1, 'international researchers'], ['urban', 1, 'university cities'], ['hosp', -1, 'hospitals close by']],
  biz_hq: [['urban', 1, 'headquarters sit in cities'], ['born', 1, 'international staff'], ['price', 1, 'prime locations cost more']],
  biz_port_industry: [['work', 1, 'a working labour pool'], ['abroad', 1, 'workers arrive from abroad']],
  biz_energy_intensive: [['urban', -1, 'space outside cities'], ['price', -1, 'land costs less']],
  biz_datacenter: [['dc', 1, 'data centres already cluster there'], ['ixp', 1, 'an internet exchange close by']],
  biz_pharma_production: [['work', 1, 'a working labour pool'], ['born', 1, 'international staff']],
  biz_finance: [['urban', 1, 'finance sits in cities'], ['born', 1, 'international staff'], ['price', 1, 'prime locations cost more']],
  biz_semis: [['work', 1, 'a working labour pool'], ['born', 1, 'international engineers']],
  biz_auto: [['work', 1, 'a working labour pool']],
  biz_cleantech: [['work', 1, 'a working labour pool'], ['moved', 1, 'talent moves in']],
  biz_media: [['urban', 1, 'media sit in cities'], ['born', 1, 'international staff'], ['ixp', 1, 'an internet exchange close by']],
  biz_clinic: [['hosp', -1, 'hospitals close by'], ['old', 1, 'older patients']],
  // r38: retail and labour-intensive manufacturing
  biz_bigbox: [['kids', 1, 'families furnish homes'], ['moved', 1, 'new households furnish homes'], ['urban', -1, 'retail parks sit outside cores']],
  biz_mfg_labour: [['work', 1, 'a working labour pool'], ['price', -1, 'land and living cost less']],
  biz_shop: [['price', 1, 'prime streets sit where homes cost most'], ['born', 1, 'an international clientele'], ['urban', 1, 'luxury sits in big cities']],
};
const EUROPE = new Set(['AL', 'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK']);

function ranks(a) { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; const m = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[o[k][1]] = m; i = j + 1; } return r; }
function spearman(x, y) { const a = ranks(x), b = ranks(y), n = a.length, ma = (n + 1) / 2; let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - ma); sa += (a[i] - ma) ** 2; sb += (b[i] - ma) ** 2; } return sa && sb ? s / Math.sqrt(sa * sb) : 0; }
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; };

export function outcomeChecks({ ROOT, countries, loadRecs, RANK, engine, order, bizOrder, esc }) {
  const IN = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/source/internet_nodes.json'), 'utf8')), DCs = IN.dc || [], IXs = IN.ixp || [];
  const km = (a, b, c, d) => { const p = Math.PI / 180, x = Math.sin((c - a) * p / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin((d - b) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(Math.min(1, x))); };
  const profiles = [...order, ...bizOrder].filter((k) => C[k] && engine.profiles[k]);
  const acc = {}; for (const p of profiles) for (const [m] of C[p]) acc[p + '|' + m] = { rho: [], agree: 0, n: 0, places: 0, top: [], rest: [] };
  for (const c of countries) {
    if (!EUROPE.has(c.cc) || !RANK[c.cc]) continue;
    let recs; try { recs = loadRecs(c.cc); } catch (e) { continue; }
    const dcs = DCs, near = (L, r, R) => { let n = 0; for (const d of L) if (Math.abs(d.lat - r.lat) < R / 100 && km(r.lat, r.lon, d.lat, d.lon) <= R) n++; return n; };
    for (const r of recs) { if (!Number.isFinite(r.lat)) continue; r._dc = near(dcs, r, 50); r._ixp = near(IXs, r, 60) ? 1 : 0; }
    for (const p of profiles) {
      let R = RANK[c.cc][p];
      if (!R || !R.byId) {   // business profiles keep only their top ten after the build's ranking step, so score them here
        let res; try { res = engine.rank(recs, p, { country: c.cc, subRanks: false }); } catch (e) { continue; }
        const byId = {}; for (const x of res.scored || []) if (x.r && Number.isFinite(x.overall)) byId[x.r.id] = { score: x.overall };
        R = { byId }; if (!Object.keys(byId).length) continue;
      }
      for (const [m, dir] of C[p]) {
        const xs = [], ys = [];
        for (const r of recs) { const b = R.byId[r.id], v = M[m][2](r); if (b && Number.isFinite(b.score) && v != null && Number.isFinite(v)) { xs.push(b.score); ys.push(v); } }
        if (xs.length < 40) continue;
        const ys0 = new Set(ys); if (ys0.size < (m === 'ixp' ? 2 : 3)) continue;
        const rho = spearman(xs, ys), a = acc[p + '|' + m]; a.rho.push(rho); a.n++; a.places += xs.length; if (rho * dir > 0) a.agree++;
        const cut = xs.slice().sort((u, v) => v - u)[Math.max(0, Math.floor(xs.length / 10) - 1)];
        xs.forEach((s, i) => (s >= cut ? a.top : a.rest).push(ys[i]));
      }
    }
  }
  const rows = [], json = []; let sup = 0, tot = 0;
  for (const p of profiles) for (const [m, dir, why] of C[p]) {
    const a = acc[p + '|' + m]; if (!a.n) continue;
    const r = med(a.rho), share = a.agree / a.n, t = med(a.top), o = med(a.rest), v = a.n < 3 ? 'indicative' : r * dir >= 0.05 && share >= 0.6 ? 'supports' : Math.abs(r) < 0.05 || (r * dir > 0 && share < 0.6) ? 'no clear link' : 'against';   // one or two countries (French prices) are shown but not counted
    if (v !== 'indicative') { tot++; if (v === 'supports') sup++; }
    json.push({ profile: p, measure: m, expected: dir, median_rho: +r.toFixed(3), countries: a.n, agree: a.agree, places: a.places, top10: t, rest: o, verdict: v });
    const f = (x) => x == null ? '–' : M[m][1] === 'share' ? Math.round(x * 100) + '%' : Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-GB') : (Math.round(x * 10) / 10).toString();
    rows.push(`<tr data-v="${v}"><th scope="row">${esc(engine.profiles[p].name)}${/^biz_/.test(p) ? ' <span class="chip">business</span>' : ''}</th><td>${esc(M[m][0])}<span class="small"> (${esc(M[m][3])}); expected ${dir > 0 ? 'higher' : 'lower'}: ${esc(why)}</span></td><td class="num"><span class="oc-bar" aria-hidden="true"><i style="${r * dir >= 0 ? 'left:50%' : 'right:50%'};width:${Math.min(50, Math.abs(r) * 50).toFixed(0)}%;background:${r * dir >= 0.05 ? '#1e7f5c' : r * dir <= -0.05 ? '#b0222f' : '#9aa3ab'}"></i></span>${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(2)}</td><td class="num">${a.agree} of ${a.n}</td><td class="num">${f(t)} vs ${f(o)}</td><td><span class="oc-v oc-${v.replace(/ /g, '-')}">${v === 'supports' ? '✓ supports' : v === 'against' ? '✗ against' : v === 'indicative' ? '◇ ' + (a.n === 1 ? 'one country' : 'two countries') + ', not counted' : '○ no clear link'}</span></td></tr>`);
  }
  const nNo = json.filter((x) => x.verdict === 'no clear link').length, nAg = json.filter((x) => x.verdict === 'against').length, bizN = json.filter((x) => /^biz_/.test(x.profile)), bizS = bizN.filter((x) => x.verdict === 'supports').length;
  const ex = json.filter((x) => x.verdict === 'supports' && x.countries >= 10).sort((a, b) => Math.abs(b.median_rho) - Math.abs(a.median_rho))[0];
  const exS = ex ? `In ${ex.agree} of ${ex.countries} European countries, places that score higher for <b>${esc(engine.profiles[ex.profile].name.toLowerCase())}</b> really do have ${ex.expected > 0 ? 'more' : 'less'} of this: ${esc(M[ex.measure][0].charAt(0).toLowerCase() + M[ex.measure][0].slice(1))}.` : '';
  const html = `<section class="card oc" id="outcomes"><h2>Do the scores match the real world?</h2>
<p class="oc-lead">A score is only useful if it points to places that are what it promises. So we test every profile against facts that no score uses: who actually lives in a place and who moved there (EU Census 2021), how urban it is, how far the nearest hospital and secondary school are, what homes sell for, and where data centres and internet exchanges are.</p>
<div class="oc-tiles"><div class="oc-t1"><b>${sup}</b><span>of ${tot} checks support the scores</span></div><div class="oc-t2"><b>${bizS} of ${bizN.length}</b><span>for business sites</span></div><div class="oc-t3"><b>${nNo}</b><span>show no clear link</span></div><div class="oc-t4"><b>${nAg}</b><span>point the other way, shown openly</span></div></div>
${exS ? `<p class="oc-ex">Example: ${exS}</p>` : ''}
<details class="oc-how"><summary>How the test works, in four sentences</summary><p>For each profile we write down in advance what we expect: places that suit young families should have more children, places that suit retirees should have a hospital nearby, places for tech offices should have an internet exchange close by. Inside each country we then check whether places with a higher Fit Score really have more (or less) of that fact. The number shown is the typical strength of that link across countries, from −1 (always the opposite) through 0 (no link) to +1 (always as expected), and how many countries agree. "Top tenth vs rest" compares the best-scoring tenth of places with all the others.</p><p class="small">Technically: Spearman rank correlation inside each European country with at least 40 places that have both figures, the median across countries, and the median of the fact in the top tenth against the rest. A check counts as support when the typical correlation is at least 0.05 in the expected direction and at least six in ten countries agree. Evidence, not proof: a profile can be right for reasons a census does not see.</p></details>
<div class="oc-f" role="group" aria-label="Show"><button type="button" class="on" data-f="all">All checks</button><button type="button" data-f="biz">Business sites</button><button type="button" data-f="hh">Households</button><button type="button" data-f="against">Only "against"</button></div>
<div class="cmp-tw"><table class="cmp-t oc-t"><thead><tr><th scope="col">Profile</th><th scope="col">Observed fact</th><th scope="col">Correlation</th><th scope="col">Countries agreeing</th><th scope="col">Top tenth vs rest</th><th scope="col">Result</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<style>.oc-t th,.oc-t td{text-align:left;vertical-align:top;padding:8px;border-bottom:1px solid var(--line)}.oc-t td.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.oc-t .small{display:block;color:var(--ink-3)}.oc-v{font-weight:700;white-space:nowrap}.oc-supports{color:#1e7f5c}.oc-against{color:#b0222f}.oc-no-clear-link,.oc-indicative{color:#6a7682}
.oc-lead{font-size:1.05rem;line-height:1.55;max-width:70ch}.oc-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px;margin:14px 0}.oc-tiles>div{padding:14px;border-radius:12px;background:var(--surface-2,#f3f5f7)}.oc-tiles b{display:block;font-size:1.7rem;line-height:1.1;font-variant-numeric:tabular-nums}.oc-tiles span{font-size:.9rem;color:var(--ink-2)}.oc-t1 b,.oc-t2 b{color:#1e7f5c}.oc-t3 b{color:#6a7682}.oc-t4 b{color:#b0222f}.oc-ex{padding:10px 14px;border-left:3px solid #1e7f5c;background:var(--surface-2,#f3f5f7);border-radius:0 10px 10px 0}.oc-how{margin:10px 0 14px}.oc-how summary{cursor:pointer;font-weight:600}.oc-bar{display:inline-block;position:relative;width:60px;height:8px;margin-right:6px;border-radius:4px;background:#e6eaee;vertical-align:middle}.oc-bar i{position:absolute;top:0;bottom:0;border-radius:4px}.oc-bar::after{content:'';position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:#9aa3ab}
.oc-f{display:inline-flex;flex-wrap:wrap;gap:4px;padding:4px;border:1px solid var(--line);border-radius:999px;margin:6px 0 12px}.oc-f button{font:inherit;font-size:.9rem;font-weight:600;border:0;background:transparent;color:var(--ink-2);padding:6px 14px;border-radius:999px;cursor:pointer;min-height:36px}.oc-f button.on{background:var(--ink,#0B2E5C);color:#fff}</style>
<script>(function(){var s=document.getElementById('outcomes');if(!s)return;s.querySelector('.oc-f').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var f=b.dataset.f;[].forEach.call(s.querySelectorAll('.oc-f button'),function(x){x.classList.toggle('on',x===b);});[].forEach.call(s.querySelectorAll('tbody tr'),function(tr){var biz=!!tr.querySelector('.chip');tr.hidden=f==='biz'?!biz:f==='hh'?biz:f==='against'?tr.dataset.v!=='against':false;});});})();</script></section>`;
  return { html, json: { schema: 'nz-outcome-checks-1', built_from: 'Fit Scores against EU Census 2021, DEGURBA, GISCO, DVF, Wikidata, Wikipedia', supports: sup, checks: tot, rows: json } };
}
