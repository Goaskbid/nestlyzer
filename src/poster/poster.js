/* Nestlyzer poster (r27): a printable A4/A3/Letter poster with a QR code for a place, ranking or country page.
   It reads the page itself (same site only), so every poster shows exactly what the page shows. */
(function () {
  'use strict';
  var root = document.getElementById('poster-app'); if (!root) return;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var txt = function (el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
  var q = new URLSearchParams(location.search), u = q.get('u') || '';
  var stage = $('#poster-stage'), status = $('#poster-status');
  function fail(msg) { root.dataset.state = 'empty'; if (msg) { status.hidden = false; status.innerHTML = msg; } }
  // same-site paths only: one leading slash, no scheme, no backslash, no "//"
  if (!u) return fail('');
  if (!/^\/(?!\/)[^\\\s]*$/.test(u) || u.length > 300) return fail('This poster link is not valid. Open a place, ranking or country page and press <b>Print a poster with QR code</b>.');
  root.dataset.state = 'loading';

  function qrSVG(text) {
    var qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
    var n = qr.getModuleCount(), m = 4, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    return '<svg class="pq-code" viewBox="0 0 ' + (n + 2 * m) + ' ' + (n + 2 * m) + '" shape-rendering="crispEdges" role="img" aria-label="QR code for ' + esc(text) + '"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#0B2E5C"/></svg>';
  }
  var MARK = '<svg class="pm-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 61.5C26.4 54.6 8.5 41 8.5 25.3 8.5 12.4 19 2.5 32 2.5s23.5 9.9 23.5 22.8C55.5 41 37.6 54.6 32 61.5Z" fill="#F5B700"/><ellipse cx="32" cy="21.8" rx="7.2" ry="9" fill="#0B2E5C"/></svg>';

  function read(doc) {
    var h1 = $('main h1', doc); if (!h1) return null;
    var canon = ($('link[rel=canonical]', doc) || {}).href || (location.origin + u);
    try { var cu = new URL(canon, location.origin); canon = 'https://nestlyzer.com' + cu.pathname; } catch (e) { canon = 'https://nestlyzer.com' + u; }
    var ld = []; $$('script[type="application/ld+json"]', doc).forEach(function (s) { try { var j = JSON.parse(s.textContent); ld = ld.concat(Array.isArray(j) ? j : [j]); } catch (e) {} });
    var place = ld.find(function (x) { return x && x['@type'] === 'Place'; });
    var title = txt(h1).replace(/^Living in /, '');
    var lede = txt($('main .lede', doc));
    var facts = $$('main .facts .fact', doc).map(function (f) { return [txt($('span', f)), txt($('b', f))]; }).filter(function (f) { return f[0] && f[1]; });
    var rows = $$('main ol.rk-list li', doc).slice(0, 10).map(function (li) { return [txt($('a', li)), txt($('b', li))]; });
    var flag = $('main h1 img.flag', doc);
    var desc = ($('meta[name=description]', doc) || {}).content || '';
    var crumbs = $$('nav.crumbs a, main > nav a', doc).map(txt).filter(function (t) { return t && t !== 'Home'; });
    var out = { url: canon, title: title, lede: lede, facts: facts, rows: rows, flag: flag ? flag.getAttribute('src') : '', desc: desc };
    if (place) {
      out.kind = 'place';
      var addr = place.address || {}, region = addr.addressRegion || '', country = crumbs[0] || '';
      out.where = [region, country].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ');
      // strongest rankings, from the lede: "its strongest are first-time home buyers (top 3%, #95 of 4,165), ..."
      var m = /strongest (?:are|is) (.+?)\.\s*$/.exec(lede) || /strongest (?:are|is) (.+?)\./.exec(lede);
      out.best = m ? m[1].split(/\),\s*/).map(function (s) { var x = /^(.+?) \(top (\d+)%(?:, #([\d,]+) of ([\d,]+))?/.exec(s.replace(/^and /, '')); return x ? { who: x[1], top: x[2], rank: x[3], of: x[4] } : null; }).filter(Boolean).slice(0, 3) : [];
      if (!out.best.length) { var d = /best for (.+?) \(top (\d+)% in ([^)]+)\)/.exec(desc); if (d) out.best = [{ who: d[1], top: d[2] }]; }
      out.lede = lede.replace(/ Of the \d+ household rankings.*$/, '');
    } else if (rows.length) { out.kind = 'ranking'; out.take = txt($('main .nz-take p', doc)); }
    else {
      out.kind = 'country';
      var rl = $('main ol.rank-list', doc);
      if (rl) {
        out.rows = $$('li', rl).slice(0, 10).map(function (li) { return [txt($('a', li)), txt($('.chip b', li))]; }).filter(function (r) { return r[0]; });
        var sec = rl.closest('section'); out.listTitle = sec ? txt($('h2', sec)).replace(/^For /, 'Top 10 for ') : '';
      }
      out.facts = facts.filter(function (f) { return !/^Data depth$/i.test(f[0]); });
      var dot = lede.indexOf('. '); out.lede = dot > 0 ? lede.slice(0, dot + 1) : lede;
    }
    return out;
  }

  function render(P) {
    var big = P.kind === 'place' && P.best && P.best[0];
    var facts = P.facts.slice(0, 6);
    var head = '<header class="pp-band">' + MARK + '<span class="pp-brand">Nestlyzer</span><span class="pp-tag">Find where you fit</span></header>';
    var hero = '<section class="pp-hero"><p class="pp-kicker">' + esc(P.kind === 'place' ? (P.where || '') : P.kind === 'ranking' ? 'Ranking from public data' : 'Country overview') + '</p><h1 class="pp-title">' + esc(P.title) + '</h1>' + (P.kind !== 'place' && P.lede ? '<p class="pp-lede">' + esc(P.lede) + '</p>' : '') + '</section>';
    var stamp = big ? '<section class="pp-stamp"><div class="pp-pct"><span>Top</span><b>' + esc(big.top) + '%</b></div><div class="pp-for"><p>in ' + esc((P.where || '').split(', ').pop() || 'its country') + ' for</p><h2>' + esc(big.who) + '</h2>' + (big.rank ? '<p class="pp-rank">Rank ' + esc(big.rank) + ' of ' + esc(big.of) + ' places</p>' : '') + '</div></section>' : '';
    var more = P.kind === 'place' && P.best.length > 1 ? '<ul class="pp-more">' + P.best.slice(1).map(function (b) { return '<li><b>Top ' + esc(b.top) + '%</b> for ' + esc(b.who) + '</li>'; }).join('') + '</ul>' : '';
    var grid = facts.length ? '<dl class="pp-facts">' + facts.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>' : '';
    var list = (P.kind === 'ranking' || P.kind === 'country') && P.rows.length ? (P.listTitle ? '<h2 class="pp-lt">' + esc(P.listTitle) + '</h2>' : '') + '<ol class="pp-list">' + P.rows.map(function (r, i) { var s = parseFloat(r[1]) || 0; return '<li><span class="pp-n">' + (i + 1) + '</span><span class="pp-name">' + esc(r[0]) + '</span><span class="pp-bar"><i style="width:' + Math.max(4, Math.min(100, s)) + '%"></i></span><b>' + esc(r[1]) + '</b></li>'; }).join('') + '</ol>' : '';
    var lede = P.kind === 'place' && P.lede ? '<p class="pp-lede pp-lede-s">' + esc(P.lede) + '</p>' : '';
    var foot = '<footer class="pp-foot"><div class="pp-qr">' + qrSVG(P.url) + '</div><div class="pp-cta"><p class="pp-scan">Scan for every figure behind this, with its source and year</p><p class="pp-url">' + esc(P.url.replace(/^https:\/\//, '')) + '</p><p class="pp-note">Nestlyzer Fit Score: a model result from public statistics, not advice. Free, no account. Printed ' + esc(new Date().toISOString().slice(0, 10)) + '.</p></div></footer>';
    stage.innerHTML = '<article class="pp pp-' + P.kind + '" aria-label="Poster preview">' + head + '<div class="pp-body">' + hero + stamp + more + lede + grid + list + '</div>' + foot + '</article>';
    var tEl = $('.pp-title', stage); if (tEl) tEl.style.setProperty('--tl', Math.max(8, P.title.length));
    fit();
    root.dataset.state = 'ready'; document.title = 'Poster: ' + P.title + ' | Nestlyzer';
    $('#poster-back').href = u;
  }

  // keep everything on one page: drop the least important pieces until the poster body fits (never the headline, the main result or the QR code)
  function fit() {
    var body = $('.pp-body', stage); if (!body) return;
    var drop = function () { var c = ['.pp-lede-s', '.pp-facts > div:nth-child(n+4)', '.pp-list li:nth-child(n+9)', '.pp-more li:last-child', '.pp-facts', '.pp-list li:nth-child(n+6)', '.pp-hero .pp-lede'];
      for (var i = 0; i < c.length; i++) { var els = $$(c[i], body); if (els.length) { els[els.length - 1].remove(); return true; } } return false; };
    for (var k = 0; k < 40 && body.scrollHeight > body.clientHeight + 1; k++) if (!drop()) break;
  }
  fetch(u, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (h) {
    var P = read(new DOMParser().parseFromString(h, 'text/html'));
    if (!P || !window.qrcode) return fail('This page cannot be made into a poster. Posters work for place, ranking and country pages.');
    render(P);
  }).catch(function () { fail('The page could not be loaded. Check the connection and reload.'); });

  var size = $('#poster-size');
  function setSize() { var v = size.value; document.documentElement.dataset.paper = v; var st = $('#poster-page'); st.textContent = '@page{size:' + (v === 'a3' ? 'A3' : v === 'letter' ? 'letter' : 'A4') + ' portrait;margin:0}'; try { localStorage.setItem('nz:poster', v); } catch (e) {} }
  try { var sv = localStorage.getItem('nz:poster'); if (sv) size.value = sv; } catch (e) {}
  size.addEventListener('change', setSize); setSize();
  $('#poster-print').addEventListener('click', function () { window.print(); });
})();
