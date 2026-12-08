/* r31: the widget builder on /embed/. Pick who you are and what to show; the preview is the real widget, and the code to
   copy is an iframe plus one plain link to the matching Nestlyzer page, so the credit stays visible and crawlable. */
(function () {
  'use strict';
  var F = document.getElementById('eb'); if (!F) return;
  var $ = function (id) { return document.getElementById(id); }, SITE = 'https://nestlyzer.com', I = null, D = {}, cur = null;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var PRE = { town: ['place', 'young_family'], agency: ['search', 'expat_professional'], estate: ['best', 'young_family'], press: ['best', 'young_family'], school: ['best', 'young_family'], operator: ['best', 'biz_manufacturing'] };
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }); }
  function opts(sel, rows, v) { sel.innerHTML = rows.map(function (r) { return '<option value="' + esc(r[0]) + '"' + (r[0] === v ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join(''); }
  function country() { var cc = $('eb-cc').value; return D[cc] ? Promise.resolve(D[cc]) : get('/data/embed/' + cc + '.json').then(function (d) { D[cc] = d; return d; }); }
  function sync() {
    var t = $('eb-w').value; F.dataset.w = t;
    country().then(function (d) {
      var cc = $('eb-cc').value, rv = $('eb-r').value;
      opts($('eb-r'), [['', 'Whole country']].concat(d.regs.map(function (g) { return [g[0], g[1]]; })), rv);
      var pk = $('eb-p').value, biz = /^biz_/.test(pk);
      $('eb-r').disabled = t === 'best' && biz; if ($('eb-r').disabled) $('eb-r').value = '';
      var q = { w: t, cc: cc }, P = null;
      if (t === 'place') { P = d.pl.filter(function (p) { return p[0] === $('eb-id').value; })[0] || null; if (!P) { $('eb-out').hidden = true; $('eb-hint').textContent = 'Type your place name and pick it from the list.'; return; } q.id = P[0]; }
      if (t === 'best') { q.p = pk; if ($('eb-r').value) q.r = $('eb-r').value; q.n = $('eb-n').value; }
      if (t === 'search' && $('eb-r').value) q.r = $('eb-r').value;
      if ($('eb-th').value === 'dark') q.theme = 'dark';
      var src = SITE + '/embed/w/?' + new URLSearchParams(q).toString(), h = t === 'place' ? 430 : t === 'search' ? 470 : 140 + 37 * (+q.n || 10);
      var cname = (I.countries.filter(function (c) { return c[0] === cc; })[0] || [cc, cc])[1], href, text;
      if (t === 'place') { href = P[4] ? SITE + P[4] : SITE + '/'; text = P[1] + ' compared with other places in ' + cname + ' on Nestlyzer'; }
      else if (t === 'best') { var rp = (I.rankPaths[cc] || {})[pk]; href = rp ? SITE + rp : SITE + '/rankings/'; text = 'Best places in ' + cname + ' for ' + (biz ? (I.biz.filter(function (b) { return b[0] === pk; })[0] || ['', ''])[1].toLowerCase() : (I.hh.filter(function (h) { return h[0] === pk; })[0] || ['', '', ''])[2]) + ', ranked by Nestlyzer'; }
      else { href = SITE + (I.countryPaths[cc] || '/'); text = 'Compare places in ' + cname + ' on Nestlyzer'; }
      var code = '<iframe src="' + src + '" title="' + esc(text) + '" width="100%" height="' + h + '" style="border:1px solid #dde3e8;border-radius:12px;max-width:560px" loading="lazy"></iframe>\n<p style="font:13px/1.4 system-ui,sans-serif;margin:6px 0 0"><a href="' + href + '">' + esc(text) + '</a></p>';
      $('eb-code').value = code; $('eb-prev').innerHTML = code.replace(SITE + '/embed/w/', '/embed/w/'); $('eb-out').hidden = false; $('eb-hint').textContent = '';
    }).catch(function () { $('eb-hint').textContent = 'The data for this country could not be loaded. Please try again.'; });
  }
  function who() { var p = PRE[$('eb-who').value]; if (!p) return; $('eb-w').value = p[0]; $('eb-p').value = p[1]; sync(); }
  var st = 0;
  function search() { clearTimeout(st); st = setTimeout(function () { country().then(function (d) {
    var nm = function (t) { return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }, t = nm($('eb-q').value.trim()), L = $('eb-hits');
    if (t.length < 2) { L.innerHTML = ''; return; }
    var m = d.pl.filter(function (p) { return nm(p[1]).indexOf(t) === 0; }).slice(0, 8);
    L.innerHTML = m.map(function (p) { return '<button type="button" class="btn btn-sm" data-id="' + esc(p[0]) + '">' + esc(p[1]) + (p[2] >= 0 && d.regs[p[2]] ? ' <small>' + esc(d.regs[p[2]][1]) + '</small>' : '') + '</button>'; }).join(' ') || '<span class="small">No place of that name in this country.</span>';
  }); }, 150); }
  $('eb-hits').addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (!b) return; $('eb-id').value = b.dataset.id; $('eb-q').value = b.textContent.replace(/\s+\S*$/, '').trim() || b.textContent; $('eb-hits').innerHTML = ''; sync(); });
  $('eb-copy').addEventListener('click', function () { var t = $('eb-code'); t.select(); var done = function () { $('eb-copy').textContent = 'Copied'; setTimeout(function () { $('eb-copy').textContent = 'Copy the code'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, function () { document.execCommand('copy'); done(); }); else { document.execCommand('copy'); done(); } });
  get('/data/embed/index.json').then(function (j) {
    I = j; opts($('eb-cc'), I.countries, 'CH');
    opts($('eb-p'), I.hh.map(function (h) { return [h[0], 'Households: ' + h[1]]; }).concat(I.biz.map(function (b) { return [b[0], 'Companies: ' + b[1]]; })), 'young_family');
    ['eb-w', 'eb-p', 'eb-r', 'eb-n', 'eb-th'].forEach(function (id) { $(id).addEventListener('change', sync); });
    $('eb-cc').addEventListener('change', function () { $('eb-id').value = ''; $('eb-q').value = ''; $('eb-r').value = ''; sync(); });
    $('eb-who').addEventListener('change', who); $('eb-q').addEventListener('input', search);
    sync();
  }).catch(function () { $('eb-hint').textContent = 'The widget builder could not load its data.'; });
})();
