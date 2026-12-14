/* r40 "On the ground" (owner, 14 Dec 2026: "strengthen evidence for all our profiles and visualise this nicely ... add what you
   found also to the maps"): the real records near a place from the yearly intake (build/build_evidence.py): plants and large
   companies with their opening and closing years, international schools and kindergartens, hospitals, coworking spaces,
   luxury-house stores and embassies. Each line names the record, its distance and its source (Wikidata or OpenStreetMap).
   The files are small and loaded only when a place opens: data/ev/<cc>/<crc32(oid) % 16>.json. */
var GROUND = {}, GCRC = null;
var GKIND = { plant: ['🏭', 'Plants and large companies', 'within 25 km'], sch: ['🎓', 'International schools and kindergartens', 'within 10 km'], hosp: ['🏥', 'Hospitals', 'within 15 km'],
  cow: ['💻', 'Coworking spaces', 'within 10 km'], lux: ['💎', 'Luxury-house stores', 'within 3 km'], emb: ['🏛', 'Embassies and consulates', 'within 20 km'] };
// which records matter first for the chosen profile (the rest follow)
var GFIRST = { expat_professional: ['sch', 'emb', 'hosp'], hnw: ['sch', 'lux', 'hosp'], young_family: ['sch', 'hosp'], single_parent: ['sch', 'hosp'], pensioner: ['hosp'], healthcare_first: ['hosp'], sun_retiree: ['hosp'],
  early_retiree: ['hosp'], remote: ['cow'], digital_native: ['cow'], young_professional: ['cow'], biz_shop: ['lux'], biz_clinic: ['hosp'], biz_tech: ['cow', 'plant'], biz_hq: ['emb', 'plant'] };
function gcrc(s) {
  if (!GCRC) { GCRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; GCRC[n] = c >>> 0; } }
  var crc = 0xFFFFFFFF, b = unescape(encodeURIComponent(s));
  for (var i = 0; i < b.length; i++) crc = GCRC[(crc ^ b.charCodeAt(i)) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function groundLoad(r) {
  var x = r.x || {}; if (!['ev_sch', 'ev_hosp', 'ev_cow', 'ev_lux', 'ev_emb', 'ev_plant'].some(function (k) { return x[k] > 0; })) return Promise.resolve(null);
  var k = r.country + '/' + (gcrc(String(r.oid)) % 16);
  return (GROUND[k] = GROUND[k] || getJSON('/data/ev/' + k + '.json?v=__VERSION__').catch(function () { delete GROUND[k]; return null; })).then(function (D) { return D && D[String(r.oid)] || null; });
}
function groundOrder() {
  var f = GFIRST[S.profile] || (isBizKey(S.profile) ? ['plant'] : []);
  return f.concat(Object.keys(GKIND).filter(function (k) { return f.indexOf(k) < 0; }));
}
function groundSrc(id) {
  var m = String(id).match(/^wd:(Q\d+)$/); if (m) return ['https://www.wikidata.org/wiki/' + m[1], 'Wikidata'];
  m = String(id).match(/^osm:([nwr])(\d+)$/); if (m) return ['https://www.openstreetmap.org/' + { n: 'node', w: 'way', r: 'relation' }[m[1]] + '/' + m[2], 'OpenStreetMap'];
  return null;
}
function groundHTML(r) {
  var x = r.x || {}, any = ['ev_sch', 'ev_hosp', 'ev_cow', 'ev_lux', 'ev_emb', 'ev_plant'].some(function (k) { return x[k] > 0; });
  if (!any) return '';
  setTimeout(function () { groundFill(r); }, 0);
  return '<section class="sec ground" data-ground="' + esc(r.id) + '"><h3>On the ground</h3><p class="sub">Real places near ' + esc(stripParen(r.name)) + ' from open records, nearest first. Each links to its source. <a href="/evidence-lab/#on-the-ground">How the Evidence Lab works</a></p><div class="gr-body"><div class="skeleton"><i></i><i></i></div></div></section>';
}
function groundFill(r) {
  groundLoad(r).then(function (E) {
    var box = document.querySelector('[data-ground="' + (window.CSS && CSS.escape ? CSS.escape(r.id) : r.id) + '"] .gr-body'); if (!box) return;
    if (!E) { box.closest('.ground').remove(); return; }
    var x = r.x || {}, Y = new Date().getFullYear(), cnt = { plant: x.ev_plant, sch: x.ev_sch, hosp: x.ev_hosp, cow: x.ev_cow, lux: x.ev_lux, emb: x.ev_emb };
    var mom = (x.ev_open || x.ev_close) ? '<p class="gr-mom">' + (x.ev_open ? '<span class="up">▲ ' + x.ev_open + ' opened</span>' : '') + (x.ev_close ? '<span class="dn">▼ ' + x.ev_close + ' closed</span>' : '') + ' <small>plants within 25 km, last five years</small></p>' : '';
    box.innerHTML = mom + groundOrder().filter(function (k) { return E[k] && E[k].length; }).map(function (k) {
      var K = GKIND[k];
      return '<div class="gr-k"><h4><span aria-hidden="true">' + K[0] + '</span> ' + esc(K[1]) + ' <small>' + fmtInt(cnt[k] || E[k].length) + ' ' + esc(K[2]) + '</small></h4><ul>' + E[k].map(function (e) {
        var s = groundSrc(e[2]), yr = e[5] ? ' <em class="dn">closed ' + e[5] + '</em>' : (e[4] && e[4] >= Y - 5 ? ' <em class="up">opened ' + e[4] + '</em>' : '');
        return '<li><span class="gn">' + esc(e[0]) + yr + (e[6] && k === 'plant' && e[6] !== e[0] ? ' <small>' + esc(e[6]) + '</small>' : '') + '</span><span class="gd">' + trim0(fmt(e[1], 1)) + ' km</span>' + (s ? '<a class="gs" href="' + esc(s[0]) + '" target="_blank" rel="noopener">' + s[1] + '</a>' : '') + '</li>';
      }).join('') + '</ul></div>';
    }).join('') + '<p class="small muted">Records from Wikidata (CC0) and OpenStreetMap (© OpenStreetMap contributors, ODbL), collected once a year; straight-line distances. A missing record means none is mapped, not that none exists.</p>';
  });
}
function groundPins(r, tok) {
  if (!MAP || !fin(r.lat)) return;
  groundLoad(r).then(function (E) {
    if (!E || S.selected !== r.id || (tok && tok !== MAPSTATE.ancTok)) return;
    groundOrder().slice(0, 2).forEach(function (k) {
      (E[k] || []).slice(0, 3).forEach(function (e) {
        var p = e[7]; if (!p) return;
        addMarker([p[0], p[1]], 'anc ev', GKIND[k][0], GKIND[k][1].replace(/s and .*|s$/, '') + ': ' + e[0] + ' (' + trim0(fmt(e[1], 1)) + ' km)', function () { var s = groundSrc(e[2]); if (s) window.open(s[0], '_blank', 'noopener'); });
      });
    });
    if (typeof declutterMarkers === 'function') declutterMarkers();
  });
}
(function () { var st = document.createElement('style'); st.textContent = ".ground .gr-k{margin:10px 0 6px}.ground h4{margin:0 0 4px;font-size:var(--step-0)}.ground h4 small{color:var(--ink-3);font-weight:400;margin-left:4px}.ground ul{list-style:none;margin:0;padding:0}.ground li{display:grid;grid-template-columns:1fr auto auto;gap:10px;align-items:baseline;padding:5px 0;border-bottom:1px solid var(--line)}.ground .gn{overflow-wrap:anywhere}.ground .gn small{color:var(--ink-3)}.ground .gd{font-variant-numeric:tabular-nums;color:var(--ink-2)}.ground .gs{font-size:12px}.ground em{font-style:normal;font-size:12px;margin-left:4px}.ground .up{color:var(--good,#2c7a4b)}.ground .dn{color:var(--bad,#b3412e)}.ground .gr-mom{display:flex;gap:12px;flex-wrap:wrap;align-items:baseline;margin:4px 0 8px}.ground .gr-mom span{font-weight:650}"; document.head.appendChild(st); })();
