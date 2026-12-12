/* r31/r34: the widget builder on /embed/ and on every /partners/ page. Pick who you are and what to show; the preview is
   the real widget, already filled with a real place (the country's top place for young families) so a partner sees live
   figures at once. The code to copy is an iframe plus one plain link to the matching Nestlyzer page (credit and backlink). */
(function () {
  'use strict';
  var F = document.getElementById('eb'); if (!F) return;
  var $ = function (id) { return document.getElementById(id); }, SITE = 'https://nestlyzer.com', I = null, D = {};
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var PRE = { town: ['place', 'young_family'], agency: ['search', 'expat_professional'], estate: ['best', 'young_family'], school: ['best', 'young_family'], press: ['map', 'young_family'], operator: ['best', 'biz_manufacturing'], tourism: ['climate', 'pensioner'] };
  var HEIGHT = { place: 500, search: 470, climate: 390, compare: 420, map: 660 };
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }); }
  function opts(sel, rows, v) { sel.innerHTML = rows.map(function (r) { return '<option value="' + esc(r[0]) + '"' + (r[0] === v ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join(''); }
  function country() { var cc = $('eb-cc').value; return D[cc] ? Promise.resolve(D[cc]) : get('/data/embed/' + cc + '.json').then(function (d) { D[cc] = d; return d; }); }
  function pickDefault(d, slot) {   // a real place so the preview shows live figures straight away
    var top = d.top && d.top[0] || [], cand = top.map(function (i) { return d.pl[i]; }).filter(Boolean);
    if (slot === 'climate') cand = cand.filter(function (p) { return p[6]; }).concat(d.pl.filter(function (p) { return p[6]; }).slice(0, 5));
    var p = cand[slot === 'b' ? 1 : 0] || d.pl[0]; if (!p) return;
    $(slot === 'b' ? 'eb-id2' : 'eb-id').value = p[0]; $(slot === 'b' ? 'eb-q2' : 'eb-q').value = p[1];
  }
  function sync() {
    var t = $('eb-w').value; F.dataset.w = t;
    country().then(function (d) {
      var cc = $('eb-cc').value, rv = $('eb-r').value;
      opts($('eb-r'), [['', 'Whole country']].concat(d.regs.map(function (g) { return [g[0], g[1]]; })), rv);
      var pk = $('eb-p').value, biz = /^biz_/.test(pk);
      $('eb-r').disabled = t === 'best' && biz; if ($('eb-r').disabled) $('eb-r').value = '';
      if ((t === 'place' || t === 'climate' || t === 'compare') && !d.pl.some(function (p) { return p[0] === $('eb-id').value; })) pickDefault(d, t === 'climate' ? 'climate' : 'a');
      if (t === 'climate') { var cur = d.pl.filter(function (p) { return p[0] === $('eb-id').value; })[0]; if (!cur || !cur[6]) pickDefault(d, 'climate'); }
      if (t === 'compare' && !d.pl.some(function (p) { return p[0] === $('eb-id2').value; })) pickDefault(d, 'b');
      var q = { w: t }, P = null, P2 = null; if (t !== 'map') q.cc = cc;
      if (t === 'place' || t === 'climate' || t === 'compare') { P = d.pl.filter(function (p) { return p[0] === $('eb-id').value; })[0]; if (!P) return; q.id = P[0]; }
      if (t === 'compare') { P2 = d.pl.filter(function (p) { return p[0] === $('eb-id2').value; })[0]; if (!P2) return; q.id2 = P2[0]; }
      if (t === 'best') { q.p = pk; if ($('eb-r').value) q.r = $('eb-r').value; q.n = $('eb-n').value; }
      if (t === 'search' && $('eb-r').value) q.r = $('eb-r').value;
      if (t === 'map') q.id = $('eb-m').value;
      if ($('eb-th').value === 'dark') q.theme = 'dark';
      if ($('eb-sz').value === 'compact') q.size = 'compact';
      var grow = $('eb-fit') && $('eb-fit').value === 'grow'; if (grow) q.fit = 'grow';
      if ($('eb-t').value.trim()) q.title = $('eb-t').value.trim().slice(0, 80);
      var src = SITE + '/embed/w/?' + new URLSearchParams(q).toString(), h = t === 'best' ? 150 + 41 * (+q.n || 10) : HEIGHT[t] || 480; if (q.size === 'compact') h = Math.round(h * 0.82);
      var cname = (I.countries.filter(function (c) { return c[0] === cc; })[0] || [cc, cc])[1], href, text;
      if (t === 'place' || t === 'climate') { href = P[4] ? SITE + P[4] : SITE + (I.countryPaths[cc] || '/'); text = P[1] + (t === 'climate' ? ': climate and facts on Nestlyzer' : ' compared with other places in ' + cname + ' on Nestlyzer'); }
      else if (t === 'compare') { href = SITE + (P[4] || P2[4] || I.countryPaths[cc] || '/'); text = P[1] + ' or ' + P2[1] + '? Compare them on Nestlyzer'; }
      else if (t === 'best') { var rp = (I.rankPaths[cc] || {})[pk]; href = rp ? SITE + rp : SITE + '/rankings/'; text = 'Best places in ' + cname + ' for ' + (biz ? (I.biz.filter(function (b) { return b[0] === pk; })[0] || ['', ''])[1].toLowerCase() : (I.hh.filter(function (h2) { return h2[0] === pk; })[0] || ['', '', ''])[2]) + ', ranked by Nestlyzer'; }
      else if (t === 'map') { href = SITE + '/maps/#' + q.id; text = 'Europe in maps: ' + $('eb-m').selectedOptions[0].textContent + ', by Nestlyzer'; }
      else { href = SITE + (I.countryPaths[cc] || '/'); text = 'Compare places in ' + cname + ' on Nestlyzer'; }
      var code = '<iframe src="' + src + '" title="' + esc(text) + '" width="100%" height="' + h + '" style="border:1px solid #dde3e8;border-radius:12px;max-width:' + (t === 'map' ? 760 : 560) + 'px" loading="lazy"></iframe>\n<p style="font:13px/1.4 system-ui,sans-serif;margin:6px 0 0"><a href="' + href + '">' + esc(text) + '</a></p>';
      if (grow) code += '\n<script src="' + SITE + '/embed/resize.js" async></script>';
      $('eb-code').value = code; $('eb-prev').innerHTML = onSite(code.replace(SITE + '/embed/w/', '/embed/w/'), $('eb-who').value, P && P[1]); $('eb-out').hidden = false; $('eb-hint').textContent = '';
    }).catch(function () { $('eb-hint').textContent = 'The data for this country could not be loaded. Please try again.'; });
  }

  /* r34 (owner 12 Dec: "show how the widget looks on the partner website; elegant, adds value, induces clicks"): the preview sits
     in a sketch of the partner's own page, with a heading and a short text written for that kind of partner, so a town hall sees
     its "Living here" page and a newspaper its article. "Widget only" shows the bare widget. The sketch is not anyone's real site. */
  var MOCK = {
    town: ['Your municipality', ['Living here', 'Services', 'Business', 'News'], 'New to {p}? How we compare', 'Families, retirees and firms weigh many towns before they move. These independent figures, updated by themselves, show what {p} does best.', 'Moving here', ['Register your address', 'Schools and childcare', 'Waste and recycling']],
    agency: ['Your relocation agency', ['Services', 'Destinations', 'About', 'Contact'], 'Where should you live?', 'Before we visit houses with you, look up any town and see where it is strong. The figures come from official statistics and update by themselves.', 'Our services', ['Home search', 'School search', 'Settling-in']],
    estate: ['Your estate agency', ['Buy', 'Rent', 'Sell', 'Area guides'], 'Area guide: {p}', 'Thinking of buying here? Next to our listings, an independent view of what the area offers families, commuters and retirees.', 'Listings nearby', ['3-room flat, balcony', 'Family house, garden', 'Building plot']],
    school: ['Your school or club', ['About us', 'Admissions', 'Events', 'Contact'], 'For families moving here', 'Many of our new families come from abroad. Here is a short, neutral view of good places to live around the school.', 'Admissions', ['Open day', 'Fees', 'Bus routes']],
    press: ['Your newspaper', ['Region', 'Economy', 'Opinion', 'Sport'], 'Which towns are winning, and which are losing', 'Our analysis of the latest official figures. The chart below updates whenever the statistics do, so this article stays current.', 'Most read', ['Rents up again', 'New rail link', 'Budget vote']],
    operator: ['Your location office', ['Why here', 'Sites', 'Incentives', 'Contact'], 'Why companies choose this region', 'Independent location figures for investors: talent, connectivity, costs and quality of life, compared with every other region.', 'Available sites', ['Business park north', 'Innovation campus', 'Logistics hub']],
    tourism: ['Your tourist office', ['Stay', 'Do', 'Eat', 'Plan'], 'When to visit {p}', 'Warm days, dry months, long evenings: the climate month by month, next to what the town is good for.', 'Plan your stay', ['Hotels', 'Guided tours', 'Events']]
  };
  function onSite(code, who, place) {
    var m = MOCK[who] || MOCK.town, pl = place || 'our town', f = function (t) { return esc(t.replace(/\{p\}/g, pl)); };
    return (function () { var v = ($('eb-prev').getAttribute('data-view') || 'site'), t = function (k, l) { return '<button type="button" data-v="' + k + '"' + (v === k ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + l + '</button>'; }; return '<div class="eb-tabs" role="group" aria-label="Preview">' + t('site', 'On your website') + t('plain', 'Widget only') + '</div>'; })() +
      '<div class="eb-site"><div class="eb-bar" aria-hidden="true"><i></i><i></i><i></i><span>www.your-website.example</span></div><div class="eb-page"><div class="eb-head" aria-hidden="true"><b>' + esc(m[0]) + '</b><nav>' + m[1].map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</nav></div>' +
      '<div class="eb-body"><div class="eb-main"><h4>' + f(m[2]) + '</h4><p class="eb-lede">' + f(m[3]) + '</p>' + code + '<p class="eb-sk" aria-hidden="true"><span></span><span></span><span></span></p></div>' +
      '<aside class="eb-side" aria-hidden="true"><b>' + esc(m[4]) + '</b>' + m[5].map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</aside></div></div></div>' +
      '<p class="small eb-note">A sketch of a partner page with your live widget in it. Your site keeps its own design; only the box is ours.</p>';
  }
  // the preview grows like a partner page with the height script
  window.addEventListener('message', function (e) { if (!e.data || e.data.nestlyzer !== 'height' || $('eb-fit').value !== 'grow') return; [].forEach.call(document.querySelectorAll('#eb-prev iframe'), function (f) { if (f.contentWindow === e.source) f.style.height = (Math.min(2400, Math.max(120, +e.data.h || 0)) + 2) + 'px'; }); });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.eb-tabs button'); if (!b) return; var pv = b.closest('.eb-prev'); pv.setAttribute('data-view', b.dataset.v); [].forEach.call(pv.querySelectorAll('.eb-tabs button'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); });
  function who() { var p = PRE[$('eb-who').value]; if (!p) return; $('eb-w').value = p[0]; $('eb-p').value = p[1]; sync(); }
  function finder(qid, hid, idid) { var st = 0; $(qid).addEventListener('input', function () { clearTimeout(st); st = setTimeout(function () { country().then(function (d) {
    var nm = function (t) { return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }, t = nm($(qid).value.trim()), L = $(hid);
    if (t.length < 2) { L.innerHTML = ''; return; }
    var m = d.pl.filter(function (p) { return nm(p[1]).indexOf(t) === 0 && ($('eb-w').value !== 'climate' || p[6]); }).slice(0, 8);
    L.innerHTML = m.map(function (p) { return '<button type="button" class="btn btn-sm" data-id="' + esc(p[0]) + '" data-name="' + esc(p[1]) + '">' + esc(p[1]) + (p[2] >= 0 && d.regs[p[2]] ? ' <small>' + esc(d.regs[p[2]][1]) + '</small>' : '') + '</button>'; }).join(' ') || '<span class="small">No place of that name in this country' + ($('eb-w').value === 'climate' ? ' with monthly climate' : '') + '.</span>';
  }); }, 150); });
    $(hid).addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (!b) return; $(idid).value = b.dataset.id; $(qid).value = b.dataset.name; $(hid).innerHTML = ''; sync(); }); }
  $('eb-copy').addEventListener('click', function () { var t = $('eb-code'); t.select(); var done = function () { $('eb-copy').textContent = 'Copied'; setTimeout(function () { $('eb-copy').textContent = 'Copy the code'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, function () { document.execCommand('copy'); done(); }); else { document.execCommand('copy'); done(); } });
  get('/data/embed/index.json').then(function (j) {
    I = j; opts($('eb-cc'), I.countries, F.dataset.cc || 'CH');
    opts($('eb-p'), I.hh.map(function (h) { return [h[0], 'Households: ' + h[1]]; }).concat(I.biz.map(function (b) { return [b[0], 'Companies: ' + b[1]]; })), 'young_family');
    if (F.dataset.who && PRE[F.dataset.who]) { $('eb-who').value = F.dataset.who; $('eb-w').value = PRE[F.dataset.who][0]; $('eb-p').value = PRE[F.dataset.who][1]; }
    ['eb-w', 'eb-p', 'eb-r', 'eb-n', 'eb-th', 'eb-sz', 'eb-m', 'eb-fit'].forEach(function (id) { $(id).addEventListener('change', sync); }); $('eb-t').addEventListener('change', sync);
    $('eb-cc').addEventListener('change', function () { $('eb-id').value = ''; $('eb-q').value = ''; $('eb-id2').value = ''; $('eb-q2').value = ''; $('eb-r').value = ''; sync(); });
    $('eb-who').addEventListener('change', who); finder('eb-q', 'eb-hits', 'eb-id'); finder('eb-q2', 'eb-hits2', 'eb-id2');
    sync();
  }).catch(function () { $('eb-hint').textContent = 'The widget builder could not load its data.'; });
})();
