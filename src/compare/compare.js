/* r34 Compare countries (owner 8 Dec: "add this capability somewhere nice" (georank.org) and "ideally also with some
   dynamism, Hans Rosling type"). Three parts on /compare/: two countries side by side, moving bubbles 1990 to the latest
   year, and a sortable table of every country. Data: /data/compare.json (World Bank WDI, built by tools/make_compare_data.py). */
(function () {
  'use strict';
  var root = document.getElementById('cmp'); if (!root) return;
  var $ = function (s) { return root.querySelector(s); }, D = null, IX = {}, byCC = {}, NS = 'http://www.w3.org/2000/svg';
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var CC = { Europe: '#2f6fb0', Asia: '#d0782a', Africa: '#3f9a5a', 'North America': '#b8476a', 'South America': '#8a5bb0', Oceania: '#1f9aa8' };
  function fmt(v, d) { if (v == null || !isFinite(v)) return '–'; var a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(a >= 1e10 ? 0 : 1) + ' bn'; if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + ' m';
    return v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function latest(c, k) { var s = c.s[k]; if (!s) return null; for (var i = s.length - 1; i >= Math.max(0, s.length - 11); i--) if (s[i] != null) return [s[i], D.y0 + i]; return null; }   // r34: a figure older than ten years is no comparison (Germany's debt showed its 1990 value and "won")
  function at(c, k, yi) { var s = c.s[k]; if (!s) return null; for (var i = yi; i >= Math.max(0, yi - 4); i--) if (s[i] != null) return s[i]; return null; }   // carries a value forward at most four years
  function q() { var u = new URLSearchParams(location.search); return { a: (u.get('a') || 'CH').toUpperCase(), b: (u.get('b') || 'DE').toUpperCase() }; }
  /* ---------- side by side ---------- */
  function vs() {
    var a = byCC[$('#cmp-a').value], b = byCC[$('#cmp-b').value]; if (!a || !b) return;
    try { history.replaceState(null, '', '?a=' + a.cc + '&b=' + b.cc + location.hash); } catch (e) {}
    var topics = [], rows = {}; D.ind.forEach(function (m) { if (topics.indexOf(m[4]) < 0) topics.push(m[4]); (rows[m[4]] = rows[m[4]] || []).push(m); });
    var wa = 0, wb = 0, html = '';
    topics.forEach(function (t) {
      html += '<h3>' + esc(t) + '</h3><div class="cmp-rows">';
      rows[t].forEach(function (m) { var k = m[0], la = latest(a, k), lb = latest(b, k); if (!la && !lb) return;
        var va = la ? la[0] : null, vb = lb ? lb[0] : null, mx = Math.max(Math.abs(va || 0), Math.abs(vb || 0)) || 1, lead = 0;
        if (m[3] && va != null && vb != null && va !== vb) { lead = (va > vb) === (m[3] > 0) ? 1 : 2; if (lead === 1) wa++; else wb++; }
        var bar = function (v, cl) { return '<span class="cmp-bar ' + cl + '"><i style="width:' + (v == null ? 0 : Math.max(2, 100 * Math.abs(v) / mx)).toFixed(1) + '%"></i></span>'; };
        html += '<div class="cmp-row"><div class="cmp-m"><b>' + esc(m[1]) + '</b><small>' + esc(m[2]) + '</small></div>' +
          '<div class="cmp-v' + (lead === 1 ? ' lead' : '') + '">' + bar(va, 'a') + '<span>' + fmt(va, m[5]) + (la ? ' <small>' + la[1] + '</small>' : '') + '</span></div>' +
          '<div class="cmp-v' + (lead === 2 ? ' lead' : '') + '">' + bar(vb, 'b') + '<span>' + fmt(vb, m[5]) + (lb ? ' <small>' + lb[1] + '</small>' : '') + '</span></div></div>'; });
      html += '</div>'; });
    var summ = wa === wb ? 'Level: ' + wa + ' each on the measures where more or less is clearly better.' : (wa > wb ? a.n : b.n) + ' is ahead on ' + Math.max(wa, wb) + ' of ' + (wa + wb) + ' measures where more or less is clearly better; ' + (wa > wb ? b.n : a.n) + ' on ' + Math.min(wa, wb) + '.';
    $('#cmp-vs').innerHTML = '<div class="cmp-head"><div></div><div class="cmp-h a">' + flag(a) + esc(a.n) + '</div><div class="cmp-h b">' + flag(b) + esc(b.n) + '</div></div>' +
      '<p class="cmp-sum">' + esc(summ) + ' Population, age, city share and land area are shown without a winner.</p>' + html + links(a, b);
    if (bub) bub.mark([a.cc, b.cc]);
  }
  function flag(c) { return D.flags && D.flags[c.cc] ? '<img src="/assets/flags/' + c.cc.toLowerCase() + '.png" alt="" width="' + (c.cc === 'CH' ? 14 : 19) + '" height="14" loading="lazy"> ' : ''; }
  function links(a, b) { var L = [a, b].filter(function (c) { return D.pages && D.pages[c.cc]; }); if (!L.length) return '';
    return '<p class="cmp-more">Places inside these countries: ' + L.map(function (c) { return '<a href="' + D.pages[c.cc] + '">' + esc(c.n) + ' on Nestlyzer</a>'; }).join(' · ') + '</p>'; }
  /* ---------- moving bubbles ---------- */
  var bub = null;
  function bubbles() {
    var box = $('#cmp-bub'), W = 960, H = 540, P = { l: 64, r: 18, t: 18, b: 52 }, svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Moving bubble chart of countries over the years'); box.appendChild(svg);
    var g = function (tag, at, par) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); (par || svg).appendChild(e); return e; };
    var year = g('text', { x: W - P.r - 6, y: H - P.b - 14, 'text-anchor': 'end', 'class': 'cmp-year' }), axes = g('g', {}), dots = g('g', {}), labs = g('g', {}), tip = $('#cmp-tip');
    var st = { x: 'gdppc', y: 'life', s: 'pop', yi: D.y1 - D.y0, play: null, mark: [] }, nodes = {};
    var ext = function (k) { var lo = Infinity, hi = -Infinity; D.c.forEach(function (c) { (c.s[k] || []).forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); }); return [lo, hi]; };
    var logK = { gdppc: 1, pop: 1, pm25: 1, homi: 1, imr: 1, area: 1, road: 0, beds: 1, bb: 0 };
    function scale(k, r0, r1) { var e = ext(k), lg = logK[k] && e[0] > 0; if (lg) { e = [Math.log10(e[0]), Math.log10(e[1])]; } var pad = (e[1] - e[0]) * 0.04; e = [e[0] - pad, e[1] + pad];
      var f = function (v) { var t = lg ? Math.log10(Math.max(v, 1e-9)) : v; return r0 + (t - e[0]) / (e[1] - e[0] || 1) * (r1 - r0); }; f.e = e; f.lg = lg; return f; }
    function draw() {
      var sx = scale(st.x, P.l, W - P.r), sy = scale(st.y, H - P.b, P.t), mI = IX[st.x], mJ = IX[st.y]; axes.innerHTML = '';
      [sx, sy].forEach(function (s, ax) { for (var i = 0; i <= 5; i++) { var t = s.e[0] + (s.e[1] - s.e[0]) * i / 5, v = s.lg ? Math.pow(10, t) : t, p = ax ? s(v) : s(v);
        if (ax) { g('line', { x1: P.l, x2: W - P.r, y1: p, y2: p, 'class': 'cmp-grid' }, axes); g('text', { x: P.l - 8, y: p + 4, 'text-anchor': 'end', 'class': 'cmp-tick' }, axes).textContent = fmt(v, v < 10 ? 1 : 0); }
        else { g('line', { x1: p, x2: p, y1: P.t, y2: H - P.b, 'class': 'cmp-grid' }, axes); g('text', { x: p, y: H - P.b + 18, 'text-anchor': 'middle', 'class': 'cmp-tick' }, axes).textContent = fmt(v, v < 10 ? 1 : 0); } } });
      g('text', { x: (P.l + W - P.r) / 2, y: H - 10, 'text-anchor': 'middle', 'class': 'cmp-axl' }, axes).textContent = mI[1] + ' (' + mI[2] + (sx.lg ? ', log scale' : '') + ')';
      var yl = g('text', { x: 16, y: (P.t + H - P.b) / 2, 'text-anchor': 'middle', 'class': 'cmp-axl', transform: 'rotate(-90 16 ' + (P.t + H - P.b) / 2 + ')' }, axes); yl.textContent = mJ[1] + ' (' + mJ[2] + ')';
      frame(sx, sy);
    }
    function frame(sx, sy) {
      sx = sx || scale(st.x, P.l, W - P.r); sy = sy || scale(st.y, H - P.b, P.t); var yi = st.yi, smax = ext(st.s)[1], shown = 0;
      year.textContent = D.y0 + yi; labs.innerHTML = ''; var placed = [];
      var list = D.c.map(function (c) { return [c, at(c, st.x, yi), at(c, st.y, yi), at(c, st.s, yi)]; }).sort(function (a, b) { return (b[3] || 0) - (a[3] || 0); });
      list.forEach(function (o) { var c = o[0], n = nodes[c.cc];
        if (!n) { n = nodes[c.cc] = g('circle', { 'class': 'cmp-dot', fill: CC[c.k] || '#888' }, dots); n.addEventListener('mousemove', function (e) { hover(c, e); }); n.addEventListener('mouseleave', function () { tip.hidden = true; });
          n.addEventListener('click', function () { $('#cmp-a').value = c.cc; vs(); }); }
        if (o[1] == null || o[2] == null) { n.setAttribute('r', 0); return; }
        var r = Math.max(2.2, 34 * Math.sqrt(Math.max(o[3] || 0, 0) / (smax || 1))); shown++;
        n.setAttribute('cx', sx(o[1]).toFixed(1)); n.setAttribute('cy', sy(o[2]).toFixed(1)); n.setAttribute('r', r.toFixed(1));
        var hot = st.mark.indexOf(c.cc) >= 0; n.setAttribute('class', 'cmp-dot' + (hot ? ' hot' : ''));
        if (hot || (r > 20 && st.mark.length < 2)) { var lx = sx(o[1]), ly = sy(o[2]) - r - 4, w2 = c.n.length * 3.6 + 6; for (var q = 0; q < 6 && placed.some(function (p) { return Math.abs(p[0] - lx) < p[2] + w2 && Math.abs(p[1] - ly) < 14; }); q++) ly -= 14; placed.push([lx, ly, w2]); var t = g('text', { x: lx, y: ly, 'text-anchor': 'middle', 'class': 'cmp-lab' + (hot ? ' hot' : '') }, labs); t.textContent = c.n; } });
      list.forEach(function (o) { if (st.mark.indexOf(o[0].cc) >= 0) dots.appendChild(nodes[o[0].cc]); });
      $('#cmp-yr').value = yi; $('#cmp-n').textContent = shown + ' countries with both figures in ' + (D.y0 + yi);
    }
    function hover(c, e) { var yi = st.yi, r = box.getBoundingClientRect();
      tip.innerHTML = '<b>' + esc(c.n) + '</b> ' + (D.y0 + yi) + '<br>' + [st.x, st.y, st.s].map(function (k) { return esc(IX[k][1]) + ': ' + fmt(at(c, k, yi), IX[k][5]); }).join('<br>');
      tip.hidden = false; tip.style.left = Math.min(r.width - 220, e.clientX - r.left + 12) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px'; }
    function stop() { if (st.play) { clearInterval(st.play); st.play = null; $('#cmp-play').textContent = 'Play'; } }
    function play() { if (st.play) return stop(); if (st.yi >= D.y1 - D.y0) st.yi = 0; $('#cmp-play').textContent = 'Pause';
      var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      st.play = setInterval(function () { if (st.yi >= D.y1 - D.y0) return stop(); st.yi++; frame(); }, reduce ? 900 : 420); }
    var opts = D.ind.filter(function (m) { return m[0] !== 'area'; }).map(function (m) { return [m[0], m[1]]; });
    [['#cmp-x', 'x'], ['#cmp-y', 'y'], ['#cmp-s', 's']].forEach(function (p) { var s = $(p[0]); s.innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === st[p[1]] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
      s.addEventListener('change', function () { st[p[1]] = s.value; draw(); }); });
    var yr = $('#cmp-yr'); yr.max = D.y1 - D.y0; yr.addEventListener('input', function () { stop(); st.yi = +yr.value; frame(); });
    $('#cmp-play').addEventListener('click', play);
    draw();
    return { mark: function (m) { st.mark = m; frame(); } };
  }
  /* ---------- table ---------- */
  function table() {
    var t = $('#cmp-table'); if (!t) return;
    t.addEventListener('click', function (e) { var th = e.target.closest('th[data-k]'); if (!th) return; var k = th.dataset.k, dir = th.dataset.dir === 'd' ? 'a' : 'd';
      [].forEach.call(t.querySelectorAll('th'), function (h) { h.removeAttribute('aria-sort'); delete h.dataset.dir; }); th.dataset.dir = dir; th.setAttribute('aria-sort', dir === 'd' ? 'descending' : 'ascending');
      var tb = t.tBodies[0], rs = [].slice.call(tb.rows), ci = th.cellIndex;
      rs.sort(function (a, b) { var x = a.cells[ci].dataset.v, y = b.cells[ci].dataset.v; if (k === 'n') return dir === 'd' ? y.localeCompare(x) : x.localeCompare(y);
        x = x === '' ? null : +x; y = y === '' ? null : +y; if (x == null) return 1; if (y == null) return -1; return dir === 'd' ? y - x : x - y; });
      rs.forEach(function (r) { tb.appendChild(r); }); });
  }
  fetch('/data/compare.json').then(function (r) { return r.json(); }).then(function (j) {
    D = j; D.ind.forEach(function (m) { IX[m[0]] = m; }); D.c.forEach(function (c) { byCC[c.cc] = c; });
    var o = D.c.slice().sort(function (a, b) { return a.n.localeCompare(b.n); }).map(function (c) { return '<option value="' + c.cc + '">' + esc(c.n) + '</option>'; }).join(''), u = q();
    $('#cmp-a').innerHTML = o; $('#cmp-b').innerHTML = o; $('#cmp-a').value = byCC[u.a] ? u.a : 'CH'; $('#cmp-b').value = byCC[u.b] ? u.b : 'DE';
    $('#cmp-a').addEventListener('change', vs); $('#cmp-b').addEventListener('change', vs);
    $('#cmp-swap').addEventListener('click', function () { var x = $('#cmp-a').value; $('#cmp-a').value = $('#cmp-b').value; $('#cmp-b').value = x; vs(); });
    bub = bubbles(); vs(); table();
  }).catch(function () { $('#cmp-vs').innerHTML = '<p>The comparison data could not be loaded. Please reload the page.</p>'; });
})();
