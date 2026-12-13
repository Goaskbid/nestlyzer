/* r22: Nestlyzer atlas, a strategy map and an analyst's tool kit on real data. One renderer for the country atlases and the world map.
   Country atlases draw a fine mesh of about ten times as many cells as tiles: every cell belongs to one real place and shows that
   place's own figures (nothing is interpolated). Painted terrain with relief, shallow coastal water, towns at their real positions,
   region borders, city banners, lenses, a cross lens (two measures at once), a filter that dims every place outside your limits,
   a place dossier (figures, rank, catchment, look-alikes), a compare board and place search. The page data and the full place roster are fetched gzipped from beside the page (DecompressionStream). */
(function () {
  var el = document.getElementById('at-data'), cv = document.getElementById('at-canvas'); if (!el || !cv) return;
  function gunzipJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); if (typeof DecompressionStream !== 'function') throw new Error('nogzip'); return r.arrayBuffer(); }).then(function (b) { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); }); }
  if (el.dataset.src) gunzipJSON(el.dataset.src).then(boot, function () { var lg = document.getElementById('at-legend'); if (lg) lg.textContent = 'The map data could not be loaded. Reload the page, or open it in an up-to-date browser.'; });
  else boot(JSON.parse(el.textContent));
  function boot(D) {
  var EMBED = D.mode === 'world' && /[?&]embed=1(&|$)/.test(location.search);   /* r24: the world page shows this map inside its own page */
  if (EMBED) { document.documentElement.classList.add('at-embed'); var ui0 = document.getElementById('at-ui'); if (ui0) { document.querySelectorAll('body style, body link[rel="stylesheet"]').forEach(function (n) { document.head.appendChild(n); }); document.body.replaceChildren(ui0); } }
  var WORLD = D.mode === 'world', ctx = cv.getContext('2d'), tip = document.getElementById('at-tip'), leg = document.getElementById('at-legend');
  var asideEl = document.getElementById('at-panel'), mini = document.getElementById('at-mini'), mctx = mini && mini.getContext('2d'), panel = document.getElementById('at-region'), home = document.getElementById('at-home');
  var S3 = Math.sqrt(3), T = D.tiles, N = T.length, CI = {}, NI = D.ni || 17, GI = NI + 1, RI = NI + 2; D.cats.forEach(function (k, i) { CI[k] = 8 + i; });
  var TCOL = ['#E4D29A', '#9CC46C', '#4F8E52', '#AFA96E', '#8E8A84', '#EEF2F5', '#DDB86C', '#CDB977', '#2C7A45', '#4A7860', '#B9C6C1', '#93C4A2', '#B8B2A2', '#EEF3F7', '#A9C77A'];
  var TNAME = ['Coast', 'Settled lowland', 'Rural lowland', 'Hills', 'Mountains', 'High peaks', 'Desert', 'Steppe', 'Tropical', 'Cold continental', 'Tundra', WORLD ? 'Wetlands' : 'Lakeland', 'Not classified', 'Ice', 'Temperate land'];
  var RAMP = ['#2b3a67', '#2f5f8a', '#2f8a8f', '#4bb08a', '#9fcf6e', '#f2d65c', '#f6a53b'], DIV = ['#b2443a', '#e08a5b', '#f3d9a4', '#cfe3b0', '#69ad6c', '#2f7d4a'];
  var BIV = ['#e8e8e8', '#e4acac', '#c85a5a', '#b0d5df', '#ad9ea5', '#985356', '#64acbe', '#627f8c', '#574249'];   // 3x3 cross lens: rows = second measure
  var CAT = { family: 'Families', jobs: 'Jobs', affordability: 'Costs', safety: 'Safety', health: 'Health', environment: 'Nature', mobility: 'Getting around', tax: 'Taxes', governance: 'Town finances', lifestyle: 'Lifestyle' };
  var layer = 'terrain', cross = '', reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, start = null, hover = -1, sel = -1, selP = -1;
  var X = T.map(function (t) { return S3 * (t[0] + t[1] / 2); }), Y = T.map(function (t) { return 1.5 * t[1]; }), G = T.map(function (t) { return t[GI] || 0; }), RG = T.map(function (t) { return t[RI] == null ? -1 : t[RI]; });
  var DIRS = [[1, 0, 0, 1], [1, -1, 1, 2], [0, -1, 2, 3], [-1, 0, 3, 4], [-1, 1, 4, 5], [0, 1, 5, 0]];
  function cityPlane(c) { var q = (S3 / 3 * c[1] - c[2] / 3) / D.s, r = (2 / 3 * c[2]) / D.s; return [S3 * (q + r / 2), 1.5 * r]; }
  var CP = D.cities.map(function (c) { var p = cityPlane(c), b = 0, bd = Infinity; for (var i = 0; i < N; i++) { var d = (X[i] - p[0]) * (X[i] - p[0]) + (Y[i] - p[1]) * (Y[i] - p[1]); if (d < bd) { bd = d; b = i; } } return [p[0], p[1], G[b], b]; });
  var groups = {}; G.forEach(function (g, i) { var o = groups[g] || (groups[g] = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }); o.x0 = Math.min(o.x0, X[i] - 1.5); o.x1 = Math.max(o.x1, X[i] + 1.5); o.y0 = Math.min(o.y0, Y[i] - 1.5); o.y1 = Math.max(o.y1, Y[i] + 1.5); });
  if (WORLD && N > 50) { var xs = X.slice().sort(function (a, b) { return a - b; }), ys = Y.slice().sort(function (a, b) { return a - b; }), qf = function (a, f) { return a[Math.floor((a.length - 1) * f)]; }; groups[0] = { x0: qf(xs, .003) - 2, x1: qf(xs, .997) + 2, y0: qf(ys, .003) - 2, y1: qf(ys, .997) + 2 }; }
  var insets = Object.keys(groups).map(Number).filter(function (g) { return g > 0; }).sort();
  var REG = (D.regions || []).map(function (n) { return { name: n, n: 0, pop: 0, x: 0, y: 0, k: 0, cs: {} }; });
  T.forEach(function (t, i) { var R = REG[RG[i]]; if (!R) return; R.n += t[3]; R.pop += t[2]; D.cats.forEach(function (c) { var v = t[CI[c]]; if (v >= 0) { var o = R.cs[c] || (R.cs[c] = [0, 0]); o[0] += v * t[2]; o[1] += t[2]; } }); if (G[i]) return; R.x += X[i]; R.y += Y[i]; R.k++; });
  REG.forEach(function (R) { if (R.k) { R.x /= R.k; R.y /= R.k; } });
  // NZ12-02: residents, places and scores of a region (or country) come from its own records, never from the tiles drawn
  (D.rstat || []).forEach(function (rs, i) { var R = REG[i]; if (!R) return; R.pop = rs[0]; R.n = rs[1]; R.avg = {}; D.cats.forEach(function (c, j) { var v = rs[2 + j]; if (v != null && v >= 0) R.avg[c] = v; }); });

  /* cells: the fine mesh of a country, or the tiles of the world map. PL = one record per place (or tile):
     0 name, 1 residents, 2 terrain, 3 altitude, 4 density, 5 growth, 6 climate letter, 7 x, 8 y, 9 region, 10 inset group, 11 page, 12.. scores */
  var PL, CQ = [], CR = [], CPI = [], F = 1, FINE = !!D.fine;
  if (FINE) {
    PL = D.fine.pl; F = D.fine.f;
    D.fine.rows.forEach(function (row) { var r = row[0], q = row[1]; for (var j = 2; j < row.length; j++) { var v = row[j]; if (v < 0) { q -= v; continue; } CQ.push(q); CR.push(r); CPI.push(v); q++; } });
  } else {
    PL = T.map(function (t, i) { return [t[NI], t[2], t[4], t[5], t[6], t[7], '', X[i], Y[i], RG[i], G[i], 0].concat(D.cats.map(function (c) { return t[CI[c]]; })); });
    T.forEach(function (t, i) { CQ.push(t[0]); CR.push(t[1]); CPI.push(i); });
  }
  var M = CQ.length, CX = new Float32Array(M), CY = new Float32Array(M), CG = new Uint8Array(M), KEYC = {}, PC = {}, NP = PL.length;
  for (var i0 = 0; i0 < M; i0++) { CX[i0] = S3 * (CQ[i0] + CR[i0] / 2) * F; CY[i0] = 1.5 * CR[i0] * F; CG[i0] = Math.max(0, PL[CPI[i0]][10] || 0); KEYC[CQ[i0] + ',' + CR[i0]] = i0; }
  // the cell nearest each place's own position carries its town; every place gets one
  var CEN = new Int32Array(NP).fill(-1), CEND = new Float32Array(NP).fill(Infinity);
  for (var i1 = 0; i1 < M; i1++) { var p1 = CPI[i1], pr = PL[p1], dd = (CX[i1] - pr[7]) * (CX[i1] - pr[7]) + (CY[i1] - pr[8]) * (CY[i1] - pr[8]); if (dd < CEND[p1]) { CEND[p1] = dd; CEN[p1] = i1; } }
  var ISC = new Uint8Array(M); if (!WORLD) for (var p2 = 0; p2 < NP; p2++) if (CEN[p2] >= 0) ISC[CEN[p2]] = 1;
  if (WORLD && FINE) { var gx0 = Infinity, gx1 = -Infinity, gy0 = Infinity, gy1 = -Infinity; for (var g0 = 0; g0 < M; g0++) { gx0 = Math.min(gx0, CX[g0]); gx1 = Math.max(gx1, CX[g0]); gy0 = Math.min(gy0, CY[g0]); gy1 = Math.max(gy1, CY[g0]); } groups[0] = { x0: gx0 - 1, x1: gx1 + 1, y0: gy0 - 1, y1: gy1 + 1 }; }
  function regKey(p) { return WORLD && FINE ? PL[p][12] : PL[p][9]; }   // world: borders between all countries, covered or not
  // edges, once: bit d set = no land neighbour (coast); RB = a different region; PB = a different place
  var CB = new Uint8Array(M), RB = new Uint8Array(M), PB = new Uint8Array(M), NB = new Int32Array(M * 6);
  for (var i2 = 0; i2 < M; i2++) for (var d2 = 0; d2 < 6; d2++) { var nb = KEYC[(CQ[i2] + DIRS[d2][0]) + ',' + (CR[i2] + DIRS[d2][1])]; NB[i2 * 6 + d2] = nb == null ? -1 : nb; if (nb == null) CB[i2] |= 1 << d2; else { if (regKey(CPI[nb]) !== regKey(CPI[i2])) RB[i2] |= 1 << d2; if (CPI[nb] !== CPI[i2]) PB[i2] |= 1 << d2; } }
  // relief: light from the north-west, from the altitude step to the neighbours
  var SH = new Float32Array(M), HCL = [0, 0, 0, 700, 2200, 3600, 200, 300, 0, 0, 0, 0, 0, 1400, 0];   // world: relief from the map style (mountains stand out), not a measured height
  function altOf(p) { return WORLD && FINE ? HCL[PL[p][2]] || 0 : PL[p][3] || 0; }
  for (var i3 = 0; i3 < M; i3++) { var a3 = altOf(CPI[i3]), s3 = 0, n3 = 0; [2, 3].forEach(function (d) { var j = NB[i3 * 6 + d]; if (j >= 0) { s3 += altOf(CPI[j]) - a3; n3++; } }); [0, 5].forEach(function (d) { var j = NB[i3 * 6 + d]; if (j >= 0) { s3 -= altOf(CPI[j]) - a3; n3++; } }); SH[i3] = n3 ? Math.max(-0.22, Math.min(0.22, -s3 / n3 / 900)) : 0; }
  function hsh(i) { var h = (CQ[i] * 73856093) ^ (CR[i] * 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h >>> 0) % 10007) / 10007; }
  var MOBH = {}, SZ = [0, 0, 0], MOB = false, MOBAPPLY = null, W, H, dpr, FR = [], cam = { z: 1, x: 0, y: 0 }, MAIN, ZMAX = WORLD ? 90 : FINE ? 40 : 14;
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.parentNode.clientWidth;
    var m = groups[0], aspect = (m.y1 - m.y0) / (m.x1 - m.x0), strip = insets.length ? (MOB ? 60 : Math.round(Math.max(90, Math.min(150, W * 0.14)))) : 0;
    H = W < 700 ? Math.round(Math.max(340, Math.min(W * aspect + strip + 20, window.innerHeight * 0.75))) : Math.round(Math.max(440, Math.min(W * aspect + strip + 20, window.innerHeight * 0.82, 940)));
    if (EMBED) H = Math.round(Math.max(320, Math.min(W * 0.62, W < 700 ? 420 : 600)));
    if (MOB && !EMBED) { var uiM = document.getElementById('at-ui'), lnd = !!(uiM && uiM.classList.contains('at-land')), mk = W + (lnd ? 'L' : 'P');   // speed: the phone's address bar sliding in and out never repaints the map
      if (MOBH[mk]) H = MOBH[mk]; else { var avail = window.innerHeight - mobTop() - 6; H = MOBH[mk] = lnd ? Math.round(Math.max(220, avail)) : Math.round(Math.max(250, Math.min(W * aspect + strip + 20, (avail - 52) * 0.64))); } }
    var uiF = document.getElementById('at-ui'); if (uiF && uiF.classList.contains('at-full')) { var tb = uiF.querySelector('.at-top'), bb = uiF.querySelector('.at-bar'); H = Math.round(Math.max(300, window.innerHeight - (tb ? tb.offsetHeight : 0) - (bb ? bb.offsetHeight : 0) - 2)); }
    var side = asideEl && asideEl.getBoundingClientRect().left > cv.getBoundingClientRect().left + 40;   // panel beside the map: map and panel share one height
    if (side && !WORLD) H = Math.max(H, Math.round(Math.min(window.innerHeight * 0.8, 860)));
    if (asideEl) asideEl.style.maxHeight = side ? H + 'px' : '';
    if (W === SZ[0] && H === SZ[1] && dpr === SZ[2] && cv.width === Math.round(W * dpr)) return;   // speed: nothing changed, keep the painted map
    SZ = [W, H, dpr];
    VER++; var hm = H - strip; MAIN = [0, 0, W, hm];   // r22: the frame follows the map's shape, so the land is never adrift in empty sea
    var place = function (g, rx, ry, rw, rh) { var o = groups[g], k = Math.min(rw / (o.x1 - o.x0), rh / (o.y1 - o.y0), g ? groups[0].k * 1.4 : Infinity); o.k = k; o.ox = rx + (rw - (o.x1 - o.x0) * k) / 2; o.oy = ry + (rh - (o.y1 - o.y0) * k) / 2; };
    place(0, 10, 10, W - 20, hm - 20);
    var bw = insets.length ? (W - 16) / insets.length : 0; FR = [];
    insets.forEach(function (g, j) { var bx = 8 + j * bw + 6, by = hm + 4, w = bw - 12, h = strip - 12; place(g, bx + 8, by + 8, w - 16, h - 16); FR.push([bx, by, w, h]); });
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mini) { mini.width = 170 * dpr; mini.height = 110 * dpr; }
  }
  function sx(g, x) { var o = groups[g], b = o.ox + (x - o.x0) * o.k; return g ? b : (b - W / 2) * cam.z + W / 2 + cam.x; }
  function sy(g, y) { var o = groups[g], b = o.oy + (o.y1 - y) * o.k; return g ? b : (b - MAIN[3] / 2) * cam.z + MAIN[3] / 2 + cam.y; }
  function sk(g) { return groups[g].k * (g ? 1 : cam.z); }
  function unproject(px, py) { var o = groups[0], bx = (px - cam.x - W / 2) / cam.z + W / 2, by = (py - cam.y - MAIN[3] / 2) / cam.z + MAIN[3] / 2; return [(bx - o.ox) / o.k + o.x0, o.y1 - (by - o.oy) / o.k]; }
  function hexPath(c, cx, cy, rad) { if (rad < 0.9) { c.rect(cx - rad, cy - rad, rad * 2, rad * 2); return; } c.moveTo(cx + rad * VC[0], cy + rad * VS[0]); for (var i = 1; i < 6; i++) c.lineTo(cx + rad * VC[i], cy + rad * VS[i]); c.closePath(); }   // speed: precomputed corners; sub-pixel cells as squares (identical on screen)
  var VC = [], VS = []; for (var v0 = 0; v0 < 6; v0++) { var av = Math.PI / 180 * (60 * v0 - 30); VC.push(Math.cos(av)); VS.push(Math.sin(av)); }
  function hexStroke(c, cx, cy, rad, d) { var a = DIRS[d][2], b = DIRS[d][3]; c.moveTo(cx + rad * VC[a], cy + rad * VS[a]); c.lineTo(cx + rad * VC[b], cy + rad * VS[b]); }
  function hx(hex) { var A = parseInt(hex.slice(1), 16); return [A >> 16, (A >> 8) & 255, A & 255]; }
  function rgb(c, f) { return 'rgb(' + Math.min(255, Math.max(0, c[0] * f | 0)) + ',' + Math.min(255, Math.max(0, c[1] * f | 0)) + ',' + Math.min(255, Math.max(0, c[2] * f | 0)) + ')'; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rampc(cs, v) { v = Math.max(0, Math.min(1, v)); var f = v * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(f)); return mixc(hx(cs[i]), hx(cs[i + 1]), f - i); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // world: each cell finds the coarse tile of real places under it (residents per km² for the People lens, towns on the map)
  var CT = new Int32Array(M).fill(-1); if (WORLD && FINE) { var KT = {}; T.forEach(function (t, i) { KT[t[0] + ',' + t[1]] = i; }); for (var i4 = 0; i4 < M; i4++) { var x4 = CX[i4], y4 = CY[i4], fq = S3 / 3 * x4 - y4 / 3, fr = 2 / 3 * y4, fz = -fq - fr, rq = Math.round(fq), rz = Math.round(fr), ry = Math.round(fz), dq = Math.abs(rq - fq), dz = Math.abs(rz - fr), dy = Math.abs(ry - fz); if (dq > dy && dq > dz) rq = -ry - rz; else if (dy <= dz) rz = -rq - ry; var kt = KT[rq + ',' + rz]; if (kt != null) CT[i4] = kt; } }
  var densLog = (WORLD && FINE ? T.map(function (t) { return [0, 0, 0, 0, t[6]]; }) : PL).map(function (p) { return p[4] > 0 ? Math.log10(p[4]) : null; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
  var dLo = densLog[Math.floor(densLog.length * 0.03)] || 0, dHi = densLog[Math.floor(densLog.length * 0.97)] || 3;
  var NAT = {}; (D.nat || []).forEach(function (n) { var vs = (D.info || []).map(function (i) { return i && i.v[n[0]]; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; }); NAT[n[0]] = { lo: vs[0], hi: vs[vs.length - 1], rev: n[3] }; });
  function pcat(p, c) { var j = D.cats.indexOf(c); return j < 0 ? -1 : PL[p][12 + j]; }
  function pval(p, lay) {
    var r = PL[p];
    if (lay === 'mine') { var mm = myOf(p); return mm && mm[0] != null ? mm[0] / 100 : null; }
    if (lay === 'people') return r[4] > 0 ? (Math.log10(r[4]) - dLo) / (dHi - dLo || 1) : null;
    if (lay === 'growth') return r[5] == null ? null : (Math.max(-10, Math.min(10, r[5])) + 10) / 20;
    if (NAT[lay]) { var inf = D.info[r[9]], v = inf && inf.v[lay], o = NAT[lay]; if (v == null) return null; var f = (v - o.lo) / ((o.hi - o.lo) || 1); return o.rev ? 1 - f : f; }
    var x = pcat(p, lay); return x >= 0 ? x / 100 : null;
  }
  // filter: lowest score per measure; a place outside any limit is dimmed
  /* NZ13-01: the analysis roster holds every place of the country (loaded beside the page); the drawing palette refers to it */
  var VSEL = null, CURTAB = 'home', PENDK = null, PENDT = '', PENDS = null;   // NZ15-04: one selection (place, region, heritage site or facility), the open panel and the compared places
  var PENDP = '', FI = FINE && !WORLD && D.fine.fi ? D.fine.fi : null, AP = FI ? null : PL, NAP = FI ? (D.fine.nall || 0) : NP, FIP = null, PASSA = null, WANT = -1, selM = -1;
  function apcat(p, c) { var j = D.cats.indexOf(c); return j < 0 ? -1 : AP[p][12 + j]; }
  function useAll(rows) { AP = rows; NAP = rows.length; FIP = new Int32Array(NAP).fill(-1); FI.forEach(function (fi, p) { FIP[fi] = p; }); applyFilter(); recolor(); redraw(); var ft = document.getElementById('at-filter'); if (ft && !ft.hidden) filterUI(); if (WANT >= 0) { var w = WANT; WANT = -1; openPlace(w); } if (PENDP) { var oid = PENDP, ix = 12 + D.cats.length; PENDP = ''; var hit = -1; for (var q = 0; q < NAP; q++) if (String(AP[q][ix]) === oid) { hit = q; break; } if (hit >= 0) openPlace(hit); else viewMissing(); } if (PENDK) { var ks = PENDK, ix2 = 12 + D.cats.length; PENDK = null; ks.forEach(function (o) { for (var q2 = 0; q2 < NAP; q2++) if (String(AP[q2][ix2]) === o) { if (PIN.indexOf(q2) < 0 && PIN.length < 4) togglePin(q2); break; } }); } if (PENDS) { var fS2 = PENDS; PENDS = null; fS2(); } if (PENDT) { var tt = PENDT; PENDT = ''; showTab(tt); } }
  if (FI) gunzipJSON(D.fine.rsrc || location.pathname.replace(/[^\/]*$/, '') + 'places.json.gz').then(function (j) { if (j && Array.isArray(j.rows) && j.rows.length === D.fine.nall) useAll(j.rows); else throw new Error('incomplete'); }).catch(function () { var q = document.getElementById('at-q'); if (q) q.placeholder = 'Place list unavailable; reload or update this browser'; });
  var LIM = {}, PASS = new Uint8Array(NP).fill(1), nLim = 0;
  function applyFilter() { var ks = Object.keys(LIM).filter(function (k) { return LIM[k] > 0; }); nLim = ks.length; if (!AP) return; PASSA = new Uint8Array(NAP); for (var p = 0; p < NAP; p++) { var ok = 1; for (var j = 0; j < ks.length; j++) { var v = apcat(p, ks[j]); if (!(v >= LIM[ks[j]])) { ok = 0; break; } } PASSA[p] = ok; } for (var q = 0; q < NP; q++) PASS[q] = PASSA[FI ? FI[q] : q]; }
  // patchwork: settled land is a quilt of fields, forests a mix of canopies (stable per cell)
  var TROP = [[44, 122, 69], [52, 134, 74], [38, 110, 62], [70, 140, 70]], SAND = [[221, 184, 108], [230, 196, 124], [212, 172, 98], [226, 190, 140]], STEP = [[205, 185, 119], [196, 180, 112], [214, 196, 132]], ICE = [[238, 243, 247], [228, 238, 245], [246, 249, 251]], TUND = [[185, 198, 193], [170, 186, 172], [196, 204, 190]];
  var FIELD = [[166, 201, 108], [196, 194, 112], [143, 190, 94], [181, 207, 122], [208, 194, 126], [156, 186, 96]], WOOD = [[79, 142, 82], [70, 128, 74], [88, 150, 88], [64, 120, 70]], TAIGA = [[74, 120, 96], [66, 110, 88], [82, 128, 100]];
  var COL = new Array(M);
  function recolor() {
    VER++;
    var tc = TCOL.map(hx);
    for (var i = 0; i < M; i++) {
      var p = CPI[i], r = PL[p], h = hsh(i), lit = 1 + SH[i], c;
      if (WORLD && FINE && layer === 'people') { var tt = CT[i] >= 0 ? T[CT[i]] : null; c = tt && tt[6] > 0 ? rampc(RAMP, (Math.log10(tt[6]) - dLo) / (dHi - dLo || 1)) : r[9] >= 0 ? [104, 116, 128] : [86, 96, 108]; }
      else if (layer === 'terrain') { var base = r[2] === 14 || r[2] === 2 ? (h < 0.58 ? FIELD : WOOD)[Math.floor(((h * 7.13) % 1) * (h < 0.58 ? FIELD.length : WOOD.length))] : r[2] === 8 ? TROP[Math.floor(h * TROP.length)] : r[2] === 6 ? SAND[Math.floor(h * SAND.length)] : r[2] === 7 ? STEP[Math.floor(h * STEP.length)] : r[2] === 13 ? ICE[Math.floor(h * ICE.length)] : r[2] === 10 ? TUND[Math.floor(h * TUND.length)] : r[2] === 1 ? FIELD[Math.floor(h * FIELD.length)] : r[2] === 2 ? WOOD[Math.floor(h * WOOD.length)] : r[2] === 9 ? TAIGA[Math.floor(h * TAIGA.length)] : r[2] === 0 && (r[6] === 'D' || r[6] === 'E') ? [176, 198, 150] : tc[r[2]], alt = r[3] || 0; c = alt > 600 && r[2] !== 5 ? mixc(base, [196, 188, 170], Math.min(0.35, (alt - 600) / 3000)) : base; lit *= 0.93 + Math.round(h * 4) * 0.035; }
      else if (cross && D.cats.indexOf(layer) >= 0) { var a = pcat(p, layer), b = pcat(p, cross); c = a >= 0 && b >= 0 ? hx(BIV[Math.min(2, Math.floor(b / 33.4)) * 3 + Math.min(2, Math.floor(a / 33.4))]) : [120, 132, 144]; }
      else if (EVON && D.cats.indexOf(layer) >= 0) { var ev = evOf(r, layer); c = hx(EVCOL[ev] || EVCOL['-']); }
      else { var v = pval(p, layer); c = v == null ? [120, 132, 144] : rampc(layer === 'growth' ? DIV : RAMP, v); lit *= 0.97 + Math.round(h * 2) * 0.03; }
      if (nLim && !PASS[p]) c = mixc(c, [18, 28, 40], 0.72);
      COL[i] = rgb(c, Math.round(lit * 40) / 40);
    }
  }
  function visibleCell(i, g, x, y, rad) { return x > -rad * 2 && x < W + rad * 2 && y > -rad * 2 && y < H + rad * 2 && (g || y < MAIN[3] + rad); }
  var SXC = new Float32Array(M), SYC = new Float32Array(M), SRC = new Float32Array(M), VIS = new Uint8Array(M);
  function project() { var k0 = sk(0) * F, ki = {}; insets.forEach(function (g) { ki[g] = sk(g) * F; }); for (var i = 0; i < M; i++) { var g = CG[i]; SXC[i] = sx(g, CX[i]); SYC[i] = sy(g, CY[i]); SRC[i] = g ? ki[g] : k0; VIS[i] = visibleCell(i, g, SXC[i], SYC[i], SRC[i]) ? 1 : 0; } }
  /* the land (fills, coast, rivers, borders, terrain glyphs, towns) is painted into a cached layer; while the map moves, the cached
     layer is shifted and scaled, and it is repainted sharply as soon as the map stands still. Insets are small and painted live. */
  var LC = null, VER = 0, lastMove = 0, settleT = 0;
  function markMove() { lastMove = performance.now(); clearTimeout(settleT); settleT = setTimeout(function () { soon(); }, 170); }
  function land(main, rad0, prog) {
    var i, ok = function (j) { return VIS[j] && (main ? !CG[j] : CG[j]); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    (main ? [0] : insets).forEach(function (g) { var rg = sk(g) * F; [[3.2, 'rgba(126,196,224,.16)'], [1.7, 'rgba(150,214,236,.26)']].forEach(function (b) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || !CB[i] || CG[i] !== g) continue; for (var d = 0; d < 6; d++) if (CB[i] & (1 << d)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d); } ctx.lineWidth = Math.max(2, Math.min(40, rg * b[0])); ctx.strokeStyle = b[1]; ctx.stroke(); }); });
    var byC = {}; for (i = 0; i < M; i++) { if (!ok(i)) continue; (byC[COL[i]] || (byC[COL[i]] = [])).push(i); }
    var grow = 1.02; Object.keys(byC).forEach(function (c) { ctx.beginPath(); byC[c].forEach(function (j) { hexPath(ctx, SXC[j], SYC[j], SRC[j] * grow); }); ctx.fillStyle = c; ctx.fill(); });
    if (WORLD && main) drawRivers(rad0); if (main && SHOWR) drawRoads(rad0); if (main) drawRail(rad0);
    if (rad0 > 4.5 && FINE && !WORLD) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!ok(i) || !PB[i]) continue; for (var d1 = 0; d1 < 3; d1++) if (PB[i] & (1 << d1)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d1); } ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(20,30,24,.16)'; ctx.stroke(); }
    ctx.beginPath(); for (i = 0; i < M; i++) { if (!ok(i) || !RB[i]) continue; for (var d3 = 0; d3 < 3; d3++) if (RB[i] & (1 << d3)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d3); }
    if (WORLD) { ctx.lineWidth = rad0 > 3 ? 1.6 : 0.9; ctx.strokeStyle = 'rgba(255,240,205,.55)'; ctx.stroke(); } else { ctx.setLineDash([5, 4]); ctx.lineWidth = rad0 > 3 ? 1.4 : 1; ctx.strokeStyle = 'rgba(255,248,226,.62)'; ctx.stroke(); ctx.setLineDash([]); }
    ctx.beginPath(); for (i = 0; i < M; i++) { if (!ok(i) || !CB[i]) continue; for (var d4 = 0; d4 < 6; d4++) if (CB[i] & (1 << d4)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d4); } ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(14,38,58,.7)'; ctx.stroke();
    if (main && rad0 > 6.5 && layer === 'terrain') { for (i = 0; i < M; i++) if (VIS[i] && !CG[i] && (rad0 > 16 || ((hsh(i) * 7.7) % 1) < 0.45)) {   /* r24: fewer repeated ornaments; every cell only when close in */ ctx.globalAlpha = nLim && !PASS[CPI[i]] ? 0.3 : 1; glyph(i, SXC[i], SYC[i], SRC[i]); } ctx.globalAlpha = 1; }
    if (main && WORLD && FINE && rad0 > 3.2) worldTowns(rad0);
    if (main && rad0 > 4 && layer !== 'terrain') for (i = 0; i < M; i++) if (VIS[i] && ISC[i] && !CG[i] && PL[CPI[i]][1] > 2000) { ctx.beginPath(); ctx.arc(SXC[i], SYC[i], Math.min(5, 1.2 + Math.log10(PL[CPI[i]][1]) * 0.6), 0, 7); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(12,28,44,.8)'; ctx.stroke(); }
  }
  function draw(now) {
    var prog = 1; if (!reduce && M < 30000) { if (start == null) start = now; prog = Math.min(1, (now - start) / 1000); }
    ctx.clearRect(0, 0, W, H); project();
    var i, rad0 = sk(0) * F, moving = performance.now() - lastMove < 160, cw = cv.width, ch = Math.round(MAIN[3] * dpr);
    if (!LC || LC.ver !== VER || LC.w !== cw || LC.h !== ch || (!moving && (LC.z !== cam.z || LC.x !== cam.x || LC.y !== cam.y))) {
      if (!LC || LC.w !== cw || LC.h !== ch) { var oc = document.createElement('canvas'); oc.width = cw; oc.height = ch; LC = { c: oc, g: oc.getContext('2d'), w: cw, h: ch }; }
      var keep = ctx; ctx = LC.g; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, MAIN[3]); land(true, rad0, prog); ctx = keep;
      LC.ver = VER; LC.z = cam.z; LC.x = cam.x; LC.y = cam.y;
    }
    FR.forEach(function (b) { rr(ctx, b[0], b[1], b[2], b[3], 12); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fill(); ctx.strokeStyle = 'rgba(232,181,58,.45)'; ctx.lineWidth = 1; ctx.stroke(); });
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, MAIN[3]); FR.forEach(function (b) { ctx.rect(b[0], b[1], b[2], b[3]); }); ctx.clip();
    ctx.globalAlpha = prog;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, MAIN[3]); ctx.clip();
    var f = cam.z / LC.z, dx = (-W / 2 - LC.x) * f + W / 2 + cam.x, dy = (-MAIN[3] / 2 - LC.y) * f + MAIN[3] / 2 + cam.y;
    ctx.imageSmoothingEnabled = true; ctx.drawImage(LC.c, 0, 0, LC.w, LC.h, dx, dy, W * f, MAIN[3] * f); ctx.restore();
    if (insets.length) land(false, rad0, prog);
    if (sel >= 0) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || PL[CPI[i]][9] !== sel) continue; for (var d5 = 0; d5 < 6; d5++) { var j5 = NB[i * 6 + d5]; if (j5 < 0 || PL[CPI[j5]][9] !== sel) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d5); } } ctx.setLineDash([6, 4]); ctx.lineWidth = 2.6; ctx.strokeStyle = '#f3cf68'; ctx.stroke(); ctx.setLineDash([]); }
    if (selP >= 0) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || CPI[i] !== selP) continue; for (var d6 = 0; d6 < 6; d6++) { var j6 = NB[i * 6 + d6]; if (j6 < 0 || CPI[j6] !== selP) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d6); } } ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(232,181,58,.9)'; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0; }
    if (selP < 0 && selM >= 0 && AP && AP[selM][10] >= 0) { var mx = sx(AP[selM][10], AP[selM][7]), my = sy(AP[selM][10], AP[selM][8]); ctx.beginPath(); ctx.arc(mx, my, 7, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(232,181,58,.9)'; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0; }
    PIN.forEach(function (p, k) { var r = AP && AP[p]; if (!r || r[10] < 0) return; var g = r[10], X0 = sx(g, r[7]), Y0 = sy(g, r[8]); if (X0 < -20 || X0 > W + 20 || Y0 < -20 || Y0 > H + 20) return; ctx.beginPath(); ctx.arc(X0, Y0 - 14, 9, 0, 7); ctx.fillStyle = PINC[k]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0c1c2c'; ctx.stroke(); ctx.fillStyle = '#0c1c2c'; ctx.font = '700 11px "Public Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k + 1), X0, Y0 - 14); ctx.textAlign = 'start'; });
    if (hover >= 0 && VIS[hover] && !WORLD) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || CPI[i] !== CPI[hover]) continue; for (var d7 = 0; d7 < 6; d7++) { var j7 = NB[i * 6 + d7]; if (j7 < 0 || CPI[j7] !== CPI[hover]) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d7); } } ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke(); }
    if (hover >= 0 && VIS[hover] && WORLD) { ctx.beginPath(); hexPath(ctx, SXC[hover], SYC[hover], SRC[hover]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore();
    // a soft vignette, like the edge of a map table
    var vg = ctx.createRadialGradient(W / 2, MAIN[3] / 2, Math.min(W, MAIN[3]) * 0.45, W / 2, MAIN[3] / 2, Math.hypot(W, MAIN[3]) * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,12,22,.38)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, MAIN[3]);
    if (prog >= 0.5) { bannerBoxes(); if (WORLD && FINE) worldLabels(1); drawPoi(rad0); drawRank(); placeNames(); if (WORLD && FINE) worldLabels(2); else labels(); banners(Math.min(1, (prog - 0.5) / 0.5)); }
    if (prog >= 1 && GAME.marks) GAME.marks();
    drawMini(); scheduleView();
    if (prog < 1) requestAnimationFrame(draw);
  }
  function redraw() { start = -1e9; draw(performance.now()); }
  var USED = [], BANN = [];
  function hit(b) { return USED.some(function (u) { return u[0] < b[0] + b[2] && b[0] < u[0] + u[2] && u[1] < b[1] + b[3] && b[1] < u[1] + u[3]; }); }
  function fmtPop(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n); }
  function bannerBoxes() {
    BANN = []; USED = [[W - 58, 0, 58, 150]]; ctx.save(); ctx.font = 'small-caps 700 13px "Public Sans", system-ui, sans-serif';
    var n = WORLD ? D.cities.length : Math.min(D.cities.length, (D.shown || 18) + Math.max(0, Math.round((cam.z - 1) * 6)));
    for (var i = 0; i < n; i++) {
      var c = D.cities[i], g = CP[i][2], x = sx(g, CP[i][0]), y = sy(g, CP[i][1]); if (x < 0 || x > W || y < 26 || y > H || (!g && y > MAIN[3])) continue;
      var pill = fmtPop(c[3]), pw = ctx.measureText(pill).width + 12, w = pw + ctx.measureText(c[0]).width + 14, b = [Math.max(2, Math.min(W - w - 2, x - w / 2)), y - 26, w, 20];
      if (hit(b) || hit([x - 6, y - 6, 12, 12])) continue; USED.push(b, [x - 6, y - 6, 12, 12]); BANN.push([i, x, y, b, pw, pill]);
    }
    ctx.restore();
  }
  // close in, the names of the places themselves appear, largest first, never on top of each other
  function placeNames() {
    if (!FINE || sk(0) * F < 9) return; var cand = []; for (var p = 0; p < NP; p++) { var c = CEN[p]; if (c >= 0 && VIS[c] && !CG[c] && SYC[c] < MAIN[3] - 10) cand.push(p); }
    var shown = {}; BANN.forEach(function (o) { shown[D.cities[o[0]][0]] = 1; }); cand = cand.filter(function (p) { return !shown[PL[p][0]]; });
    cand.sort(function (a, b) { return PL[b][1] - PL[a][1]; }); ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    cand.slice(0, 160).forEach(function (p) { var c = CEN[p], big = PL[p][1] > 50000, fs = big ? 13 : 11.5; ctx.font = (big ? '700 ' : '600 ') + fs + 'px "Public Sans", system-ui, sans-serif'; var t = PL[p][0], w = ctx.measureText(t).width + 8, b = [SXC[c] - w / 2, SYC[c] + SRC[c] * 0.55, w, fs + 5]; if (b[0] < 0 || b[0] + w > W || hit(b)) return; USED.push(b);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,24,38,.78)'; ctx.strokeText(t, SXC[c], b[1] + b[3] / 2); ctx.fillStyle = '#fbf6e6'; ctx.fillText(t, SXC[c], b[1] + b[3] / 2); });
    ctx.restore();
  }
  /* world: rivers, towns of real places, physical names, country names and points of interest (wonders and facilities) */
  var RIV = (D.rivers || []).map(function (rv) { var pts = []; for (var j = 1; j + 1 < rv.length; j += 2) pts.push([rv[j] / D.s, rv[j + 1] / D.s]); return [rv[0], pts]; });
  // r23: roads (Natural Earth 1:10m): motorways gold on a dark casing, highways cream, main roads from closer zoom; drawn on the land layer
  var SHOWR = true, ROADS = ((WORLD ? D.roads : D.fine && D.fine.roads) || []).map(function (rd) { var pts = [], a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, k = WORLD ? D.s : 1; for (var j = 1; j + 1 < rd.length; j += 2) { var x = rd[j] / k, y = rd[j + 1] / k; pts.push([x, y]); a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } return [rd[0], pts, a, b, c, d]; });
  // r24: railways (Natural Earth 1:10m): a dark line with white sleepers, main lines first, other lines from closer zoom
  var RAIL = ((WORLD ? D.rail : D.fine && D.fine.rail) || []).map(function (rd) { var pts = [], a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, k = WORLD ? D.s : 1; for (var j = 1; j + 1 < rd.length; j += 2) { var x = rd[j] / k, y = rd[j + 1] / k; pts.push([x, y]); a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } return [rd[0], pts, a, b, c, d]; });
  var RAILN = [0, 0, 0], ROADN = [0, 0, 0]; RAIL.forEach(function (rd) { RAILN[rd[0]] = (RAILN[rd[0]] || 0) + 1; }); ROADS.forEach(function (rd) { ROADN[rd[0]] = (ROADN[rd[0]] || 0) + 1; });
  function drawRail(rad0) {
    if (!RAIL.length || !SHOWP.rail) return; var z = cam.z, minCls = WORLD ? (z < 2 ? -1 : 0) : (RAILN[0] < 25 ? (z < 2.2 ? 1 : 2) : (z < 1.4 ? 0 : z < 3 ? 1 : 2)); if (minCls < 0) return;   /* r27: where the source has (almost) no main lines, as in Switzerland, the secondary lines are the network */
    var vx0 = Infinity, vx1 = -Infinity, vy0 = Infinity, vy1 = -Infinity; [[0, 0], [W, 0], [0, MAIN[3]], [W, MAIN[3]]].forEach(function (pt) { var gx = ux(pt[0]), gy = uy(pt[1]); vx0 = Math.min(vx0, gx); vx1 = Math.max(vx1, gx); vy0 = Math.min(vy0, gy); vy1 = Math.max(vy1, gy); });
    ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; var base = Math.max(1, Math.min(3, rad0 * 0.17));
    for (var cls = 2; cls >= 0; cls--) { if (cls > minCls) continue; var w = base * (cls === 0 ? 1.15 : cls === 1 ? 0.95 : 0.75);
      ctx.beginPath(); RAIL.forEach(function (rd) { if (rd[0] !== cls || rd[4] < vx0 || rd[2] > vx1 || rd[5] < vy0 || rd[3] > vy1) return; rd[1].forEach(function (pt, j) { var x = sx(0, pt[0]), y = sy(0, pt[1]); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); });
      ctx.setLineDash([]); ctx.lineWidth = w + 1.4; ctx.strokeStyle = 'rgba(24,30,40,.82)'; ctx.stroke(); ctx.setLineDash([w * 2.2, w * 2.2]); ctx.lineWidth = w * 0.55; ctx.strokeStyle = cls === 0 ? 'rgba(250,250,250,.95)' : 'rgba(236,236,236,.8)'; ctx.stroke(); }
    ctx.setLineDash([]); ctx.restore();
  }
  function ux(X) { var o = groups[0]; return ((X - W / 2 - cam.x) / cam.z + W / 2 - o.ox) / o.k + o.x0; }
  function uy(Y) { var o = groups[0]; return o.y1 - (((Y - MAIN[3] / 2 - cam.y) / cam.z + MAIN[3] / 2) - o.oy) / o.k; }
  function drawRoads(rad0) {
    if (!ROADS.length) return; var z = cam.z, minCls = WORLD ? (z < 1.4 ? -1 : z < 2.5 ? 0 : 1) : (ROADN[0] + ROADN[1] < 80 || z >= 1.6 ? 2 : 1); if (minCls < 0) return;   /* r27: a small network shows its main roads from the start */
    var vx0 = Infinity, vx1 = -Infinity, vy0 = Infinity, vy1 = -Infinity; [[0, 0], [W, 0], [0, MAIN[3]], [W, MAIN[3]]].forEach(function (pt) { var gx = ux(pt[0]), gy = uy(pt[1]); vx0 = Math.min(vx0, gx); vx1 = Math.max(vx1, gx); vy0 = Math.min(vy0, gy); vy1 = Math.max(vy1, gy); });
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; var base = Math.max(WORLD ? 0.7 : 1, Math.min(3.4, rad0 * 0.2));
    for (var cls = 2; cls >= 0; cls--) { if (cls > minCls) continue; var w = base * (cls === 0 ? 1.25 : cls === 1 ? 1 : 0.7);
      ctx.beginPath(); ROADS.forEach(function (rd) { if (rd[0] !== cls || rd[4] < vx0 || rd[2] > vx1 || rd[5] < vy0 || rd[3] > vy1) return; rd[1].forEach(function (pt, j) { var x = sx(0, pt[0]), y = sy(0, pt[1]); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); });
      ctx.lineWidth = w + 1.6; ctx.strokeStyle = 'rgba(52,38,24,.55)'; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = cls === 0 ? '#f2c14e' : cls === 1 ? '#f4e6c4' : 'rgba(250,244,228,.9)'; ctx.stroke(); }
    ctx.restore();
  }
  function drawRivers(rad0) {
    if (!RIV.length) return; var k0 = sk(0); ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    RIV.forEach(function (rv) { if (rv[0] > 2 + Math.log2(Math.max(1, cam.z)) * 1.6) return; ctx.beginPath(); rv[1].forEach(function (pt, j) { var x = sx(0, pt[0]), y = sy(0, pt[1]); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.lineWidth = Math.max(0.7, Math.min(4.5, (7.5 - rv[0]) * 0.22 * Math.sqrt(cam.z))); ctx.strokeStyle = 'rgba(62,128,178,.85)'; ctx.stroke(); });
    ctx.restore();
  }
  function worldTowns(rad0) {
    var s = Math.min(46, rad0 * 1.15); ctx.save();
    for (var i = 0; i < N; i++) { var t = T[i]; if (!(t[2] > 0)) continue; var minPop = rad0 > 14 ? 0 : rad0 > 8 ? 20000 : rad0 > 5 ? 120000 : 600000; if (t[2] < minPop) continue;
      var x = sx(0, X[i]), y = sy(0, Y[i]); if (x < -40 || x > W + 40 || y < -40 || y > MAIN[3] + 20) continue; townAt(x, y, s, t[2], t[6] > 0 ? t[6] : 0, ((t[0] * 7 + t[1] * 13) % 10) / 10); }
    ctx.restore();
  }
  /* r24: points of interest on every map (world and country): one layer per kind, each switchable on its own */
  var PD = WORLD ? D : (D.fine || {}), PK = WORLD ? D.s : 1;
  var POIK = (PD.fk || []).map(function (k) { return { biosphere: ['UNESCO biosphere reserve', '#2e9d5b', 'biosphere'], geopark: ['UNESCO Global Geopark', '#a0673a', 'geopark'], ixp: ['Internet exchange point', '#2f7de1', 'ixp'], datacentre: ['Data centre', '#5b6ee8', 'datacentre'], nuclear: ['Nuclear power station', '#f2c230', 'nuclear'], coal: ['Coal power station', '#8a8f96', 'coal'], chemical: ['Chemical park or refinery', '#c05ad8', 'chemical'], seaport: ['Seaport', '#3aa0e0', 'seaport'], terminal: ['Inland terminal or dry port', '#3fc28a', 'terminal'], zone: ['Special economic zone or free port', '#e0763a', 'zone'], learning: ['UNESCO Learning City', '#b98af0', 'learning'], university: ['Research university', '#d14b6f', 'university'], airport: ['Airport', '#e8eef6', 'airport'] }[k] || [k, '#999', k]; });
  var WHC = { c: ['wc', 'cultural', '#b8862a', 'rgba(240,196,80,.95)'], n: ['wn', 'natural', '#2f8a4e', 'rgba(110,200,120,.95)'], m: ['wm', 'mixed', '#2b7f8f', 'rgba(100,190,210,.95)'] };
  var SHOWP = { wc: true, wn: true, wm: true, nuclear: true, coal: true, chemical: true, seaport: true, terminal: true, zone: true, airport: !WORLD, learning: false, rail: true, biosphere: true, geopark: true, university: true }, PHIT = [];
  function badge(x, y, r, fill, ring, draw) { ctx.beginPath(); ctx.arc(x + 1, y + 2, r, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); var gr = ctx.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r); var fc = hx(fill); gr.addColorStop(0, rgb(fc, 1.35)); gr.addColorStop(1, rgb(fc, .85)); ctx.fillStyle = gr; ctx.fill(); ctx.lineWidth = Math.max(1.5, r * .16); ctx.strokeStyle = ring; ctx.stroke(); ctx.save(); ctx.translate(x, y); ctx.scale(r / 10, r / 10); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; draw(); ctx.restore(); }
  var ICON = {
    cultural: function () { ctx.fillRect(-6, 4, 12, 2); ctx.fillRect(-6, -5, 12, 1.6); ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(0, -9); ctx.lineTo(7, -5); ctx.fill(); [-4.5, -1.5, 1.5, 4.5].forEach(function (x) { ctx.fillRect(x - .7, -3.5, 1.4, 7.5); }); },
    natural: function () { ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-2, -5); ctx.lineTo(1, 0); ctx.lineTo(3.5, -3); ctx.lineTo(8, 6); ctx.fill(); ctx.fillStyle = '#d9f2ff'; ctx.beginPath(); ctx.moveTo(-2, -5); ctx.lineTo(-3.6, -2); ctx.lineTo(-.6, -2.4); ctx.fill(); },
    mixed: function () { ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-3, -3); ctx.lineTo(1, 6); ctx.fill(); ctx.fillRect(1.5, -1, 6, 1.3); [2.5, 5, 7].forEach(function (x) { ctx.fillRect(x - .5, .3, 1, 5.7); }); },
    nuclear: function () { ctx.beginPath(); ctx.moveTo(-6, 7); ctx.quadraticCurveTo(-3, 0, -5, -6); ctx.lineTo(5, -6); ctx.quadraticCurveTo(3, 0, 6, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(2, -8.5, 2.2, 0, 7); ctx.arc(-1, -9.5, 1.8, 0, 7); ctx.fill(); },
    coal: function () { ctx.fillRect(-7, -1, 14, 8); ctx.fillRect(-5, -8, 3, 8); ctx.fillRect(1, -6, 3, 6); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(-3, -10, 2.2, 0, 7); ctx.fill(); },
    chemical: function () { ctx.beginPath(); ctx.moveTo(-2.5, -8); ctx.lineTo(2.5, -8); ctx.lineTo(2.5, -2); ctx.lineTo(7, 7); ctx.lineTo(-7, 7); ctx.lineTo(-2.5, -2); ctx.fill(); },
    seaport: function () { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -6, 2, 0, 7); ctx.moveTo(0, -4); ctx.lineTo(0, 7); ctx.moveTo(-6, 2); ctx.quadraticCurveTo(-5, 7, 0, 7); ctx.quadraticCurveTo(5, 7, 6, 2); ctx.moveTo(-3.5, -1); ctx.lineTo(3.5, -1); ctx.stroke(); },
    terminal: function () { ctx.fillRect(-7, -5, 6.5, 5); ctx.fillRect(.5, -5, 6.5, 5); ctx.fillRect(-3.5, 1, 7, 5); },
    biosphere: function () { ctx.beginPath(); ctx.moveTo(0, -8); ctx.bezierCurveTo(8, -6, 8, 4, 0, 8); ctx.bezierCurveTo(-8, 4, -8, -6, 0, -8); ctx.fill(); ctx.strokeStyle = 'rgba(19,40,60,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 7); ctx.stroke(); },
    geopark: function () { ctx.beginPath(); ctx.moveTo(-9, 7); ctx.lineTo(-3, -5); ctx.lineTo(1, 1); ctx.lineTo(4, -3); ctx.lineTo(9, 7); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(19,40,60,.9)'; ctx.fillRect(-9, 5, 18, 2); },
    ixp: function () { ctx.fillRect(-1, -1, 2, 2); [[-6, -6], [6, -6], [-6, 6], [6, 6]].forEach(function (q) { ctx.fillRect(q[0] - 1.6, q[1] - 1.6, 3.2, 3.2); ctx.fillRect(Math.min(0, q[0]), q[1] > 0 ? 0 : q[1], Math.abs(q[0]) + 0.01 > 0 ? 1.2 : 1.2, Math.abs(q[1])); }); }, datacentre: function () { for (var i = 0; i < 3; i++) { ctx.fillRect(-6, -7 + i * 5, 12, 3.6); } ctx.clearRect(3.4, -6, 1.4, 1.4); ctx.clearRect(3.4, -1, 1.4, 1.4); ctx.clearRect(3.4, 4, 1.4, 1.4); }, zone: function () { ctx.fillRect(-5, -8, 1.8, 16); ctx.beginPath(); ctx.moveTo(-3.2, -8); ctx.lineTo(7, -5); ctx.lineTo(-3.2, -1.5); ctx.fill(); },
    airport: function () { ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(1.4, -7); ctx.lineTo(1.4, -2.5); ctx.lineTo(8, 1.5); ctx.lineTo(8, 3.2); ctx.lineTo(1.4, 1.2); ctx.lineTo(1.2, 5.5); ctx.lineTo(3.4, 7.3); ctx.lineTo(3.4, 8.6); ctx.lineTo(0, 7.6); ctx.lineTo(-3.4, 8.6); ctx.lineTo(-3.4, 7.3); ctx.lineTo(-1.2, 5.5); ctx.lineTo(-1.4, 1.2); ctx.lineTo(-8, 3.2); ctx.lineTo(-8, 1.5); ctx.lineTo(-1.4, -2.5); ctx.lineTo(-1.4, -7); ctx.closePath(); ctx.fill(); },
    rail: function () { ctx.fillRect(-6, -8, 12, 12); ctx.fillStyle = 'rgba(19,40,60,.9)'; ctx.fillRect(-4.2, -6.2, 8.4, 4); ctx.fillStyle = '#fff'; ctx.fillRect(-7, 6, 14, 1.6); ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(-7, 8.5); ctx.moveTo(5, 4); ctx.lineTo(7, 8.5); ctx.lineWidth = 1.6; ctx.stroke(); },
    roads: function () { ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(3, -9); ctx.lineTo(8, 9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(19,40,60,.9)'; [-6, -1, 4].forEach(function (y) { ctx.fillRect(-.8, y, 1.6, 3); }); },
    learning: function () { ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(0, -6); ctx.lineTo(8, -2); ctx.lineTo(0, 2); ctx.fill(); ctx.fillRect(-4.5, 0, 9, 5); }
  };
  function drawPoi(rad0) {
    PHIT = []; var z = cam.z, bz = WORLD ? 2.5 : 1, fz = WORLD ? 3.5 : 1, DOTS = [];
    function place(x, y, r) { if (x < -r || x > W + r || y < -r || y > MAIN[3] + r) return false; var bx = [x - r - 2, y - r - 2, 2 * r + 4, 2 * r + 4]; if (hit(bx)) return false; USED.push(bx); return true; }   /* no badge on a banner, a label or another badge */
    function dot(x, y, col, kind, o) { if (x < 0 || x > W || y < 0 || y > MAIN[3]) return; DOTS.push([x, y, col, kind, o]); }
    var big = z >= bz, rb = WORLD ? Math.min(12, 5.5 + z * 0.35) : Math.min(15, 8.5 + z * 0.6);
    (PD.whs || []).forEach(function (w) { var K = WHC[w[2]] || WHC.c; if (!SHOWP[K[0]]) return; var x = sx(0, w[3] / PK), y = sy(0, w[4] / PK);
      if (big && place(x, y, rb)) { badge(x, y, rb, K[2], '#f3d98a', ICON[K[1]]); PHIT.push([x, y, rb, 'w', w]); } else dot(x, y, K[3], 'w', w); });
    if (z >= fz) (PD.poi || []).forEach(function (f) { var K = POIK[f[0]]; if (!K || !SHOWP[K[2]]) return; var x = sx(0, f[2] / PK), y = sy(0, f[3] / PK), r = WORLD ? Math.min(11, 5 + z * 0.3) : Math.min(13, 7.5 + z * 0.5);
      if (z >= Math.max(bz, fz) && place(x, y, r)) { badge(x, y, r, '#13283c', K[1], ICON[K[2]] || ICON.zone); PHIT.push([x, y, r, 'f', f]); } else dot(x, y, K[1], 'f', f); });
    /* r24: points that do not get a symbol are gathered per colour on a coarse screen grid: one dot per cluster, larger for more points */
    var cell = WORLD ? (z < 1.6 ? 22 : 14) : 12, bins = {};
    DOTS.forEach(function (d) { var k = d[2] + '|' + Math.floor(d[0] / cell) + ',' + Math.floor(d[1] / cell), b = bins[k] || (bins[k] = [0, 0, 0, d[2], d[3], d[4]]); b[0] += d[0]; b[1] += d[1]; b[2]++; });
    Object.keys(bins).forEach(function (k) { var b = bins[k], x = b[0] / b[2], y = b[1] / b[2], r = Math.min(7, (WORLD ? 2 : 2.8) + Math.sqrt(b[2]) * 0.9 + z * 0.15);
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = b[3]; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(12,24,38,.7)'; ctx.stroke();
      if (b[2] > 1 && r >= 5) { ctx.fillStyle = '#0c1c2c'; ctx.font = '700 9px "Public Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(b[2]), x, y + .5); ctx.textAlign = 'start'; }
      PHIT.push([x, y, Math.max(6, r), b[4], b[5], b[2]]); });
  }
  function poiAt(px, py) { for (var j = PHIT.length - 1; j >= 0; j--) { var h = PHIT[j]; if (Math.hypot(h[0] - px, h[1] - py) <= h[2] + 2) return h; } return null; }
  function unMiller(y) { return (Math.atan(Math.exp(y * Math.PI / 180 / 1.25)) - Math.PI / 4) / 0.4 * 180 / Math.PI; }
  function hkm(a1, o1, a2, o2) { var r = Math.PI / 180, d = Math.sin((a2 - a1) * r / 2), e = Math.sin((o2 - o1) * r / 2); return 12742 * Math.asin(Math.min(1, Math.sqrt(d * d + Math.cos(a1 * r) * Math.cos(a2 * r) * e * e))); }
  /* r24: the covered places nearest a point of interest, from Nestlyzer's own records (none listed where there is no coverage) */
  /* NZ15-01/02: nearby places are found by great-circle distance between true coordinates. In a country atlas the complete
     roster is searched; on the world map the real place records are loaded for the few 10-degree cells around the point
     (never the drawing tiles), so a missing tile can never pass for missing coverage. */
  var NEARC = {};
  function nearCells(lat, lon, km) { var dl = km / 111.2, dn = km / (111.2 * Math.max(0.05, Math.cos(lat * Math.PI / 180))), ks = {}; for (var a = lat - dl; a <= lat + dl + 1e-9; a += Math.min(dl, 5)) for (var o = lon - dn; o <= lon + dn + 1e-9; o += Math.min(dn, 5)) ks[Math.floor(o / 10) + '_' + Math.floor(a / 10)] = 1; [[lat - dl, lon - dn], [lat - dl, lon + dn], [lat + dl, lon - dn], [lat + dl, lon + dn]].forEach(function (c) { ks[Math.floor(c[1] / 10) + '_' + Math.floor(c[0] / 10)] = 1; }); return Object.keys(ks); }
  function nearby(lat, lon, done) {
    if (lat == null || lon == null || !isFinite(lat) || !isFinite(lon)) { done([]); return; }
    if (WORLD) { var keys = nearCells(lat, lon, 60).filter(function (k) { return D.near && D.near[k]; });
      Promise.all(keys.map(function (k) { return NEARC[k] || (NEARC[k] = gunzipJSON(D.near[k]).catch(function () { delete NEARC[k]; return null; })); })).then(function (parts) {
        if (parts.some(function (x) { return x === null; })) { done(null); return; }
        var out = []; parts.forEach(function (rows) { (rows || []).forEach(function (r) { var k = hkm(lat, lon, r[1], r[2]); if (k <= 60) out.push([k, r[0], r[5], r[3], r[4]]); }); }); out.sort(function (a, b) { return a[0] - b[0]; }); done(out.slice(0, 4)); });
      return; }
    if (!AP) { setTimeout(function () { nearby(lat, lon, done); }, 300); return; }
    var out = [], L = AP || []; for (var q = 0; q < L.length; q++) { if (L[q][LATI] == null) continue; var k2 = hkm(lat, lon, L[q][LATI], L[q][LONI]); if (k2 <= 30) out.push([k2, L[q][0], L[q][1], q]); } out.sort(function (a, b) { return a[0] - b[0]; }); done(out.slice(0, 4));
  }
  function nearHTML(lat, lon) {
    var id = 'at-near' + (++nearHTML.n);
    setTimeout(function () { nearby(lat, lon, function (nb) { var el = document.getElementById(id); if (!el) return;
      if (nb === null) { el.innerHTML = '<p class="small">The list of nearby places could not be loaded; reload the page to try again.</p>'; return; }
      if (!nb.length) { el.innerHTML = '<p class="small">' + (WORLD ? 'No place Nestlyzer covers has its reference point within 60 km of this point, so there are no local figures to show here.' : 'No place of ' + esc(D.name) + ' has its centre within 30 km of this point.') + '</p>'; return; }
      el.innerHTML = '<ul class="at-near">' + nb.map(function (n) { return WORLD ? '<li><span>' + (D.info[n[3]] ? '<a href="' + D.info[n[3]].href + '#p=' + encodeURIComponent(n[4]) + '">' + esc(n[1]) + '</a>, ' + esc(REG[n[3]].name) : esc(n[1])) + '</span><small>' + Math.max(1, Math.round(n[0])) + ' km' + (n[2] ? ' · ' + fmtPop(n[2]) : '') + '</small></li>' : '<li><button type="button" class="at-go" data-p="' + n[3] + '">' + esc(n[1]) + '</button><small>' + Math.max(1, Math.round(n[0])) + ' km · ' + fmtPop(n[2]) + '</small></li>'; }).join('') + '</ul><p class="small">Distances are great-circle lines between the reference points of each place, not travel distances.</p>'; }); }, 0);
    return '<h3>Nestlyzer places nearby</h3><div id="' + id + '" aria-live="polite"><p class="small">Looking for places nearby…</p></div>';
  }
  nearHTML.n = 0;
  function poiLatLon(h) { var o = h[4], k = D.kx || 1; if (h[3] === 'w') return WORLD ? [unMiller(o[4]), o[3]] : [o[4] * D.s, o[3] * D.s / k]; return WORLD ? [unMiller(o[3]), o[2]] : [o[3] * D.s, o[2] * D.s / k]; }   // map units back to degrees (one tile = D.s degrees of latitude)
  function poiPanel(h) {
    if (!panel) return; var o = h[4], out; selM = -1; selP = -1; VSEL = h[3] === 'w' ? { t: 'w', id: String(o[0]) } : { t: 'f', id: (PD.fk ? PD.fk[o[0]] : o[0]) + '~' + o[1] };
    if (h[3] === 'w') out = crumb([rootCrumb(), [o[1]]]) + '<p class="at-pk">UNESCO World Heritage · ' + (o[2] === 'n' ? 'natural' : o[2] === 'm' ? 'cultural and natural' : 'cultural') + '</p><h2 tabindex="-1">' + esc(o[1]) + '</h2><p class="small">Inscribed on the UNESCO World Heritage List in ' + o[5] + '.</p><figure class="at-ph" id="at-ph" hidden></figure><p><a class="at-btn" href="https://whc.unesco.org/en/list/' + o[0] + '" rel="noopener" target="_blank">Read about it at UNESCO</a></p>' + nearHTML(poiLatLon(h)[0], poiLatLon(h)[1]) + '<p class="small">Source: UNESCO World Heritage Centre, CC BY-SA 3.0 IGO. The point marks the site\'s reference position; many sites are larger or made of several parts.</p>';
    else { var K = POIK[o[0]]; out = crumb([rootCrumb(), [o[1]]]) + '<p class="at-pk">' + esc(K[0]) + '</p><h2 tabindex="-1">' + esc(o[1]) + '</h2>' + (PD.plb[o[4]] ? '<p class="small">' + esc(PD.plb[o[4]]) + (o[5] ? ', ' + esc(o[5]) : '') + '</p>' : '') + nearHTML(poiLatLon(h)[0], poiLatLon(h)[1]) + '<p class="small">A point of reference from the named source, not a hazard, pollution or safety assessment, and not a travel time. Positions are rounded.</p>'; }
    panel.innerHTML = out + '<div class="at-acts"><button type="button" class="at-btn ghost" data-list>' + (WORLD ? 'All countries' : 'All regions') + '</button></div>'; showTab('region'); focusHead();
    if (h[3] === 'w') whsPhoto(o[0], o[1]);
  }
  /* r25: a photo of the heritage site from Wikimedia Commons (through the site's Wikidata item, World Heritage id P757), with its
     author, licence and file page; loaded only when the card opens, cached, and left out silently if none is found */
  var WPH = {};
  function stripH(t) { var d = document.createElement('div'); d.innerHTML = String(t || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function whsPhoto(id, name) {
    var key = String(id); if (!/^[0-9]+[a-z]*$/i.test(key) || !window.fetch) return;
    var job = WPH[key] || (WPH[key] = fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent('SELECT ?img WHERE { ?i wdt:P757 "' + key + '" ; wdt:P18 ?img } LIMIT 1'), { headers: { Accept: 'application/sparql-results+json' } })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { var b = j && j.results && j.results.bindings[0]; if (!b) return null; var f = decodeURIComponent(String(b.img.value).split('/Special:FilePath/')[1] || ''); if (!f) return null;
        return fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', titles: 'File:' + f, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '640', format: 'json', origin: '*' }).toString()).then(function (r) { return r.ok ? r.json() : null; }).then(function (k) {
          var pg = k && k.query && k.query.pages, x = pg && pg[Object.keys(pg)[0]], ii = x && x.imageinfo && x.imageinfo[0]; if (!ii || !ii.thumburl) return null; var m = ii.extmetadata || {};
          return { src: ii.thumburl, page: ii.descriptionurl, author: stripH(m.Artist && m.Artist.value).slice(0, 80), licence: stripH(m.LicenseShortName && m.LicenseShortName.value).slice(0, 40) }; }); })
      .catch(function () { return null; }));
    job.then(function (ph) { var fg = document.getElementById('at-ph'); if (!ph || !fg) return;
      fg.innerHTML = '<img src="' + esc(ph.src) + '" alt="' + esc(name) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"><figcaption>' + esc([ph.author, ph.licence, 'Wikimedia Commons'].filter(Boolean).join(' · ')) + (ph.page ? ' · <a href="' + esc(ph.page) + '" target="_blank" rel="noopener">Photo page and licence</a>' : '') + '</figcaption>'; fg.hidden = false; });
  }
  // country names for the whole world (centre of each country's cells), and the names of mountains, deserts and plains
  var CLAB = []; if (WORLD && FINE) { var acc = {}; for (var i5 = 0; i5 < M; i5++) { var ci5 = PL[CPI[i5]][12], o5 = acc[ci5] || (acc[ci5] = [0, 0, 0]); o5[0] += CX[i5]; o5[1] += CY[i5]; o5[2]++; } Object.keys(acc).forEach(function (k) { var o = acc[k]; CLAB.push([D.fine.ctry[k], o[0] / o[2], o[1] / o[2], o[2]]); }); CLAB.sort(function (a, b) { return b[3] - a[3]; }); }
  function worldLabels(part) {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; var k0 = sk(0) * F;
    if (part === 1) CLAB.forEach(function (c) { var fs = Math.max(9, Math.min(34, Math.sqrt(c[3]) * k0 * 0.55)); if (fs < 10 || (k0 > 22 && c[3] > 40)) return; var x = sx(0, c[1]), y = sy(0, c[2]); if (y < 0 || y > MAIN[3]) return;
      var txt = c[0].toUpperCase(); ctx.font = '700 ' + fs + 'px "Bricolage", "Public Sans", system-ui, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = (fs * 0.2) + 'px';
      var w = ctx.measureText(txt).width, b = [x - w / 2 - fs * 0.6, y - fs * 0.7, w + fs * 1.2, fs * 1.4]; if (b[0] < 0 || b[0] + b[2] > W || hit(b)) return; USED.push(b);
      ctx.lineWidth = Math.max(2, fs * 0.14); ctx.strokeStyle = 'rgba(20,30,40,.45)'; ctx.strokeText(txt, x, y); ctx.fillStyle = 'rgba(255,246,222,.78)'; ctx.fillText(txt, x, y); });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    if (part === 2) (D.plabels || []).forEach(function (l) { if (l[4] > 1 + cam.z * 0.9) return; var x = sx(0, l[2] / D.s), y = sy(0, l[3] / D.s); if (x < 0 || x > W || y < 0 || y > MAIN[3]) return;
      var mtn = l[1] === 'Range/mtn', des = l[1] === 'Desert', fs = Math.max(10, Math.min(16, 10 + cam.z * 0.5)); ctx.font = 'italic 600 ' + fs + 'px "Public Sans", system-ui, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = (fs * 0.12) + 'px';
      var w = ctx.measureText(l[0]).width, b = [x - w / 2, y - fs * 0.6, w, fs * 1.2]; if (b[0] < 2 || b[0] + w > W - 2 || hit(b)) return; USED.push(b);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,250,235,.55)'; ctx.strokeText(l[0], x, y); ctx.fillStyle = mtn ? '#5b3f26' : des ? '#8a5a1e' : '#2e4a3a'; ctx.fillText(l[0], x, y); });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
  }
  function labels() {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    REG.map(function (R, i) { return i; }).filter(function (i) { return REG[i].k > 2; }).sort(function (a, b) { return REG[b].k - REG[a].k; }).forEach(function (ri) {
      var R = REG[ri], x = sx(0, R.x), y = sy(0, R.y), fs = Math.max(10, Math.min(38, Math.sqrt(R.k) * sk(0) * 0.6)); if (fs < 10.5 || y < 0 || y > MAIN[3] || (FINE && sk(0) * F > 16)) return;
      var txt = R.name.toUpperCase(); ctx.font = '700 ' + fs + 'px "Bricolage", "Public Sans", system-ui, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = (fs * 0.26) + 'px';
      var w = ctx.measureText(txt).width, b = [x - w / 2, y - fs * 0.6, w, fs * 1.2]; if (b[0] < 0 || b[0] + w > W || hit(b)) return; USED.push(b);
      ctx.lineWidth = Math.max(2, fs * 0.12); ctx.strokeStyle = 'rgba(20,30,40,.4)'; ctx.strokeText(txt, x, y); ctx.fillStyle = 'rgba(255,246,222,' + (layer === 'terrain' ? 0.66 : 0.82) + ')'; ctx.fillText(txt, x, y);
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
  }
  function banners(a) {
    ctx.save(); ctx.globalAlpha = a; ctx.font = 'small-caps 700 13px "Public Sans", system-ui, sans-serif'; ctx.textBaseline = 'middle';
    BANN.forEach(function (o) {
      var i = o[0], c = D.cities[i], x = o[1], y = o[2], b = o[3];
      ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, b[1] + b[3]); ctx.strokeStyle = 'rgba(232,181,58,.85)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, i === 0 ? 5 : 3.8, 0, 7); ctx.fillStyle = i === 0 ? '#E8B53A' : '#f5efe0'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#0c1c2c'; ctx.stroke();
      rr(ctx, b[0], b[1], b[2], b[3], 6); ctx.fillStyle = 'rgba(12,24,38,.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(232,181,58,.75)'; ctx.stroke();
      rr(ctx, b[0] + 2, b[1] + 2, o[4] - 2, b[3] - 4, 4); ctx.fillStyle = WORLD ? '#3b7fb8' : '#3f8f4e'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(o[5], b[0] + 7, b[1] + 10); ctx.fillStyle = '#f4ead0'; ctx.fillText(c[0], b[0] + o[4] + 6, b[1] + 10);
    });
    ctx.restore();
  }
  /* glyphs: the terrain of each cell, varied by climate, height and a stable random seed; towns sit on the cell at each place's real position */
  function house(px, py, s, wall, roof) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(px - s * .3, py + s * .05, s * .9, s * .2); ctx.fillStyle = wall; ctx.fillRect(px - s * .45, py - s * .45, s * .9, s * .55); ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(px - s * .55, py - s * .42); ctx.lineTo(px, py - s * .85); ctx.lineTo(px + s * .55, py - s * .42); ctx.fill(); }

  function tower(px, py, w, hh, col) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(px - w / 2 + 2, py - 1, w + hh * .25, 3); ctx.fillStyle = col; ctx.fillRect(px - w / 2, py - hh, w, hh); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(px + w * .15, py - hh, w * .35, hh); ctx.fillStyle = 'rgba(255,236,170,.85)'; for (var yy = py - hh + 3; yy < py - 3; yy += 4) for (var xx = px - w / 2 + 2; xx < px + w / 2 - 2; xx += 3) if (((xx * 7 + yy * 3) | 0) % 5) ctx.fillRect(xx, yy, 1.2, 1.6); }
  /* a town on its real position: towers for cities, houses for towns and villages */
  function townAt(x, y, s, pop, dense, h) { var lg = Math.log10(Math.max(1, pop));
      if (pop > 150000 || dense > 2500) { var nB = Math.min(9, 3 + Math.round(lg - 4) * 2); for (var b = 0; b < nB; b++) { var a = b * 2.39 + h * 6, rr2 = s * (.08 + .045 * b), bx = x + Math.cos(a) * rr2, by = y + s * .2 + Math.sin(a) * rr2 * .55; tower(bx, by, s * .11, s * (.22 + ((b * 5 + Math.round(h * 9)) % 4) * .09), b % 3 ? '#d8d3c8' : '#b9c3cc'); } }
      else if (pop > 8000) { for (var b2 = 0; b2 < 4; b2++) house(x + (b2 % 2 ? .18 : -.2) * s + (b2 > 1 ? .06 : 0) * s, y + (b2 > 1 ? .24 : 0) * s, s * .3, '#efe6d3', b2 % 2 ? '#b4573e' : '#9c4a35'); }
      else if (pop > 800) { house(x - s * .12, y + s * .05, s * .3, '#efe6d3', '#b4573e'); house(x + s * .18, y + s * .18, s * .26, '#e8dcc4', '#8f4534'); }
      else house(x, y + s * .08, s * .26, '#efe6d3', '#a8523b');
      }
  function glyph(i, x, y, r) {
    var p = PL[CPI[i]], t = p[2], kg = p[6], h = hsh(i), h2 = (h * 7.31) % 1, h3 = (h * 13.7) % 1, alt = p[3] || 0;
    ctx.save(); ctx.lineCap = 'round';
    function shadow(px, py, w) { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(px + w * .25, py + w * .1, w * .55, w * .2, 0, 0, 7); ctx.fill(); }
    function conifer(px, py, s, col) { shadow(px, py + s * .45, s); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * .5, py); ctx.lineTo(px + s * .3, py); ctx.lineTo(px + s * .6, py + s * .45); ctx.lineTo(px - s * .6, py + s * .45); ctx.lineTo(px - s * .3, py); ctx.lineTo(px - s * .5, py); ctx.fill(); }
    function broad(px, py, s, col) { shadow(px, py + s * .5, s); ctx.fillStyle = '#6b4f32'; ctx.fillRect(px - s * .07, py, s * .14, s * .5); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py - s * .15, s * .45, 0, 7); ctx.arc(px - s * .28, py + s * .05, s * .32, 0, 7); ctx.arc(px + s * .28, py + s * .05, s * .32, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(px - s * .12, py - s * .3, s * .18, 0, 7); ctx.fill(); }
    function palm(px, py, s) { ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = Math.max(1, s * .1); ctx.beginPath(); ctx.moveTo(px, py + s * .5); ctx.quadraticCurveTo(px + s * .15, py, px + s * .05, py - s * .45); ctx.stroke(); ctx.strokeStyle = '#2f8a46'; ctx.lineWidth = Math.max(1, s * .12); for (var k = 0; k < 5; k++) { var a = -Math.PI / 2 + (k - 2) * 0.7; ctx.beginPath(); ctx.moveTo(px + s * .05, py - s * .45); ctx.quadraticCurveTo(px + s * .05 + Math.cos(a) * s * .35, py - s * .7, px + s * .05 + Math.cos(a) * s * .6, py - s * .45 + Math.abs(Math.sin(a)) * s * .1 + s * .15); ctx.stroke(); } }
    function peak(px, py, s, col, snow) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px - s, py + s * .6); ctx.lineTo(px - s * .1, py - s); ctx.lineTo(px + s, py + s * .6); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.moveTo(px - s * .1, py - s); ctx.lineTo(px + s, py + s * .6); ctx.lineTo(px + s * .1, py + s * .6); ctx.fill(); if (snow) { ctx.fillStyle = '#fbfdff'; ctx.beginPath(); ctx.moveTo(px - s * .1, py - s); ctx.lineTo(px - s * .42, py - s * .42); ctx.lineTo(px - s * .2, py - s * .5); ctx.lineTo(px, py - s * .38); ctx.lineTo(px + s * .28, py - s * .5); ctx.fill(); } }
    var dense = p[4] || 0, cold = kg === 'D' || kg === 'E' || alt > 900, hot = kg === 'A';
    var dx = (h - .5) * r * .35, dy = (h2 - .5) * r * .3, s = r;
    if (t === 4 || t === 5) { peak(x - s * .18 + dx * .3, y + s * .08, s * (.4 + h3 * .1), t === 5 ? '#a8b2bb' : '#7b766e', t === 5 || alt > 1800); if (h > .35) peak(x + s * .28, y + s * .2, s * .3, t === 5 ? '#c0c9d0' : '#8f897f', t === 5); }
    else if (t === 3) { ctx.fillStyle = h > .5 ? '#93965c' : '#8a8f55'; [[-.26, .18, .3], [.2, .1, .34], [.0, .34, .22]].slice(0, 2 + (h3 > .5)).forEach(function (q) { ctx.beginPath(); ctx.ellipse(x + q[0] * s + dx * .3, y + q[1] * s, q[2] * s, q[2] * s * .62, 0, Math.PI, 0); ctx.fill(); }); if (h2 > .6) broad(x + s * .28, y - s * .2, s * .2, '#4f7f45'); }
    else if (t === 8 || t === 9) { var nT = s > 18 ? 5 : 3, spots = [[-.32, .16], [.02, -.18], [.3, .12], [-.06, .34], [.26, -.34]]; for (var k = 0; k < nT; k++) { var px = x + spots[(k + Math.floor(h * 5)) % 5][0] * s, py = y + spots[(k + Math.floor(h * 5)) % 5][1] * s, sz = s * (.2 + ((h * (k + 3)) % 1) * .08); if (hot || t === 8) palm(px, py, sz * 1.1); else if (cold || t === 9) conifer(px, py, sz, k % 2 ? '#2c5a42' : '#356a49'); else broad(px, py, sz, k % 2 ? '#3f7a3f' : '#4d8a43'); } }
    else if (t === 1) {
      if (dense > 60 && h > .25) { ctx.save(); ctx.translate(x + dx * .4, y + dy * .4); ctx.rotate((h3 - .5) * 1.2); var cols = ['#d9c77a', '#a9c66a', '#c9b05e', '#8fbf5a']; for (var f2 = 0; f2 < 2; f2++) { ctx.fillStyle = cols[(f2 + Math.floor(h * 4)) % 4]; ctx.fillRect(-s * .42 + f2 * s * .44, -s * .2, s * .4, s * .34); ctx.strokeStyle = 'rgba(90,110,50,.35)'; ctx.lineWidth = 0.8; for (var ln = 1; ln < 4; ln++) { ctx.beginPath(); ctx.moveTo(-s * .42 + f2 * s * .44, -s * .2 + ln * s * .085); ctx.lineTo(-s * .02 + f2 * s * .44, -s * .2 + ln * s * .085); ctx.stroke(); } } ctx.restore(); }
      else { ctx.strokeStyle = 'rgba(52,100,40,.5)'; ctx.lineWidth = Math.max(1, s * .05); [[-.25, .1], [.15, -.12], [.22, .26]].forEach(function (q) { var px = x + q[0] * s + dx * .3, py = y + q[1] * s; ctx.beginPath(); ctx.moveTo(px - s * .06, py); ctx.lineTo(px - s * .1, py - s * .13); ctx.moveTo(px, py); ctx.lineTo(px, py - s * .16); ctx.moveTo(px + s * .06, py); ctx.lineTo(px + s * .1, py - s * .13); ctx.stroke(); }); if (h2 > .55) (cold ? conifer : broad)(x + s * .3, y - s * .25, s * .2, '#477f42'); }
    }
    else if (t === 0) { ctx.strokeStyle = 'rgba(60,120,160,.55)'; ctx.lineWidth = Math.max(1, s * .06); for (var w2 = 0; w2 < 2; w2++) { var yy = y + (w2 ? s * .25 : -s * .05) + dy * .2; ctx.beginPath(); ctx.moveTo(x - s * .4, yy); ctx.quadraticCurveTo(x - s * .2, yy - s * .12, x, yy); ctx.quadraticCurveTo(x + s * .2, yy + s * .12, x + s * .4, yy); ctx.stroke(); } }
    else if (t === 6 || t === 7) { ctx.strokeStyle = t === 6 ? 'rgba(160,112,48,.6)' : 'rgba(128,120,60,.5)'; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x - s * .1 + dx * .3, y + s * .35, s * .35, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.beginPath(); ctx.arc(x + s * .25, y + s * .05, s * .25, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    else if (t === 10) { ctx.fillStyle = 'rgba(255,255,255,.6)'; [[-.2, .1], [.2, -.1], [.05, .25]].forEach(function (q) { ctx.beginPath(); ctx.arc(x + q[0] * s, y + q[1] * s, s * .06, 0, 7); ctx.fill(); }); }
    else if (t === 14 || t === 2) { if (h < 0.58) { ctx.save(); ctx.translate(x + dx * .4, y + dy * .4); ctx.rotate((h3 - .5) * 1.2); var c14 = ['#d9c77a', '#a9c66a', '#c9b05e', '#8fbf5a']; for (var f4 = 0; f4 < 2; f4++) { ctx.fillStyle = c14[(f4 + Math.floor(h * 4)) % 4]; ctx.fillRect(-s * .42 + f4 * s * .44, -s * .2, s * .4, s * .34); } ctx.restore(); } else { broad(x - s * .22, y + s * .05, s * .22, '#4d8a43'); broad(x + s * .2, y - s * .12, s * .2, '#3f7a3f'); if (h3 > .5) broad(x + s * .05, y + s * .28, s * .18, '#5a9450'); } }
    else if (t === 13) { ctx.strokeStyle = 'rgba(140,170,195,.55)'; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(x - s * .35, y - s * .05 + dy * .2); ctx.lineTo(x - s * .05, y + s * .1); ctx.lineTo(x + s * .3, y - s * .12); ctx.moveTo(x - s * .05, y + s * .1); ctx.lineTo(x + s * .02, y + s * .32); ctx.stroke(); }
    else if (t === 11) { ctx.fillStyle = '#5a9cc4'; ctx.beginPath(); ctx.ellipse(x + dx * .3, y + s * .05, s * .34, s * .19, (h - .5) * .6, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.stroke(); }
    if (ISC[i]) townAt(x, y, s, p[1] || 0, dense, h);
    ctx.restore();
  }
  var MINI = null;
  function drawMini() {
    if (!mctx || !mini.offsetParent) return; var w = 170, h = 110, o = groups[0], k = Math.min(w / (o.x1 - o.x0), h / (o.y1 - o.y0)), ox = (w - (o.x1 - o.x0) * k) / 2, oy = (h - (o.y1 - o.y0) * k) / 2;
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0); mctx.clearRect(0, 0, w, h);
    if (!MINI || MINI.width !== Math.round(w * dpr)) {   // the overview is painted once and reused
      MINI = document.createElement('canvas'); MINI.width = Math.round(w * dpr); MINI.height = Math.round(h * dpr); var mc = MINI.getContext('2d'); mc.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (FINE) { var kk = k * F * 1.9 + .4; for (var j = 0; j < M; j++) { if (CG[j]) continue; mc.fillStyle = TCOL[PL[CPI[j]][2]] || '#999'; mc.fillRect(ox + (CX[j] - o.x0) * k - kk / 2, oy + (o.y1 - CY[j]) * k - kk / 2, kk, kk); } }
      else for (var i = 0; i < N; i++) { if (G[i]) continue; mc.fillStyle = TCOL[T[i][4]]; mc.fillRect(ox + (X[i] - o.x0) * k - k * .9, oy + (o.y1 - Y[i]) * k - k * .9, k * 1.8 + .5, k * 1.8 + .5); }
    }
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.drawImage(MINI, 0, 0); mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var a = unproject(0, 0), b = unproject(W, MAIN[3]); mctx.strokeStyle = '#E8B53A'; mctx.lineWidth = 1.5; mctx.strokeRect(ox + (a[0] - o.x0) * k, oy + (o.y1 - a[1]) * k, (b[0] - a[0]) * k, (a[1] - b[1]) * k);
    mini._map = function (mx, my) { return [(mx - ox) / k + o.x0, o.y1 - (my - oy) / k]; };
  }
  /* r25 (connection): your own Nestlyzer ranking on the map. Nestlyzer stores the result of your last ranking of a country on
     this device (same engine, profile, filters and model); the atlas only paints that result and never scores on its own, so
     map style, zoom or this page can never change which places rank, their scores or their eligibility. */
  var MYRUN = null, MYS = null, EVI = 13 + D.cats.length, LATI = 14 + D.cats.length, LONI = 15 + D.cats.length, EVON = false;
  if (!WORLD && !EMBED) { try { var mr = JSON.parse(localStorage.getItem('nz:atlasrun:' + D.cc)); if (mr && mr.v === 1 && mr.cc === D.cc && typeof mr.o === 'string' && Array.isArray(mr.s)) MYRUN = mr; } catch (e) {}
    if (MYRUN) { MYS = {}; var mo = MYRUN.o ? MYRUN.o.split(',') : []; for (var mi = 0; mi < mo.length; mi++) MYS[mo[mi]] = [MYRUN.s[mi], mi + 1]; MYRUN.n = mo.length; D.layers.unshift(['mine', 'Your profile', 'Your last Nestlyzer ranking of ' + D.name + ': ' + MYRUN.name]); }
    var lay0 = document.querySelector('.at-bar .at-layers');
    if (lay0) { var mb = document.createElement(MYRUN ? 'button' : 'a'); mb.className = 'at-l at-mine';
      if (MYRUN) { mb.type = 'button'; mb.dataset.layer = 'mine'; mb.setAttribute('aria-pressed', 'false'); mb.title = 'Your last ranking in Nestlyzer (' + MYRUN.name + '), painted on the map'; mb.textContent = 'Your profile'; }
      else { mb.href = '/#/explore?' + new URLSearchParams({ cc: D.cc }).toString(); mb.textContent = 'Use my Nestlyzer profile'; mb.title = 'Rank ' + D.name + ' with your profile in Nestlyzer; coming back, the atlas paints that ranking'; }
      lay0.insertBefore(mb, lay0.firstChild); }
    window.addEventListener('pageshow', function (e) { if (!e.persisted) return; try { var n = localStorage.getItem('nz:atlasrun:' + D.cc); if (n && (!MYRUN || JSON.parse(n).t !== MYRUN.t)) location.reload(); } catch (x) {} }); }
  /* r25: switch to another country's atlas from the map itself */
  if (!WORLD && !EMBED && Array.isArray(D.atl) && D.atl.length > 1) { var top0 = document.querySelector('.at-top'); if (top0) { var cl = document.createElement('label'); cl.className = 'at-cty'; cl.innerHTML = '<span class="at-ctyl">Atlas of</span><select aria-label="Open the atlas of another country">' + D.atl.map(function (x) { return '<option value="' + esc(x[2]) + '"' + (x[0] === D.cc ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '<option value="/atlas/">The world</option></select>'; top0.insertBefore(cl, top0.firstChild); cl.querySelector('select').addEventListener('change', function (e) { if (e.target.value) location.href = e.target.value; }); } }
  function myOfRow(r) { var o = r && r[12 + D.cats.length]; return MYS && o != null ? MYS[String(o)] || null : null; }
  function myOf(p) { return myOfRow(PL[p]); }
  /* r25 (evidence view): one letter per measure and place, from the engine's provenance of that measure */
  var EVK = ['L', 'U', 'P', 'B', 'E', 'M', '-'], EVCOL = { L: '#0b2e5c', U: '#cdd8e3', P: '#4fb3a3', B: '#5b7fb5', E: '#e0a43a', M: '#9b7fc4', '-': '#78848f' };
  var EVN = { L: 'Municipal: every input recorded for the place itself', U: 'Support not recorded (never shown as municipal)', P: 'Partly regional or national: some inputs cover a wider area', B: 'Regional or national: every input covers a wider area', E: 'Contains an estimate or proxy', M: 'Model or derived score, no direct input', '-': 'No figure' };
  function evOf(row, c) { var e = row && row[EVI], j = D.cats.indexOf(c); return typeof e === 'string' && j >= 0 ? e.charAt(j) || '-' : null; }
  function lname(k) { var L = D.layers.filter(function (l) { return l[0] === k; })[0]; return L ? L[1] : (CAT[k] || k); }
  function legend() {
    var L = D.layers.filter(function (l) { return l[0] === layer; })[0] || [layer, lname(layer), ''];
    if (layer === 'terrain') { var cnt = {}; for (var i = 0; i < M; i++) { var t = PL[CPI[i]][2]; cnt[t] = (cnt[t] || 0) + 1; } leg.innerHTML = '<b>Map style</b><span>drawn from climate, altitude, coast and density; not measured land cover</span>' + Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (c) { return '<span class="sw"><i style="background:' + TCOL[c] + ';box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)"></i>' + TNAME[c] + '</span>'; }).join(''); return; }
    if (cross && D.cats.indexOf(layer) >= 0) { leg.innerHTML = '<span class="biv" role="img" aria-label="Cross lens: ' + esc(lname(layer)) + ' across, ' + esc(lname(cross)) + ' up">' + [2, 1, 0].map(function (rw) { return [0, 1, 2].map(function (cl) { return '<i style="background:' + BIV[rw * 3 + cl] + '"></i>'; }).join(''); }).join('') + '</span><span><b>' + esc(lname(layer)) + '</b> grows to the right, <b>' + esc(lname(cross)) + '</b> grows upwards; dark = strong in both</span>'; return; }
    if (layer === 'mine' && MYRUN) { var dt = new Date(MYRUN.t), ds = isNaN(dt) ? '' : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      leg.innerHTML = '<b>Your profile: ' + esc(MYRUN.name) + '</b><span>Your last ranking in Nestlyzer' + (ds ? ', ' + ds : '') + ': ' + fmtN(MYRUN.n) + ' places scored 0 to 100 within ' + esc(D.name) + (MYRUN.f ? ', with your filters' : '') + '; the map shows that result unchanged</span><span>0, weakest fit</span><span class="ramp">' + RAMP.map(function (x) { return '<i style="background:' + x + '"></i>'; }).join('') + '</span><span>100, best fit</span><span class="sw"><i style="background:#78848f"></i>not in your ranking: filtered out, not eligible or too little data</span><a class="at-legl" href="/#/explore?' + new URLSearchParams({ cc: D.cc }).toString() + '">Change your profile in Nestlyzer</a>'; return; }
    if (EVON && D.cats.indexOf(layer) >= 0) { var ep = (D.evp || {})[layer] || { n: {} }, nn = ep.n || {};
      leg.innerHTML = '<b>' + esc(lname(layer)) + ': what stands behind it</b><span>' + (ep.y ? 'Inputs dated ' + esc(ep.y) : 'No input dates recorded') + (ep.src && ep.src.length ? '; sources: ' + esc(ep.src.join('; ')) : '') + '</span>' + EVK.filter(function (k) { return nn[k]; }).map(function (k) { return '<span class="sw"><i style="background:' + EVCOL[k] + '"></i>' + esc(EVN[k]) + ' <small>' + fmtN(nn[k]) + '</small></span>'; }).join('') + '<button type="button" class="at-evb" aria-pressed="true">Show the scores again</button>'; return; }
    var c = layer === 'growth' ? DIV : RAMP, lo, hi;
    if (layer === 'people') { lo = Math.round(Math.pow(10, dLo)) + ' per km²'; hi = Math.round(Math.pow(10, dHi)).toLocaleString('en-GB') + ' per km²'; }
    else if (layer === 'growth') { lo = '−10% or less'; hi = '+10% or more'; }
    else if (NAT[layer]) { var o = NAT[layer]; lo = (o.rev ? o.hi : o.lo).toLocaleString('en-GB', { maximumFractionDigits: 1 }); hi = (o.rev ? o.lo : o.hi).toLocaleString('en-GB', { maximumFractionDigits: 1 }); }
    else { lo = '0, weakest'; hi = '100, strongest'; }
    var scope = layer === 'people' ? (WORLD ? 'Residents per km² of Nestlyzer places in each map tile; grey where Nestlyzer has no places' : 'Residents per km² of each place, ' + esc(D.name)) : layer === 'growth' ? 'Population change over five years, each place, ' + esc(D.name) : NAT[layer] ? 'One figure per country, latest year published' : 'Score 0 to 100, compared within ' + esc(D.name) + ' only (not across countries)';
    leg.innerHTML = '<b>' + L[1] + '</b><span>' + L[2] + '</span><span>' + scope + '</span><span>' + lo + '</span><span class="ramp">' + c.map(function (x) { return '<i style="background:' + x + '"></i>'; }).join('') + '</span><span>' + hi + '</span><span class="sw"><i style="background:#78848f"></i>no figure</span>' + (!WORLD && D.evp && D.cats.indexOf(layer) >= 0 ? '<button type="button" class="at-evb" aria-pressed="false">Show what stands behind it</button>' : '');
  }
  function at(px, py) {
    for (var j = FR.length - 1; j >= 0; j--) { var b = FR[j]; if (px >= b[0] && px <= b[0] + b[2] && py >= b[1] && py <= b[1] + b[3]) { var best = -1, bd = Infinity; for (var i = 0; i < M; i++) { if (CG[i] !== insets[j]) continue; var d = Math.hypot(SXC[i] - px, SYC[i] - py); if (d < bd) { bd = d; best = i; } } return best >= 0 && bd <= SRC[best] * 1.1 ? best : -1; } }
    if (py > MAIN[3]) return -1; var u = unproject(px, py), x = u[0] / F, y = u[1] / F, q = (S3 / 3 * x - y / 3), r = 2 / 3 * y, cx = q, cz = r, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz), dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry; var k = KEYC[rx + ',' + rz]; return k == null || CG[k] ? -1 : k;
  }
  function fmtN(v, d) { return v.toLocaleString('en-GB', { maximumFractionDigits: d || 0 }); }
  function showTip(lines, px, py) { tip.textContent = ''; lines.forEach(function (t, k) { if (k) tip.appendChild(document.createElement('br')); if (!k) { var b = document.createElement('b'); b.textContent = t; tip.appendChild(b); } else tip.appendChild(document.createTextNode(t)); });
    tip.hidden = false; var x2 = px + 14; if (x2 + 260 > W) x2 = px - 270; tip.style.left = Math.max(4, x2) + 'px'; tip.style.top = Math.min(py + 14, H - 90) + 'px'; }
  function worldTip(i, px, py) {
    var r = PL[CPI[i]], cn = D.fine.ctry[r[12]], cov = r[9] >= 0, t = CT[i] >= 0 ? T[CT[i]] : null, L = [cn, 'Map style: ' + TNAME[r[2]]];
    if (layer === 'people') L.push(t && t[6] > 0 ? fmtN(t[6]) + ' residents per km² around ' + t[NI] : cov ? 'no Nestlyzer place in this area' : 'not yet covered by Nestlyzer');
    else if (NAT[layer]) { var inf = cov && D.info[r[9]], x = inf && inf.v[layer]; L.push(lname(layer) + ': ' + (x == null ? (cov ? 'no figure' : 'not yet covered by Nestlyzer') : fmtN(x, 1))); }
    else if (t) L.push('Nearby: ' + t[NI] + (t[3] > 1 ? ' and ' + (t[3] - 1) + ' more places' : ''));
    else if (!cov) L.push('Not yet covered by Nestlyzer');
    showTip(L, px, py);
  }
  function tipFor(i, px, py) {
    if (i < 0) { tip.hidden = true; return; }
    if (WORLD && FINE) return worldTip(i, px, py);
    var p = CPI[i], r = PL[p], v;
    if (layer === 'terrain') v = 'Map style: ' + TNAME[r[2]] + (r[3] ? ', about ' + fmtN(r[3]) + ' m' : '');
    else if (layer === 'people') v = r[4] > 0 ? fmtN(r[4]) + ' residents per km²' : 'no area figure';
    else if (layer === 'growth') v = r[5] == null ? 'no figure' : (r[5] > 0 ? '+' : '') + r[5] + '% in about five years';
    else if (NAT[layer]) { var inf = D.info[r[9]], x = inf && inf.v[layer]; v = lname(layer) + ': ' + (x == null ? 'no figure' : fmtN(x, 1)); }
    else { var a = pcat(p, layer); v = lname(layer) + ': ' + (a >= 0 ? a + ' of 100' : 'no figure'); if (cross) { var b = pcat(p, cross); v += ' · ' + lname(cross) + ': ' + (b >= 0 ? b : 'no figure'); } }
    tip.textContent = ''; var b0 = document.createElement('b'); b0.textContent = r[0] + (!FINE && T[p] && T[p][3] > 1 ? ' and ' + (T[p][3] - 1) + ' more' : ''); tip.appendChild(b0);
    var rn = REG[r[9]]; tip.appendChild(document.createTextNode(FINE ? (rn ? rn.name + ' · ' : '') + fmtN(r[1]) + ' residents' : 'This tile: ' + fmtN(r[1]) + ' residents' + (rn ? ' · mostly ' + rn.name : ''))); tip.appendChild(document.createElement('br')); tip.appendChild(document.createTextNode(v));
    if (nLim && !PASS[p]) { tip.appendChild(document.createElement('br')); tip.appendChild(document.createTextNode('Outside your filter')); }
    tip.hidden = false; var x2 = px + 14; if (x2 + 260 > W) x2 = px - 270; tip.style.left = Math.max(4, x2) + 'px'; tip.style.top = Math.min(py + 14, H - 90) + 'px';
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* tool kit: tabs in the side panel (Overview, Place, Filter, Compare), place search, cross lens */
  var TABS = FINE && !WORLD ? [['home', 'Overview'], ['region', 'Place'], ['filter', 'Filter'], ['cmp', 'Compare']] : [['home', 'Overview'], ['region', 'Country']];
  var tabBar = document.createElement('div'); tabBar.className = 'at-tabs'; tabBar.setAttribute('role', 'tablist'); tabBar.setAttribute('aria-label', 'Tools');
  TABS.forEach(function (t, k) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = t[0]; b.textContent = t[1]; b.setAttribute('aria-selected', String(!k)); tabBar.appendChild(b); });
  if (asideEl) { asideEl.insertBefore(tabBar, home); ['filter', 'cmp'].forEach(function (k) { if (!FINE || WORLD) return; var d = document.createElement('div'); d.id = 'at-' + k; d.hidden = true; asideEl.appendChild(d); }); }
  function showTab(k) { CURTAB = k; if (MOB && k !== 'home') setMT('d'); TABS.forEach(function (t) { var n = document.getElementById('at-' + t[0]); if (n) n.hidden = t[0] !== k; }); tabBar.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === k)); }); if (k === 'filter') filterUI(); if (k === 'cmp') cmpUI(); if (k === 'region' && panel && !panel.innerHTML) panel.innerHTML = regionList(); }
  /* NZ12-09: every region (or country) can be opened without a pointer: a list of buttons, Enter on the map opens the cell in the middle */
  function regionList() { var ix = REG.map(function (R, i) { return i; }).filter(function (i) { return REG[i].n > 0; }).sort(function (a, b) { return REG[a].name.localeCompare(REG[b].name); });
    return '<p class="at-pk">' + (WORLD ? 'Countries' : 'Regions') + '</p><h2 tabindex="-1">Open ' + (WORLD ? 'a country' : 'a region') + '</h2><p class="small">Tap the map' + (FINE && !WORLD ? ' or search for a place' : '') + ', or choose from the list.</p><ul class="at-rl at-reglist">' + ix.map(function (i) { return '<li><button type="button" class="at-go3" data-reg="' + i + '">' + esc(REG[i].name) + '</button><small>' + fmtPop(REG[i].pop) + '</small></li>'; }).join('') + '</ul>'; }
  function focusHead() { var h = panel && panel.querySelector('h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: false }); } }
  tabBar.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  /* r24: the map layers, grouped, each with its own map symbol and how many it holds on this map */
  (function () {
    var ui = document.getElementById('at-ui'); if (!ui) return;
    var cnt = {}; (PD.whs || []).forEach(function (w) { var k = (WHC[w[2]] || WHC.c)[0]; cnt[k] = (cnt[k] || 0) + 1; }); (PD.poi || []).forEach(function (f) { var K = POIK[f[0]]; if (K) cnt[K[2]] = (cnt[K[2]] || 0) + 1; });
    if (RAIL.length) cnt.rail = RAIL.length; if (ROADS.length) cnt.roads = ROADS.length;
    var GR = [['UNESCO World Heritage', [['wc', 'Cultural heritage', 'cultural', '#b8862a'], ['wn', 'Natural heritage', 'natural', '#2f8a4e'], ['wm', 'Cultural and natural', 'mixed', '#2b7f8f']]],
      ['Energy and industry', [['nuclear', 'Nuclear power', 'nuclear'], ['coal', 'Coal power', 'coal'], ['chemical', 'Chemical parks and refineries', 'chemical']]],
      ['Transport and trade', [['airport', WORLD ? 'Large airports' : 'Airports', 'airport'], ['rail', 'Railways', 'rail', '#2a3442'], ['roads', 'Roads', 'roads', '#8a6a2a'], ['seaport', 'Seaports', 'seaport'], ['terminal', 'Inland terminals', 'terminal'], ['zone', 'Free and special zones', 'zone']]],
      ['Nature', [['biosphere', 'Biosphere reserves', 'biosphere'], ['geopark', 'Global Geoparks', 'geopark']]], ['Knowledge', [['university', 'Research universities', 'university'], ['learning', 'UNESCO Learning Cities', 'learning']]], ['Digital infrastructure', [['ixp', 'Internet exchanges', 'ixp'], ['datacentre', 'Data centres', 'datacentre']]]];
    function icon(key, fill, ring) { var c = document.createElement('canvas'), r = 13, d = 2; c.width = c.height = 30 * d; var keep = ctx; ctx = c.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); badge(15, 14, r, fill, ring, ICON[key] || ICON.zone); ctx = keep; return c.toDataURL(); }
    var box = document.createElement('div'); box.className = 'at-lp'; box.innerHTML = '<p class="at-lph">Map layers</p>';
    var poiRow = document.createElement('div'); poiRow.className = 'at-layers at-poi'; poiRow.setAttribute('role', 'group'); poiRow.setAttribute('aria-label', 'Map layers');
    GR.forEach(function (g) { var items = g[1].filter(function (it) { return cnt[it[0]] > 0; }); if (!items.length) return; var gd = document.createElement('div'); gd.className = 'at-lg'; gd.innerHTML = '<span class="at-lgh">' + esc(g[0]) + '</span>';
      items.forEach(function (it) { var K = POIK.filter(function (k) { return k[2] === it[0]; })[0], fill = it[3] || '#13283c', ring = it[3] ? '#f3d98a' : (K ? K[1] : '#f3d98a'); var b = document.createElement('button'); b.type = 'button'; b.className = 'at-lc'; b.dataset.poi = it[0];
        var on = it[0] === 'roads' ? SHOWR : !!SHOWP[it[0]]; b.setAttribute('aria-pressed', String(on)); b.innerHTML = '<img alt="" width="26" height="26" src="' + icon(it[2], fill, ring) + '"><span>' + esc(it[1]) + '</span><small>' + (it[0] === 'rail' || it[0] === 'roads' ? 'lines' : cnt[it[0]].toLocaleString('en')) + '</small>';
        b.addEventListener('click', function () { var k = b.dataset.poi; if (k === 'roads') SHOWR = !SHOWR; else SHOWP[k] = !SHOWP[k]; b.setAttribute('aria-pressed', String(k === 'roads' ? SHOWR : SHOWP[k])); VER++; redraw(); }); gd.appendChild(b); });
      poiRow.appendChild(gd); });
    box.appendChild(poiRow); var bar = ui.querySelector('.at-bar'); if (bar && bar.nextSibling) ui.insertBefore(box, bar.nextSibling); else ui.appendChild(box);
  })();
  // place search
  /* NZ15-05: heritage sites and facilities are found by name too, so a keyboard opens the same card as a tap; Escape in the card
     returns to the search that opened it */
  var POINAMES = null, RETF = null;
  function poiHits(q, n) { if (!POINAMES) { POINAMES = []; (PD.whs || []).forEach(function (o, i) { POINAMES.push([String(o[1]).toLowerCase(), 'w', i]); }); (PD.poi || []).forEach(function (o, i) { POINAMES.push([String(o[1]).toLowerCase(), 'f', i]); }); }
    return POINAMES.filter(function (x) { return x[0] === q; }).concat(POINAMES.filter(function (x) { return x[0] !== q && x[0].indexOf(q) === 0; }), POINAMES.filter(function (x) { return x[0].indexOf(q) > 0; })).slice(0, n); }
  function poiHitHTML(x) { var o = x[1] === 'w' ? PD.whs[x[2]] : PD.poi[x[2]], lab = x[1] === 'w' ? 'World Heritage · ' + (o[2] === 'n' ? 'natural' : o[2] === 'm' ? 'cultural and natural' : 'cultural') : (POIK[o[0]] ? POIK[o[0]][0] : 'Point'); return '<li role="option"><button type="button" data-poi="' + x[1] + ':' + x[2] + '">' + esc(o[1]) + '<small>' + esc(lab) + '</small></button></li>'; }
  function poiXY(h) { var o = h[4]; return h[3] === 'w' ? [o[3] / PK, o[4] / PK] : [o[2] / PK, o[3] / PK]; }
  function flyXY(x, y) { var o = groups[0], bx = o.ox + (x - o.x0) * o.k, by = o.oy + (o.y1 - y) * o.k; cam.z = Math.min(ZMAX, Math.max(cam.z, WORLD ? 8 : 4, 9 / (o.k * F))); cam.x = -(bx - W / 2) * cam.z; cam.y = -(by - MAIN[3] / 2) * cam.z; clamp(); redraw(); }
  function openPoiRef(ref, from) { var a = String(ref).split(':'), o = a[0] === 'w' ? (PD.whs || [])[+a[1]] : (PD.poi || [])[+a[1]]; if (!o) return; var h = [0, 0, 0, a[0] === 'w' ? 'w' : 'f', o], xy = poiXY(h); flyXY(xy[0], xy[1]); RETF = from || null; poiPanel(h); }
  if (panel) panel.addEventListener('keydown', function (e) { if (e.key === 'Escape' && RETF && document.contains(RETF)) { var f = RETF; RETF = null; f.focus(); } });
  if (WORLD && !EMBED) { var topW = document.querySelector('.at-top'), swW = document.createElement('div'); swW.className = 'at-search'; swW.innerHTML = '<input type="search" id="at-q" placeholder="Find a heritage site, port, plant or airport" aria-label="Find a heritage site, port, power plant or airport on the map" autocomplete="off"><ul id="at-sug" role="listbox" hidden></ul>'; if (topW) topW.appendChild(swW);
    var qw = document.getElementById('at-q'), sgw = document.getElementById('at-sug');
    qw.addEventListener('input', function () { var q = qw.value.trim().toLowerCase(); if (q.length < 2) { sgw.hidden = true; return; } sgw.innerHTML = poiHits(q, 8).map(poiHitHTML).join('') || '<li class="none">Nothing of that name on the map</li>'; sgw.hidden = false; });
    sgw.addEventListener('click', function (e) { var b = e.target.closest('[data-poi]'); if (!b) return; sgw.hidden = true; qw.value = b.firstChild.textContent; openPoiRef(b.dataset.poi, qw); });
    qw.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = sgw.querySelector('[data-poi]'); if (b) b.click(); } if (e.key === 'Escape') sgw.hidden = true; });
    document.addEventListener('click', function (e) { if (!swW.contains(e.target)) sgw.hidden = true; }); }
  if (FINE && !WORLD) { var top = document.querySelector('.at-top'), sw = document.createElement('div'); sw.className = 'at-search'; sw.innerHTML = '<input type="search" id="at-q" placeholder="Find a place or site" aria-label="Find a place, heritage site or facility on the map" autocomplete="off"><ul id="at-sug" role="listbox" hidden></ul>'; if (top) top.appendChild(sw);
    var qi = document.getElementById('at-q'), sug = document.getElementById('at-sug'), NAMES = null;
    qi.addEventListener('input', function () { var q = qi.value.trim().toLowerCase(); if (q.length < 2) { sug.hidden = true; return; } if (!AP) { sug.innerHTML = '<li class="none">Loading every place…</li>'; sug.hidden = false; return; } if (!NAMES) NAMES = AP.map(function (r, p) { return [r[0].toLowerCase(), p]; }); var byPop = function (a, b) { return AP[b[1]][1] - AP[a[1]][1]; }, hits = NAMES.filter(function (n) { return n[0] === q; }).sort(byPop).concat(NAMES.filter(function (n) { return n[0] !== q && n[0].indexOf(q) === 0; }).sort(byPop), NAMES.filter(function (n) { return n[0].indexOf(q) > 0; }).sort(byPop)).slice(0, 8);   /* exact name first, then by residents */
      sug.innerHTML = hits.map(function (n) { var r = AP[n[1]], R = REG[r[9]]; return '<li role="option"><button type="button" data-p="' + n[1] + '">' + esc(r[0]) + '<small>' + esc(R ? R.name : '') + ' · ' + fmtPop(r[1]) + '</small></button></li>'; }).join('') + poiHits(q, hits.length >= 6 ? 2 : 4).map(poiHitHTML).join('') || '<li class="none">Nothing of that name here</li>'; sug.hidden = false; });
    sug.addEventListener('click', function (e) { var bp = e.target.closest('[data-poi]'); if (bp) { sug.hidden = true; qi.value = bp.firstChild.textContent; openPoiRef(bp.dataset.poi, qi); return; } var b = e.target.closest('[data-p]'); if (!b) return; sug.hidden = true; qi.value = AP[+b.dataset.p][0]; flyTo(+b.dataset.p); RETF = qi; openPlace(+b.dataset.p); });
    qi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = sug.querySelector('[data-p],[data-poi]'); if (b) b.click(); } if (e.key === 'Escape') sug.hidden = true; });
    document.addEventListener('click', function (e) { if (!sw.contains(e.target)) sug.hidden = true; });
    // cross lens
    var bar = document.querySelector('.at-bar'), xs2 = document.createElement('label'); xs2.className = 'at-x'; xs2.innerHTML = 'Cross with <select id="at-xs"><option value="">no second measure</option>' + D.cats.filter(function (c) { return D.layers.some(function (l) { return l[0] === c; }); }).map(function (c) { return '<option value="' + c + '">' + esc(lname(c)) + '</option>'; }).join('') + '</select>'; if (bar) bar.insertBefore(xs2, leg);
    document.getElementById('at-xs').addEventListener('change', function (e) { cross = e.target.value; if (cross && D.cats.indexOf(layer) < 0) { var f = D.layers.filter(function (l) { return D.cats.indexOf(l[0]) >= 0 && l[0] !== cross; })[0]; if (f) setLayer(f[0]); } recolor(); legend(); redraw(); });
  }
  function flyTo(p) { var r = AP && AP[p]; if (!r || r[10] !== 0) return; var o = groups[0], bx = o.ox + (r[7] - o.x0) * o.k, by = o.oy + (o.y1 - r[8]) * o.k; cam.z = Math.min(ZMAX, Math.max(cam.z, 4, 9 / (o.k * F))); cam.x = -(bx - W / 2) * cam.z; cam.y = -(by - MAIN[3] / 2) * cam.z; clamp(); redraw(); }
  function rankOf(p, c) { var v = apcat(p, c); if (v < 0) return null; var above = 0, n = 0; for (var q = 0; q < NAP; q++) { var w = apcat(q, c); if (w < 0) continue; n++; if (w > v) above++; } return [above + 1, n]; }
  function kmTo(p, q) { var a = AP[p], b = AP[q], la = a[LATI], lb = b[LATI]; return la == null || lb == null || a[LONI] == null || b[LONI] == null ? Infinity : hkm(la, a[LONI], lb, b[LONI]); }   // NZ15-01: great-circle distance between the stored reference points, independent of the drawing
  /* r24: where the selected object sits (world, country, region, place), and a link back up each step */
  function crumb(items) { return '<ol class="at-crumb" aria-label="Where you are">' + items.map(function (it, i) { var last = i === items.length - 1; return '<li>' + (last || !it[1] ? '<span' + (last ? ' aria-current="location"' : '') + '>' + esc(it[0]) + '</span>' : '<button type="button" ' + it[1] + '>' + esc(it[0]) + '</button>') + '</li>'; }).join('') + '</ol>'; }
  function rootCrumb() { return WORLD ? ['World', 'data-list'] : [D.name, 'data-list']; }
  /* r24: the selected place joins the same shortlist as the rest of Nestlyzer (stored on this device, merged with other tabs there) */
  function placeId(p) { var r = AP && AP[p], o = r && r[12 + D.cats.length]; return o ? D.cc + ':' + o : null; }
  function shortlist() { try { var v = JSON.parse(localStorage.getItem('nz:saved')); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function isSavedId(id) { return shortlist().some(function (e) { return e && e.id === id; }); }
  function toggleSaved(p) { var id = placeId(p); if (!id) return false; var L = shortlist(), had = L.some(function (e) { return e && e.id === id; }); var r = AP[p], R = REG[r[9]];
    L = had ? L.filter(function (e) { return e && e.id !== id; }) : [{ id: id, name: r[0], area: (R ? R.name + ', ' : '') + D.name, profile: null, score: null, t: Date.now() }].concat(L);
    try { localStorage.setItem('nz:saved', JSON.stringify(L)); return true; } catch (e) { return false; } }
  var EVW = { L: 'municipal', U: 'support not recorded', P: 'partly regional', B: 'regional or national', E: 'includes an estimate', M: 'model', '-': 'no figure' };
  /* r25: the decision part of a place card: how this place meets the profile of your last ranking, and how it differs from your home */
  function fitHTML(p) {
    var r = AP[p], h = '';
    if (!MYRUN) return '<p class="small at-hint"><a href="/#/explore?' + new URLSearchParams({ cc: D.cc }).toString() + '">Use my Nestlyzer profile</a> to see how ' + esc(r[0]) + ' meets your own priorities.</p>';
    var my = myOfRow(r), w = MYRUN.w || {}, req = MYRUN.req || {}, wl = MYRUN.wl || {};
    h += '<h3>For your priorities</h3>';
    h += my ? '<p class="at-fit"><b>' + fmtN(my[0], 1) + '</b> fit for ' + esc(MYRUN.name) + ' <small>#' + fmtN(my[1]) + ' of ' + fmtN(MYRUN.n) + ' in your ranking of ' + esc(D.name) + '</small></p>' : '<p class="small">Not in your ranking: outside your filters, not eligible for ' + esc(MYRUN.name) + ' or too little data.</p>';
    var vals = D.cats.filter(function (c) { return w[c] > 0; }).map(function (c) { return [c, apcat(p, c), w[c]]; }), known = vals.filter(function (v) { return v[1] >= 0; });
    var adv = known.filter(function (v) { return v[1] >= 60; }).sort(function (a, b) { return b[2] * b[1] - a[2] * a[1]; }).slice(0, 2);
    var comp = known.filter(function (v) { return v[1] < 50; }).sort(function (a, b) { return b[2] - a[2] || a[1] - b[1]; })[0];
    var unk = vals.filter(function (v) { return v[1] < 0; }).sort(function (a, b) { return (req[b[0]] ? 1 : 0) - (req[a[0]] ? 1 : 0) || b[2] - a[2]; })[0];
    var li = adv.map(function (v) { return '<li class="up">Strong on <b>' + esc(CAT[v[0]] || v[0]) + '</b> (' + v[1] + ' of 100 within ' + esc(D.name) + '), which your profile weighs</li>'; });
    if (!adv.length) li.push('<li>No measure your profile weighs reaches 60 of 100 here.</li>');
    if (comp) li.push('<li class="dn">Compromise: <b>' + esc(CAT[comp[0]] || comp[0]) + '</b> scores ' + comp[1] + ' of 100</li>');
    if (unk) li.push('<li class="unk">Unknown: <b>' + esc(CAT[unk[0]] || unk[0]) + '</b> has no figure here' + (req[unk[0]] ? ', and your profile requires it' : '') + '</li>');
    h += '<ul class="at-why">' + li.join('') + '</ul>';
    var other = Object.keys(w).filter(function (c) { return w[c] > 0 && D.cats.indexOf(c) < 0 && wl[c]; }).map(function (c) { return wl[c].toLowerCase(); });
    if (other.length) h += '<p class="small">Your profile also weighs ' + esc(other.slice(0, 4).join(', ')) + (other.length > 4 ? ' and more' : '') + '; the full place profile shows them.</p>';
    return h;
  }
  var HOMEID = (function () { try { return JSON.parse(localStorage.getItem('nz:home')); } catch (e) { return null; } })(), HOMEP = -2;
  function homeP() { if (HOMEP !== -2) return HOMEP; HOMEP = -1; if (typeof HOMEID === 'string' && HOMEID.indexOf(D.cc + ':') === 0 && AP) { var o = HOMEID.slice(D.cc.length + 1), ix = 12 + D.cats.length; for (var q = 0; q < NAP; q++) if (String(AP[q][ix]) === o) { HOMEP = q; break; } } return HOMEP; }
  function homeHTML(p) {
    if (typeof HOMEID !== 'string' || WORLD) return ''; var hp = homeP();
    if (hp === p) return '<p class="small at-hint">This is your home in Nestlyzer.</p>';
    if (hp < 0) { var hc = HOMEID.slice(0, 2), hn = hc; try { hn = new Intl.DisplayNames(['en'], { type: 'region' }).of(hc === 'UK' ? 'GB' : hc === 'EL' ? 'GR' : hc) || hc; } catch (e) {}
      return hc === D.cc ? '' : '<h3>Compared with your home</h3><p class="small">Your home is in ' + esc(hn) + '. Scores rank places within one country only, so this place and your home are not compared score by score; <a href="/#/explore?' + new URLSearchParams({ cc: hc, sel: HOMEID }).toString() + '">open your home in Nestlyzer</a>.</p>'; }
    var rows = D.cats.map(function (c) { var a = apcat(p, c), b = apcat(hp, c); if (a < 0 || b < 0) return ''; var d = a - b; return '<tr><th>' + esc(CAT[c] || c) + '</th><td class="num">' + a + '</td><td class="num">' + b + '</td><td class="num ' + (d > 4 ? 'up' : d < -4 ? 'dn' : '') + '">' + (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d) + '</td></tr>'; }).join('');
    return rows ? '<h3>Compared with your home, ' + esc(AP[hp][0]) + '</h3><div class="at-tw"><table class="at-tab at-home"><thead><tr><th>Measure</th><th class="num">Here</th><th class="num">Home</th><th class="num">Difference</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="small">Both places are in ' + esc(D.name) + ', so their scores share one scale; a gap of a few points is within the noise of the data.</p>' : '';
  }
  function openPlace(p) {
    if (!panel) return; if (!AP) { panel.innerHTML = '<p class="small">Loading every place…</p>'; showTab('region'); WANT = p; return; } selM = p; selP = FIP ? FIP[p] : p; VSEL = { t: 'p', id: String(AP[p][12 + D.cats.length]) }; var r = AP[p], R = REG[r[9]], h = crumb([rootCrumb()].concat(R ? [[R.name, 'data-reg="' + r[9] + '"']] : [], [[r[0]]])) + '<p class="at-pk">Place</p><h2>' + (r[11] ? '<a href="' + esc(String(r[11]).charAt(0) === '/' ? r[11] : '/places/' + D.cc.toLowerCase() + '/' + encodeURIComponent(r[11]) + '/') + '">' + esc(r[0]) + '</a>' : esc(r[0])) + '</h2>';
    h += '<div class="at-facts"><div><b>' + fmtN(r[1]) + '</b><span>residents</span></div>' + (r[4] > 0 ? '<div><b>' + fmtN(r[4]) + '</b><span>per km²</span></div>' : '') + (r[3] != null ? '<div><b>' + fmtN(r[3]) + ' m</b><span>altitude</span></div>' : '') + (r[5] != null ? '<div><b>' + (r[5] > 0 ? '+' : '') + r[5] + '%</b><span>5-year change</span></div>' : '') + '<div><b>' + TNAME[r[2]] + '</b><span>map style</span></div></div>';
    var rows = D.cats.map(function (c) { var v = apcat(p, c); if (v < 0) return ''; var rk = rankOf(p, c); return '<li><span>' + esc(CAT[c] || c) + '</span><i><em style="width:' + v + '%"></em></i><b>' + v + '</b><small>#' + fmtN(rk[0]) + ' of ' + fmtN(rk[1]) + (evOf(r, c) ? ' · ' + EVW[evOf(r, c)] : '') + '</small></li>'; }).join('');
    h += fitHTML(p);
    if (rows) h += '<h3>Scores within ' + esc(D.name) + '</h3><ul class="at-bars">' + rows + '</ul>';
    h += homeHTML(p);
    var rings = [10, 25, 50].map(function (km) { var s = 0, n = 0; for (var q = 0; q < NAP; q++) if (kmTo(p, q) <= km) { s += AP[q][1]; n++; } return '<div><b>' + fmtPop(s) + '</b><span>within ' + km + ' km</span><small>' + n + ' places</small></div>'; }).join('');
    h += '<h3>Catchment</h3><div class="at-facts">' + rings + '</div>';
    var vec = D.cats.map(function (c) { return apcat(p, c); }), sim = [];
    for (var q = 0; q < NAP; q++) { if (q === p) continue; var s2 = 0, n2 = 0; D.cats.forEach(function (c, j) { var w = apcat(q, c); if (w >= 0 && vec[j] >= 0) { s2 += (w - vec[j]) * (w - vec[j]); n2++; } }); if (n2 >= Math.max(3, vec.filter(function (x) { return x >= 0; }).length - 2)) sim.push([Math.sqrt(s2 / n2), q]); }
    sim.sort(function (a, b) { return a[0] - b[0]; });
    if (sim.length) h += '<h3>Places most like it</h3><ul class="at-rl">' + sim.slice(0, 5).map(function (x) { var o = AP[x[1]]; return '<li><button type="button" class="at-go" data-p="' + x[1] + '">' + esc(o[0]) + '</button><small>' + fmtN(Math.round(kmTo(p, x[1]))) + ' km away · ' + fmtPop(o[1]) + '</small></li>'; }).join('') + '</ul>';
    var ja = D.cats.indexOf('affordability'), av0 = ja >= 0 ? vec[ja] : -1;
    if (av0 >= 0) { var cheaper = sim.slice(0, 60).filter(function (x) { var a = apcat(x[1], 'affordability'); return a >= av0 + 8; }).slice(0, 3);
      if (cheaper.length) h += '<h3>Like it, with a better cost score</h3><ul class="at-rl">' + cheaper.map(function (x) { var q = x[1], worst = null; D.cats.forEach(function (c, j) { if (c === 'affordability') return; var d = apcat(q, c) - vec[j]; if (vec[j] >= 0 && apcat(q, c) >= 0 && d < 0 && (!worst || d < worst[1])) worst = [c, d]; });
        return '<li><button type="button" class="at-go" data-p="' + q + '">' + esc(AP[q][0]) + '</button><small>Costs ' + apcat(q, 'affordability') + ' vs ' + av0 + (worst && worst[1] <= -5 ? '; gives up ' + esc(CAT[worst[0]] || worst[0]) + ' (' + worst[1] + ')' : '') + ' · ' + fmtN(Math.round(kmTo(p, q))) + ' km</small></li>'; }).join('') + '</ul><p class="small">A better cost score is a ranking within ' + esc(D.name) + ', not a promise of lower prices.</p>'; }
    var pid = placeId(p), sv = pid && isSavedId(pid);
    h = h.replace('<div class="at-facts">', (pid ? '<div class="at-acts"><button type="button" class="at-btn at-save" data-save="' + p + '" aria-pressed="' + !!sv + '">' + (sv ? 'Saved to your shortlist' : 'Save to your shortlist') + '</button><a class="at-btn ghost" href="/#/explore?' + new URLSearchParams(MYRUN ? { cc: D.cc, p: MYRUN.key, sel: pid } : { cc: D.cc, sel: pid }).toString() + '">Open in the ranking</a></div>' : '') + '<div class="at-facts">');
    h += '<div class="at-acts"><button type="button" class="at-btn ghost" data-pin="' + p + '">' + (PIN.indexOf(p) >= 0 ? 'Pinned to compare on the map' : 'Pin to compare on the map') + '</button>' + (R ? '<button type="button" class="at-btn ghost" data-reg="' + r[9] + '">Region overview</button>' : '') + '</div>';
    h += '<details class="small"><summary>How these figures are built</summary><p>Scores compare all ' + fmtN(NAP) + ' places of ' + esc(D.name) + ' (0 to 100), so they rank places within this country, not across countries. Catchments add up whole places whose centre lies within the distance, a centre-point approximation rather than a count of residents inside the circle. On the map, each cell shows the place whose centre is nearest, scaled by the place\'s size: a stylised display, not municipal boundaries. Saved places stay on this device and appear in your Nestlyzer shortlist.</p></details>';
    panel.innerHTML = h; showTab('region'); redraw();
  }
  function openRegion(ri) {
    if (!panel || ri < 0 || !REG[ri]) return; sel = ri; selM = -1; selP = -1; VSEL = { t: 'r', id: String(ri) }; var R = REG[ri], h = crumb([rootCrumb(), [R.name]]) + '<p class="at-pk">' + (WORLD ? 'Country' : 'Region') + '</p><h2>' + esc(R.name) + '</h2>';
    h += '<p class="small">' + fmtN(R.pop) + ' people in ' + fmtN(R.n) + ' places</p>';
    if (WORLD) {
      var inf = D.info[ri]; h += '<h3>National figures</h3><div class="at-yg">' + (D.nat || []).map(function (n) { var x = inf && inf.v[n[0]]; return x == null ? '' : '<div><b>' + fmtN(x, 1) + '</b><span>' + esc(n[1]) + '</span></div>'; }).join('') + '</div>';
      if (inf) h += '<p><a class="at-btn" href="' + inf.href + '">Open the atlas of ' + esc(R.name) + '</a></p>';
      h += '<p class="small">Residents and places add up this country\'s own records; a tile on the map can hold places of neighbouring countries.</p>';
    } else {
      var av = function (Q, c) { return Q.avg ? Q.avg[c] : Q.cs[c] && Q.cs[c][1] ? Q.cs[c][0] / Q.cs[c][1] : undefined; };
      var rows = D.cats.filter(function (c) { return av(R, c) != null; }).map(function (c) { var v = av(R, c), rk = 1 + REG.filter(function (Q) { var w = av(Q, c); return w != null && w > v; }).length, tot = REG.filter(function (Q) { return av(Q, c) != null; }).length; return '<div><b>' + Math.round(v) + '</b><span>' + esc(CAT[c] || c) + '</span><small>#' + rk + ' of ' + tot + '</small></div>'; });
      h += '<h3>Yields · rank among regions</h3><div class="at-yg">' + rows.join('') + '</div>';
      var ps = []; for (var p = 0; p < NAP; p++) if (AP[p][9] === ri) ps.push(p); ps.sort(function (a, b) { return AP[b][1] - AP[a][1]; });
      if (ps.length) h += '<h3>Biggest places</h3><ul class="at-rl">' + ps.slice(0, 8).map(function (q) { return '<li><button type="button" class="at-go" data-p="' + q + '">' + esc(AP[q][0]) + '</button><small>' + fmtPop(AP[q][1]) + '</small></li>'; }).join('') + '</ul>';
      h += '<p class="small">A region shows the average of its places, weighted by residents.</p>';
    }
    h += '<div class="at-acts"><button type="button" class="at-btn ghost" data-list>All ' + (WORLD ? 'countries' : 'regions') + '</button></div>';
    panel.innerHTML = h; showTab('region'); redraw();
  }
  if (panel) panel.addEventListener('click', function (e) { var ls = e.target.closest('[data-list]'); if (ls) { sel = -1; selP = -1; selM = -1; VSEL = null; panel.innerHTML = regionList(); focusHead(); redraw(); return; } var g = e.target.closest('.at-go'); if (g) { flyTo(+g.dataset.p); openPlace(+g.dataset.p); return; } var svb = e.target.closest('[data-save]'); if (svb) { toggleSaved(+svb.dataset.save); openPlace(+svb.dataset.save); var nb = panel.querySelector('[data-save]'); if (nb) nb.focus(); return; } var pn = e.target.closest('[data-pin]'); if (pn) { togglePin(+pn.dataset.pin); openPlace(+pn.dataset.pin); return; } var rg = e.target.closest('[data-reg]'); if (rg) { selP = -1; openRegion(+rg.dataset.reg); focusHead(); } });
  // filter
  function filterUI() {
    var box = document.getElementById('at-filter'); if (!box) return; if (!AP) { box.innerHTML = '<p class="small">Loading every place…</p>'; return; } var cs = D.cats.filter(function (c) { return D.layers.some(function (l) { return l[0] === c; }); });
    var n = 0, pop = 0, tp = 0; for (var p = 0; p < NAP; p++) { tp += AP[p][1]; if (PASSA[p]) { n++; pop += AP[p][1]; } }
    var top = []; for (var q = 0; q < NAP; q++) if (PASSA[q]) { var s = 0, k = 0; cs.forEach(function (c) { var v = apcat(q, c); if (v >= 0 && (!nLim || LIM[c] > 0)) { s += v; k++; } }); if (k) top.push([s / k, q]); } top.sort(function (a, b) { return b[0] - a[0]; });
    box.innerHTML = '<p class="at-pk">Filter</p><h2>Set your limits</h2><p class="small">Every place below a limit is dimmed on the map. Scores compare places within ' + esc(D.name) + '.</p>'
      + '<div class="at-sl">' + cs.map(function (c) { var v = LIM[c] || 0; return '<label><span>' + esc(CAT[c] || c) + '</span><input type="range" min="0" max="95" step="5" value="' + v + '" data-lim="' + c + '" aria-label="Lowest ' + esc(CAT[c] || c) + ' score"><b>' + (v ? 'from ' + v : 'any') + '</b></label>'; }).join('') + '</div>'
      + '<p class="at-match"><b>' + fmtN(n) + '</b> of ' + fmtN(NAP) + ' places match, home to <b>' + fmtPop(pop) + '</b> residents (' + (tp ? Math.round(pop / tp * 100) : 0) + '%).</p>'
      + (nLim ? '<h3>Best matches</h3><ul class="at-rl">' + top.slice(0, 8).map(function (x) { return '<li><button type="button" class="at-go2" data-p="' + x[1] + '">' + esc(AP[x[1]][0]) + '</button><small>' + Math.round(x[0]) + ' average</small></li>'; }).join('') + '</ul>' : '')
      + '<div class="at-acts"><button type="button" class="at-btn ghost" data-clear>Clear limits</button><button type="button" class="at-btn" data-csv' + (n ? '' : ' disabled') + '>Download matches (CSV)</button></div>';
  }
  var ft;
  document.addEventListener('input', function (e) { var s = e.target.closest && e.target.closest('[data-lim]'); if (!s) return; LIM[s.dataset.lim] = +s.value; s.nextElementSibling.textContent = +s.value ? 'from ' + s.value : 'any'; clearTimeout(ft); ft = setTimeout(function () { var act = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.lim : null; applyFilter(); recolor(); redraw(); filterUI(); if (act) { var n = document.querySelector('[data-lim="' + act + '"]'); if (n) n.focus(); } }, 140); });
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    if (t.closest('[data-clear]')) { LIM = {}; applyFilter(); recolor(); redraw(); filterUI(); }
    var g = t.closest('.at-go2'); if (g) { flyTo(+g.dataset.p); openPlace(+g.dataset.p); }
    if (t.closest('[data-csv]')) { var cs = D.cats, lines = ['place,region,residents,' + cs.map(function (c) { return (CAT[c] || c).toLowerCase().replace(/ /g, '_'); }).join(',')]; for (var p = 0; p < NAP; p++) if (PASSA[p]) { var r = AP[p], R = REG[r[9]]; lines.push(['"' + r[0].replace(/"/g, '""') + '"', '"' + (R ? R.name : '').replace(/"/g, '""') + '"', r[1]].concat(cs.map(function (c) { var v = apcat(p, c); return v >= 0 ? v : ''; })).join(',')); }
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'nestlyzer-' + D.cc.toLowerCase() + '-places.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    var un = t.closest('[data-unpin]'); if (un) { togglePin(+un.dataset.unpin); cmpUI(); }
  });
  // compare board: up to four pinned places side by side
  var PIN = [], PINC = ['#E8B53A', '#7fd1ff', '#f08fb0', '#9be38a'];
  function togglePin(p) { var k = PIN.indexOf(p); if (k >= 0) PIN.splice(k, 1); else { if (PIN.length >= 4) PIN.shift(); PIN.push(p); } var b = tabBar.querySelector('[data-tab="cmp"]'); if (b) b.innerHTML = 'Compare' + (PIN.length ? ' <span class="n">' + PIN.length + '</span>' : ''); redraw(); }
  function cmpUI() {
    var box = document.getElementById('at-cmp'); if (!box) return;
    if (!PIN.length) { box.innerHTML = '<p class="at-pk">Compare</p><h2>Pin up to four places</h2><p class="small">Open a place on the map or through the search and press "Pin to compare". The board lines them up measure by measure.</p>'; return; }
    var hd = '<tr><th></th>' + PIN.map(function (p, k) { return '<th><i class="dot" style="background:' + PINC[k] + '"></i>' + esc(AP[p][0]) + '<button type="button" class="x" data-unpin="' + p + '" aria-label="Remove ' + esc(AP[p][0]) + '">×</button></th>'; }).join('') + '</tr>';
    var row = function (lbl, f, hiBest) { var vs = PIN.map(f), best = hiBest ? Math.max.apply(null, vs.filter(function (v) { return v != null && v >= 0; })) : null; return '<tr><th>' + lbl + '</th>' + vs.map(function (v) { return '<td' + (hiBest && v === best && PIN.length > 1 ? ' class="best"' : '') + '>' + (v == null || v < 0 ? '–' : fmtN(v, 1)) + '</td>'; }).join('') + '</tr>'; };
    var body = row('Residents', function (p) { return AP[p][1]; }) + row('Per km²', function (p) { return AP[p][4]; }) + row('Altitude, m', function (p) { return AP[p][3]; }) + D.cats.map(function (c) { return PIN.some(function (p) { return apcat(p, c) >= 0; }) ? row(esc(CAT[c] || c), function (p) { return apcat(p, c); }, true) : ''; }).join('');
    box.innerHTML = '<p class="at-pk">Compare</p><h2>' + PIN.length + ' places side by side</h2><div class="at-cmpw"><table class="at-cmpt"><colgroup><col class="l">' + PIN.map(function () { return '<col>'; }).join('') + '</colgroup><thead>' + hd + '</thead><tbody>' + body + '</tbody></table></div><p class="small">The strongest score in each row is marked in gold. Scores compare places within ' + esc(D.name) + '.</p>' + (function () { var ids = PIN.map(placeId).filter(Boolean); if (ids.length < 2) return ''; return '<div class="at-acts"><a class="at-btn" href="/#/explore?' + new URLSearchParams({ cc: D.cc, cmp: ids.slice(0, 3).join(',') }).toString() + '">Compare in Nestlyzer</a></div>' + (ids.length > 3 ? '<p class="small">Nestlyzer compares up to three places: the first three open there, ' + esc(AP[PIN[3]][0]) + ' stays pinned here.</p>' : ''); })();
  }
  // camera: drag, wheel, pinch, buttons, keyboard
  var drag = null, moved = false, pts = {};
  function clamp() { if (cam.z <= 1) { cam.z = 1; cam.x = 0; cam.y = 0; return; } var mx = W * (cam.z - 1) / 2 + W * 0.25, my = MAIN[3] * (cam.z - 1) / 2 + MAIN[3] * 0.25; cam.x = Math.max(-mx, Math.min(mx, cam.x)); cam.y = Math.max(-my, Math.min(my, cam.y)); }
  var raf = 0; function soon() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; redraw(); }); }
  function zoomAt(f, px, py) { markMove(); var nz = Math.max(1, Math.min(ZMAX, cam.z * f)); f = nz / cam.z; cam.x = px - W / 2 - (px - W / 2 - cam.x) * f; cam.y = py - MAIN[3] / 2 - (py - MAIN[3] / 2 - cam.y) * f; cam.z = nz; clamp(); soon(); }
  cv.addEventListener('pointerdown', function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} pts[e.pointerId] = [e.offsetX, e.offsetY]; drag = [e.offsetX, e.offsetY, cam.x, cam.y]; moved = false; });
  cv.addEventListener('pointermove', function (e) {
    var ids = Object.keys(pts);
    if (pts[e.pointerId] && ids.length === 2) { var o = pts[ids[0]], p = pts[ids[1]], d0 = Math.hypot(o[0] - p[0], o[1] - p[1]); pts[e.pointerId] = [e.offsetX, e.offsetY]; o = pts[ids[0]]; p = pts[ids[1]]; var d1 = Math.hypot(o[0] - p[0], o[1] - p[1]); if (d0 > 0) zoomAt(d1 / d0, (o[0] + p[0]) / 2, (o[1] + p[1]) / 2); moved = true; return; }
    if (drag && pts[e.pointerId]) { var dx = e.offsetX - drag[0], dy = e.offsetY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (moved && cam.z > 1) { cam.x = drag[2] + dx; cam.y = drag[3] + dy; clamp(); markMove(); soon(); } tip.hidden = true; return; }
    var ph = poiAt(e.offsetX, e.offsetY); if (ph && ph[5] > 1) { showTip([ph[5] + (ph[3] === 'w' ? ' World Heritage sites' : ' ' + POIK[ph[4][0]][0].toLowerCase() + ' points'), 'Tap or zoom in to see each one'], e.offsetX, e.offsetY); cv.style.cursor = 'zoom-in'; return; } if (ph && ph[3] === 'r') { showTip([ph[4].name, (ph[4].best ? 'Best place in ' + ph[4].cn : 'No. ' + ph[4].rank + ' in this list') + ' · open it'], e.offsetX, e.offsetY); cv.style.cursor = 'pointer'; return; } if (ph) { var o = ph[4]; showTip(ph[3] === 'w' ? [o[1], 'World Heritage, ' + (o[2] === 'n' ? 'natural' : o[2] === 'm' ? 'mixed' : 'cultural') + ', ' + o[5]] : [o[1], POIK[o[0]][0] + (PD.plb[o[4]] ? ' · ' + PD.plb[o[4]] : '')], e.offsetX, e.offsetY); cv.style.cursor = 'pointer'; return; } cv.style.cursor = '';
    var i = at(e.offsetX, e.offsetY); if ((i < 0 ? -1 : CPI[i]) !== (hover < 0 ? -1 : CPI[hover])) { hover = i; soon(); } else hover = i; tipFor(i, e.offsetX, e.offsetY);
  });
  cv.addEventListener('pointerup', function (e) { delete pts[e.pointerId]; if (!drag) return; var was = moved; drag = null; if (was) return; if (GAME.click) { GAME.click(e.offsetX, e.offsetY); return; } var ph = poiAt(e.offsetX, e.offsetY); if (ph && ph[5] > 1) { zoomAt(2.4, ph[0], ph[1]); return; } if (ph && ph[3] === 'r') { try { window.top.location.href = ph[4].href; } catch (x) { location.href = ph[4].href; } return; } if (ph) { poiPanel(ph); return; } var i = at(e.offsetX, e.offsetY); tipFor(i, e.offsetX, e.offsetY); if (i < 0) return; openCell(i); });
  function openCell(i) { var r = PL[CPI[i]]; if (WORLD) { if (r[9] >= 0) openRegion(r[9]); else uncovered(r); } else if (FINE) openPlace(FI ? FI[CPI[i]] : CPI[i]); else openRegion(r[9]); }
  function uncovered(r) { if (!panel) return; sel = -1; panel.innerHTML = '<p class="at-pk">Country</p><h2 tabindex="-1">' + esc(D.fine.ctry[r[12]]) + '</h2><p class="small">Not yet covered by Nestlyzer: no places or scores here so far. The map shows its land style from climate and the physical regions of Natural Earth.</p><div class="at-acts"><button type="button" class="at-btn ghost" data-list>All countries</button></div>'; showTab('region'); redraw(); }
  cv.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; drag = null; });
  cv.addEventListener('pointerleave', function () { if (!drag) { hover = -1; tip.hidden = true; soon(); } });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.offsetX, e.offsetY); }, { passive: false });
  cv.addEventListener('keydown', function (e) { var s = 40; if (e.key === '+' || e.key === '=') zoomAt(1.25, W / 2, MAIN[3] / 2); else if (e.key === '-') zoomAt(0.8, W / 2, MAIN[3] / 2); else if (e.key === 'ArrowLeft') { cam.x += s; clamp(); markMove(); soon(); } else if (e.key === 'ArrowRight') { cam.x -= s; clamp(); markMove(); soon(); } else if (e.key === 'ArrowUp') { cam.y += s; clamp(); markMove(); soon(); } else if (e.key === 'ArrowDown') { cam.y -= s; clamp(); markMove(); soon(); } else if (e.key === 'Escape') { sel = -1; selP = -1; showTab('home'); soon(); } else if (e.key === 'Enter' || e.key === ' ') { var ci = at(W / 2, MAIN[3] / 2); if (ci < 0) { showTab('region'); panel.innerHTML = regionList(); } else openCell(ci); focusHead(); } else return; e.preventDefault(); });
  document.querySelectorAll('[data-zoom]').forEach(function (b) { b.addEventListener('click', function () { var z = +b.dataset.zoom; if (!z) { cam = { z: 1, x: 0, y: 0 }; redraw(); } else zoomAt(z > 0 ? 1.5 : 1 / 1.5, W / 2, MAIN[3] / 2); }); });
  if (mini) mini.addEventListener('click', function (e) { if (!mini._map) return; var p = mini._map(e.offsetX, e.offsetY), o = groups[0], bx = o.ox + (p[0] - o.x0) * o.k, by = o.oy + (o.y1 - p[1]) * o.k; if (cam.z < 2) cam.z = 3; cam.x = -(bx - W / 2) * cam.z; cam.y = -(by - MAIN[3] / 2) * cam.z; clamp(); redraw(); });
  if (leg) leg.addEventListener('click', function (e) { if (e.target.closest('.at-evb')) { EVON = !EVON; recolor(); legend(); redraw(); scheduleView(); var b = leg.querySelector('.at-evb'); if (b) b.focus(); } });
  function setLayer(k) { layer = k; document.querySelectorAll('.at-l[data-layer]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.layer === k)); }); recolor(); legend(); redraw(); }
  document.querySelectorAll('.at-l[data-layer]').forEach(function (b) { b.addEventListener('click', function () { setLayer(b.dataset.layer); }); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (MOBAPPLY) MOBAPPLY(); else { size(); redraw(); } }, 120); });

  /* daily games (country atlas only): seeded by date and country, the same for everyone; results stay on this device */
  var GAME = { marks: null, click: null }, box = document.getElementById('at-game'), today = new Date().toISOString().slice(0, 10);
  function rng(seed) { var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; }
  function pick(R, a, n) { var c = a.slice(), o = []; while (c.length && o.length < n) o.push(c.splice(Math.floor(R() * c.length), 1)[0]); return o; }
  function save(k, v) { try { localStorage.setItem('nz:atlas:' + D.cc + ':' + k + ':' + today, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem('nz:atlas:' + D.cc + ':' + k + ':' + today)); } catch (e) { return null; } }
  function share(text) { var b = document.createElement('button'); b.type = 'button'; b.className = 'opt share'; b.textContent = 'Copy my result'; b.onclick = function () { var t = text + ' ' + location.href; try { navigator.clipboard.writeText(t).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = t; }); } catch (e) { b.textContent = t; } };   /* a refused clipboard shows the text to copy by hand */ box.appendChild(b); }
  var pool = D.cities.filter(function (c) { return c[3] > 0; });
  function planeLL(a) { return WORLD ? [unMiller(a[1] * D.s), a[0] * D.s] : [a[1] * D.s, a[0] * D.s / (D.kx || 1)]; }
  function planeKm(a, b) { var p = planeLL(a), q = planeLL(b); return hkm(p[0], p[1], q[0], q[1]); }   // NZ15-01: game distances are great-circle too
  function pin() {
    var R = rng('pin' + D.cc + today), idx = pick(R, pool.map(function (_, i) { return i; }).filter(function (i) { return CP[D.cities.indexOf(pool[i])][2] === 0; }), 5), k = 0, total = 0, done = load('pin');
    var span = Math.max(60, Math.hypot(groups[0].x1 - groups[0].x0, groups[0].y1 - groups[0].y0) * D.s * 111.2 / 3);
    var NQ = idx.length, MX = NQ * 100;   // NZ12-10: as many rounds as there are places to ask about
    if (done) { var dm = done.max || 500; box.innerHTML = '<p>Today\'s Pinpoint is done: <span class="score">' + done.score + ' of ' + dm + '</span>. New places tomorrow.</p>'; share('Pinpoint ' + D.name + ' ' + today + ': ' + done.score + '/' + dm); return; }
    if (!NQ) { box.innerHTML = '<p>Pinpoint needs places on the main map; ' + esc(D.name) + ' has none to ask about today.</p>'; return; }
    var guess = null, ans = null;
    GAME.marks = function () { if (!ans) return; [[guess, '#f6a53b'], [ans, '#fff']].forEach(function (m) { if (!m[0]) return; var x = sx(0, m[0][0]), y = sy(0, m[0][1]); ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fillStyle = m[1]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0c1c2c'; ctx.stroke(); }); if (guess) { ctx.beginPath(); ctx.moveTo(sx(0, guess[0]), sy(0, guess[1])); ctx.lineTo(sx(0, ans[0]), sy(0, ans[1])); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]); } };
    function ask() { guess = null; ans = null; redraw(); box.innerHTML = '<p>Round ' + (k + 1) + ' of ' + NQ + ': tap the map where <b>' + esc(pool[idx[k]][0]) + '</b> lies.</p>';
      GAME.click = function (mx, my) { guess = unproject(mx, my); ans = cityPlane(pool[idx[k]]); var km = planeKm(guess, ans), p2 = Math.max(0, Math.round(100 * (1 - km / span))); total += p2; GAME.click = null; redraw();
        box.innerHTML = '<p><b>' + esc(pool[idx[k]][0]) + '</b>: you were ' + Math.round(km) + ' km away, <span class="score">' + p2 + ' points</span>.</p>'; var b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = k < NQ - 1 ? 'Next place' : 'See my score';
        b.onclick = function () { if (b.disabled) return; b.disabled = true; k++; if (k < NQ) ask(); else { save('pin', { score: total, max: MX }); GAME.marks = null; redraw(); box.innerHTML = '<p>Pinpoint done: <span class="score">' + total + ' of ' + MX + '</span>.</p>'; share('Pinpoint ' + D.name + ' ' + today + ': ' + total + '/' + MX); } }; box.appendChild(b); }; }
    ask();
  }
  function duel() {
    var R = rng('duel' + D.cc + today), done = load('duel');
    if (done) { box.innerHTML = '<p>Today\'s Higher or lower is done: <span class="score">' + done.score + ' of ' + (done.max || 7) + '</span>. New pairs tomorrow.</p>'; share('Higher or lower ' + D.name + ' ' + today + ': ' + done.score + '/' + (done.max || 7)); return; }
    var rounds = []; for (var t = 0; t < 40 && rounds.length < 7; t++) { var gi = Math.floor(R() * D.gc.length), ab = pick(R, pool, 2); if (ab.length < 2) break; var va = ab[0][5 + gi], vb = ab[1][5 + gi]; if (va >= 0 && vb >= 0 && va !== vb) rounds.push([ab[0], ab[1], gi]); }
    var k = 0, sc = 0;
    function ask() { var r = rounds[k], g = D.gc[r[2]]; box.innerHTML = '<p>Round ' + (k + 1) + ' of ' + rounds.length + ': which scores higher for <b>' + (CAT[g] || g) + '</b>?</p><div class="opts"></div>'; var o = box.querySelector('.opts');
      [0, 1].forEach(function (j) { var b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = r[j][0]; b.onclick = function () { var win = r[0][5 + r[2]] > r[1][5 + r[2]] ? 0 : 1; o.querySelectorAll('button').forEach(function (x, xi) { x.disabled = true; x.classList.add(xi === win ? 'ok' : 'no'); x.textContent = r[xi][0] + ': ' + r[xi][5 + r[2]]; }); if (j === win) sc++;
        var n = document.createElement('button'); n.type = 'button'; n.className = 'opt'; n.textContent = k < rounds.length - 1 ? 'Next pair' : 'See my score'; n.onclick = function () { if (n.disabled) return; n.disabled = true; k++; if (k < rounds.length) ask(); else { save('duel', { score: sc, max: rounds.length }); box.innerHTML = '<p>Higher or lower done: <span class="score">' + sc + ' of ' + rounds.length + '</span>. Scores compare each place with the other places of ' + esc(D.name) + '.</p>'; share('Higher or lower ' + D.name + ' ' + today + ': ' + sc + '/' + rounds.length); } }; box.appendChild(n); }; o.appendChild(b); }); }
    if (rounds.length) ask(); else box.innerHTML = '<p>Not enough scored places for this game here.</p>';
  }
  function lens() {
    var R = rng('lens' + D.cc + today), done = load('lens'), cand = D.layers.map(function (l) { return l[0]; }).filter(function (k) { return k !== 'terrain' && k !== 'mine'; });
    if (done) { box.innerHTML = '<p>Today\'s Map detective is done: <span class="score">' + done.score + ' of ' + (done.max || 3) + '</span>.</p>'; share('Map detective ' + D.name + ' ' + today + ': ' + done.score + '/' + (done.max || 3)); return; }
    if (cand.length < 2) { box.innerHTML = '<p>Map detective needs at least two measures on this map.</p>'; return; }
    var qs = pick(R, cand, 3), k = 0, sc = 0, keep = layer;
    function name(k2) { return D.layers.filter(function (l) { return l[0] === k2; })[0][1]; }
    function ask() { layer = qs[k]; recolor(); legend(); var rp = leg.querySelector('.ramp'); leg.innerHTML = '<b>?</b><span>hidden measure: low</span>' + (rp ? rp.outerHTML : '') + '<span>high</span>'; redraw();
      var opts = [qs[k]].concat(pick(R, cand.filter(function (x) { return x !== qs[k]; }), 3)).sort(function () { return R() - 0.5; });
      box.innerHTML = '<p>Round ' + (k + 1) + ' of ' + qs.length + ': which measure colours the map now?</p><div class="opts"></div>'; var o = box.querySelector('.opts');
      opts.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = name(x); b.onclick = function () { o.querySelectorAll('button').forEach(function (y, yi) { y.disabled = true; if (opts[yi] === qs[k]) y.classList.add('ok'); else if (y === b) y.classList.add('no'); }); if (x === qs[k]) sc++; legend();
        var n = document.createElement('button'); n.type = 'button'; n.className = 'opt'; n.textContent = k < qs.length - 1 ? 'Next map' : 'See my score'; n.onclick = function () { if (n.disabled) return; n.disabled = true; k++; if (k < qs.length) ask(); else { save('lens', { score: sc, max: qs.length }); layer = keep; recolor(); legend(); redraw(); box.innerHTML = '<p>Map detective done: <span class="score">' + sc + ' of ' + qs.length + '</span>.</p>'; share('Map detective ' + D.name + ' ' + today + ': ' + sc + '/' + qs.length); } }; box.appendChild(n); }; o.appendChild(b); }); }
    ask();
  }
  if (box && !WORLD) document.querySelectorAll('[data-game]').forEach(function (b) { b.addEventListener('click', function () { document.querySelectorAll('[data-game]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); GAME.marks = null; GAME.click = null; redraw(); ({ pin: pin, duel: duel, lens: lens })[b.dataset.game](); }); });
  /* r24: the view lives in the page address (#m=...), so a link or bookmark reopens the same measure, overlays, position, limits and
     selection. It holds no notes or household details. */
  var SHOW0 = JSON.stringify(SHOWP), vt = 0, VIEWREADY = false;
  function scheduleView() { if (!VIEWREADY || EMBED) return; clearTimeout(vt); vt = setTimeout(writeView, 450); }
  function viewQuery() { var q = new URLSearchParams(), d0 = JSON.parse(SHOW0); if (layer !== 'terrain') q.set('m', layer); if (cross) q.set('x', cross); if (EVON) q.set('e', '1');
    if (cam.z > 1.01) { var c = unproject(W / 2, MAIN[3] / 2); q.set('z', cam.z.toFixed(2)); q.set('c', c[0].toFixed(2) + ',' + c[1].toFixed(2)); }
    var ov = Object.keys(SHOWP).filter(function (k) { return !!SHOWP[k] !== !!d0[k]; }).map(function (k) { return (SHOWP[k] ? '+' : '-') + k; }); if (!SHOWR) ov.push('-roads'); if (ov.length) q.set('o', ov.join(','));
    var lim = Object.keys(LIM).filter(function (k) { return LIM[k] > 0; }).map(function (k) { return k + ':' + LIM[k]; }); if (lim.length) q.set('f', lim.join(','));
    if (VSEL) { if (VSEL.t === 'p') q.set('p', VSEL.id); else if (VSEL.t === 'r') q.set('r', VSEL.id); else q.set(VSEL.t === 'f' ? 'fc' : 'w', VSEL.id); }
    if (PIN.length && !WORLD) q.set('k', PIN.map(function (p) { return String(AP[p][12 + D.cats.length]); }).join(',')); if (CURTAB === 'filter' || CURTAB === 'cmp') q.set('t', CURTAB);
    if ([...q.keys()].length) q.set('v', '2'); return q.toString(); }
  function writeView() { try { var s0 = viewQuery(); if (('#' + s0) !== (location.hash || '#')) history.replaceState(null, '', s0 ? '#' + s0 : location.pathname + location.search); } catch (e) {} }
  function readView() { var h = location.hash.slice(1); if (!h || h.indexOf('=') < 0) return; var q; try { q = new URLSearchParams(h); } catch (e) { return; }
    if (q.get('e') === '1' && !WORLD) EVON = true;
    var m = q.get('m'); if (m && D.layers.some(function (l) { return l[0] === m; })) { layer = m; document.querySelectorAll('.at-l[data-layer]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.layer === m)); }); }
    var x = q.get('x'), xs = document.getElementById('at-xs'); if (x && D.cats.indexOf(x) >= 0 && D.cats.indexOf(layer) >= 0) { cross = x; if (xs) xs.value = x; }
    (q.get('o') || '').split(',').forEach(function (t) { var k = t.slice(1), on = t.charAt(0) === '+'; if (k === 'roads') SHOWR = on; else if (k in SHOWP) SHOWP[k] = on; var b = document.querySelector('.at-lc[data-poi="' + k + '"]'); if (b && (k in SHOWP || k === 'roads')) b.setAttribute('aria-pressed', String(on)); });
    (q.get('f') || '').split(',').forEach(function (t) { var a = t.split(':'); if (a.length === 2 && D.cats.indexOf(a[0]) >= 0 && +a[1] > 0 && +a[1] <= 100) LIM[a[0]] = +a[1]; });
    var z = +q.get('z'), c = (q.get('c') || '').split(',').map(Number); if (z > 1 && z <= ZMAX && c.length === 2 && isFinite(c[0]) && isFinite(c[1])) { var o = groups[0], bx = o.ox + (c[0] - o.x0) * o.k, by = o.oy + (o.y1 - c[1]) * o.k; cam.z = z; cam.x = -(bx - W / 2) * z; cam.y = -(by - MAIN[3] / 2) * z; clamp(); }
    var p = q.get('p'), r = q.get('r'), w = q.get('w'), fc = q.get('fc'), k = q.get('k'), t = q.get('t');
    if (k && !WORLD) PENDK = k.split(',').filter(Boolean).slice(0, 4); if (t === 'filter' || t === 'cmp') PENDT = t;
    if (p && !WORLD) PENDP = p;
    else if (r != null) PENDS = function () { if (REG[+r]) openRegion(+r); else viewMissing(); };
    else if (w) PENDS = function () { var o = (PD.whs || []).filter(function (x) { return String(x[0]) === w; })[0]; if (o) poiPanel([0, 0, 0, 'w', o]); else viewMissing(); };
    else if (fc) PENDS = function () { var o = (PD.poi || []).filter(function (x) { return ((PD.fk ? PD.fk[x[0]] : x[0]) + '~' + x[1]) === fc; })[0]; if (o) poiPanel([0, 0, 0, 'f', o]); else viewMissing(); };
    if (PENDS && !FI) { var fS = PENDS; PENDS = null; setTimeout(fS, 0); }
    if ((PENDP || PENDK || PENDT || PENDS) && AP && NAP && FIP) useAll(AP); }
  function viewMissing() { if (!panel) return; panel.innerHTML = crumb([rootCrumb()]) + '<p class="at-pk">Shared view</p><h2 tabindex="-1">Not on this map any more</h2><p class="small">The link names a place, region or point that this version of the atlas no longer holds (for example a municipality that has merged). The rest of the view is restored; pick a place on the map or search for it.</p>'; showTab('region'); }
  (function () { if (EMBED) return; var top = document.querySelector('.at-top'); if (!top) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'at-btn ghost at-share'; var LBL = 'Copy link<span class="at-sx"> to this view</span>'; b.innerHTML = LBL; b.setAttribute('aria-label', 'Copy link to this view'); top.appendChild(b);
    b.addEventListener('click', function () { writeView(); var u = location.href, done = function (t) { b.textContent = t; setTimeout(function () { b.innerHTML = LBL; }, 2600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { done('Link copied'); }, function () { done('The address bar holds this view'); }); else done('The address bar holds this view'); }); })();
  /* r24: full screen. The browser's full-screen mode where it exists for the frame, otherwise the frame fills the window; Esc or the
     same button returns. The map then takes all the height the screen leaves beside the top bar and the measure bar. */
  (function () { var ui = document.getElementById('at-ui'), zb = document.querySelector('.at-zoom'); if (!ui || !zb) return;
    var fb = document.createElement('button'); fb.type = 'button'; fb.dataset.full = '1'; fb.setAttribute('aria-label', 'Full screen'); fb.setAttribute('aria-pressed', 'false'); fb.title = 'Full screen';
    fb.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'; zb.appendChild(fb);
    function apply(on) { ui.classList.toggle('at-full', on); document.documentElement.classList.toggle('at-fullpage', on); fb.setAttribute('aria-pressed', String(on)); fb.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); fb.title = on ? 'Leave full screen (Esc)' : 'Full screen'; size(); VER++; redraw(); }
    function isNative() { return document.fullscreenElement === ui || document.webkitFullscreenElement === ui; }
    fb.addEventListener('click', function () { var on = ui.classList.contains('at-full');
      if (on) { if (isNative()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else apply(false); return; }
      var rq = ui.requestFullscreen || ui.webkitRequestFullscreen; if (rq) { try { var pr = rq.call(ui); if (pr && pr.then) pr.then(null, function () { apply(true); }); } catch (x) { apply(true); } } else apply(true); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) { document.addEventListener(ev, function () { apply(isNative()); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ui.classList.contains('at-full') && !isNative()) apply(false); }); })();
  /* r24: on phones the card under the map stays short until it is opened, so the map stays in view */
  if (asideEl && asideEl.parentNode) { var sb = document.createElement('button'); sb.type = 'button'; sb.className = 'at-sheetbtn'; sb.setAttribute('aria-expanded', 'false'); sb.setAttribute('aria-controls', 'at-panel'); sb.textContent = 'Show the whole card'; asideEl.parentNode.insertBefore(sb, asideEl.nextSibling);
    sb.addEventListener('click', function () { var o = !asideEl.classList.contains('open'); asideEl.classList.toggle('open', o); sb.setAttribute('aria-expanded', String(o)); sb.textContent = o ? 'Show less' : 'Show the whole card'; }); }
  /* r24: ranking pins and a small interface for the world page (same origin): pins, highlight one, fit the view, switch layers on */
  var RANK = [], RFOC = '';
  function rankXY(p) { return [p.lon / D.s, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * p.lat * Math.PI / 180)) * 180 / Math.PI / D.s]; }
  function drawRank() {
    if (!RANK.length) return; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    RANK.slice().reverse().forEach(function (p) { var q = rankXY(p), x = sx(0, q[0]), y = sy(0, q[1]); if (x < -12 || x > W + 12 || y < -12 || y > MAIN[3] + 12) return; var f = p.id === RFOC;
      if (p.best) { ctx.beginPath(); ctx.arc(x, y, f ? 7 : 4.2, 0, 7); ctx.fillStyle = '#2dd4bf'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#0b1f3a'; ctx.stroke(); PHIT.push([x, y, 7, 'r', p]); return; }
      if (p.rank > 10 && !f) { ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fillStyle = '#f5c542'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#0b1f3a'; ctx.stroke(); PHIT.push([x, y, 7, 'r', p]); return; }
      var r = f ? 13 : 10.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 10); ctx.lineWidth = 2; ctx.strokeStyle = '#0b1f3a'; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - 10 - r, r, 0, 7); ctx.fillStyle = f ? '#ff6b5b' : '#f5c542'; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 2; ctx.strokeStyle = '#0b1f3a'; ctx.stroke();
      ctx.fillStyle = '#0b1f3a'; ctx.font = '800 ' + (p.rank > 9 ? 10.5 : 12) + 'px "Public Sans", system-ui, sans-serif'; ctx.fillText(String(p.rank), x, y - 10 - r + .5); ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fillStyle = '#0b1f3a'; ctx.fill(); PHIT.push([x, y - 10 - r, r + 2, 'r', p]); });
    ctx.restore();
  }
  if (WORLD) window.NZAtlas = {
    pins: function (list) { RANK = (list || []).filter(function (p) { return typeof p.lat === 'number' && typeof p.lon === 'number'; }); redraw(); return RANK.length; },
    count: function () { return RANK.length; },
    focus: function (id) { if (RFOC === id) return; RFOC = id || ''; redraw(); },
    fit: function () { var L = RANK.filter(function (p) { return !p.best; }); if (!L.length) L = RANK; if (!L.length) { cam = { z: 1, x: 0, y: 0 }; redraw(); return; } var o = groups[0], x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      L.forEach(function (p) { var q = rankXY(p), bx = o.ox + (q[0] - o.x0) * o.k, by = o.oy + (o.y1 - q[1]) * o.k; x0 = Math.min(x0, bx); x1 = Math.max(x1, bx); y0 = Math.min(y0, by); y1 = Math.max(y1, by); });
      var z = Math.min(ZMAX, 8, W / Math.max(60, (x1 - x0) * 1.35), MAIN[3] / Math.max(40, (y1 - y0) * 1.45)); if (z < 1.2) { cam = { z: 1, x: 0, y: 0 }; redraw(); return; } cam.z = z; cam.x = -((x0 + x1) / 2 - W / 2) * z; cam.y = -((y0 + y1) / 2 + 8 - MAIN[3] / 2) * z; clamp(); VER++; redraw(); },
    show: function (keys) { (keys || []).forEach(function (k) { if (k in SHOWP) { SHOWP[k] = true; var b = document.querySelector('.at-lc[data-poi="' + k + '"]'); if (b) b.setAttribute('aria-pressed', 'true'); } }); VER++; redraw(); },
    shown: function () { return Object.keys(SHOWP).filter(function (k) { return SHOWP[k]; }); }
  };
  /* r25 (owner: "in mobile view the atlas is unworkable"): on phones the atlas becomes a map app. The map stays in view
     (pinned under the site header) while one of three panels shows beneath it: Measure (measures, cross lens, legend),
     Layers (every overlay) or Details (overview, place, filter, compare). Held sideways, map and panel sit side by side.
     Every control stays reachable; nothing is removed. */
  function mobTop() { var hd = document.querySelector('.site-header'), cs = hd && getComputedStyle(hd); return hd && cs && (cs.position === 'fixed' || cs.position === 'sticky') ? Math.round(hd.getBoundingClientRect().height) : 0; }
  function setMT(k) { var ui = document.getElementById('at-ui'); if (!ui || !MOB) return; var same = ui.dataset.mt === k; ui.dataset.mt = k; var mt = ui.querySelector('.at-mt'); if (mt) mt.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.mt === k)); });
    // bring the top of the chosen panel up to just under the pinned map and tab row (never past the atlas)
    if (!VIEWREADY || !mt) return; var pnl = ui.querySelector(k === 'm' ? '.at-bar' : k === 'l' ? '.at-lp' : '.at-panel'); if (!pnl) return;
    var stickTop = parseFloat(getComputedStyle(mt).top) || 0, d = mt.getBoundingClientRect().top - stickTop, pr = pnl.getBoundingClientRect(); if (pr.top < mt.getBoundingClientRect().bottom - 2) d = pr.top - mt.getBoundingClientRect().bottom - 4 + (mt.getBoundingClientRect().top - stickTop);
    if (Math.abs(d) > 2) window.scrollBy({ top: d, behavior: reduce ? 'auto' : 'smooth' }); }
  (function () {
    var ui = document.getElementById('at-ui'), stage = cv.parentNode; if (!ui || EMBED || !window.matchMedia) return;
    var mq = matchMedia('(max-width: 700px), (max-height: 500px) and (orientation: landscape) and (max-width: 1000px)'), land = matchMedia('(orientation: landscape) and (max-height: 500px)');
    var mt = document.createElement('div'); mt.className = 'at-mt'; mt.setAttribute('role', 'tablist'); mt.setAttribute('aria-label', 'Atlas panels');
    mt.innerHTML = [['m', 'Measure'], ['l', 'Layers'], ['d', 'Details']].map(function (t) { return '<button type="button" role="tab" data-mt="' + t[0] + '" aria-selected="false">' + t[1] + '</button>'; }).join('');
    stage.parentNode.insertBefore(mt, stage.nextSibling);
    mt.addEventListener('click', function (e) { var b = e.target.closest('[data-mt]'); if (b) setMT(b.dataset.mt); });
    function apply() { var was = MOB; MOB = mq.matches; ui.classList.toggle('at-m', MOB); ui.classList.toggle('at-land', MOB && land.matches); if (MOB && !ui.dataset.mt) setMT('m'); ui.style.setProperty('--at-hh', mobTop() + 'px'); if (VIEWREADY) { size(); redraw(); } ui.style.setProperty('--at-sh', (MOB && !land.matches ? Math.round(cv.getBoundingClientRect().height) : 0) + 'px'); }
    MOBAPPLY = apply; apply(); if (mq.addEventListener) { mq.addEventListener('change', apply); land.addEventListener('change', apply); } else if (mq.addListener) { mq.addListener(apply); land.addListener(apply); }
  })();
  size(); readView(); applyFilter(); recolor(); legend(); requestAnimationFrame(draw); VIEWREADY = true;
  if (MOBAPPLY) MOBAPPLY();
  if (EMBED) { var post = function () { try { var u = document.getElementById('at-ui'); window.parent.postMessage({ nzAtlas: 'size', h: u ? Math.ceil(u.getBoundingClientRect().height) : 0 }, location.origin); } catch (x) {} }; if (window.ResizeObserver) new ResizeObserver(post).observe(document.getElementById('at-ui') || document.body); setTimeout(post, 50); try { window.parent.postMessage({ nzAtlas: 'ready' }, location.origin); } catch (x) {} }
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 20px "Bricolage"'), document.fonts.load('700 13px "Public Sans"')]).then(function () { redraw(); }, function () {});
}
})();
