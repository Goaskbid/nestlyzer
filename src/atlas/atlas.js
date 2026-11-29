/* r22: Nestlyzer atlas, a strategy map and an analyst's tool kit on real data. One renderer for the country atlases and the world map.
   Country atlases draw a fine mesh of about ten times as many cells as tiles: every cell belongs to one real place and shows that
   place's own figures (nothing is interpolated). Painted terrain with relief, shallow coastal water, towns at their real positions,
   region borders, city banners, lenses, a cross lens (two measures at once), a filter that dims every place outside your limits,
   a place dossier (figures, rank, catchment, look-alikes), a compare board and place search. No network requests: the data is in the page. */
(function () {
  var el = document.getElementById('at-data'), cv = document.getElementById('at-canvas'); if (!el || !cv) return;
  var D = JSON.parse(el.textContent), WORLD = D.mode === 'world', ctx = cv.getContext('2d'), tip = document.getElementById('at-tip'), leg = document.getElementById('at-legend');
  var asideEl = document.getElementById('at-panel'), mini = document.getElementById('at-mini'), mctx = mini && mini.getContext('2d'), panel = document.getElementById('at-region'), home = document.getElementById('at-home');
  var S3 = Math.sqrt(3), T = D.tiles, N = T.length, CI = {}, NI = D.ni || 17, GI = NI + 1, RI = NI + 2; D.cats.forEach(function (k, i) { CI[k] = 8 + i; });
  var TCOL = ['#E4D29A', '#9CC46C', '#4F8E52', '#AFA96E', '#8E8A84', '#EEF2F5', '#DDB86C', '#CDB977', '#2C7A45', '#4A7860', '#B9C6C1', '#93C4A2'];
  var TNAME = ['Coast', 'Farmland and meadows', 'Forest', 'Hills', 'Mountains', 'High peaks', 'Desert', 'Steppe', 'Jungle', 'Taiga', 'Tundra', 'Lakeland'];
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
  var ISC = new Uint8Array(M); for (var p2 = 0; p2 < NP; p2++) if (CEN[p2] >= 0) ISC[CEN[p2]] = 1;
  // edges, once: bit d set = no land neighbour (coast); RB = a different region; PB = a different place
  var CB = new Uint8Array(M), RB = new Uint8Array(M), PB = new Uint8Array(M), NB = new Int32Array(M * 6);
  for (var i2 = 0; i2 < M; i2++) for (var d2 = 0; d2 < 6; d2++) { var nb = KEYC[(CQ[i2] + DIRS[d2][0]) + ',' + (CR[i2] + DIRS[d2][1])]; NB[i2 * 6 + d2] = nb == null ? -1 : nb; if (nb == null) CB[i2] |= 1 << d2; else { if (PL[CPI[nb]][9] !== PL[CPI[i2]][9]) RB[i2] |= 1 << d2; if (CPI[nb] !== CPI[i2]) PB[i2] |= 1 << d2; } }
  // relief: light from the north-west, from the altitude step to the neighbours
  var SH = new Float32Array(M);
  for (var i3 = 0; i3 < M; i3++) { var a3 = PL[CPI[i3]][3] || 0, s3 = 0, n3 = 0; [2, 3].forEach(function (d) { var j = NB[i3 * 6 + d]; if (j >= 0) { s3 += (PL[CPI[j]][3] || 0) - a3; n3++; } }); [0, 5].forEach(function (d) { var j = NB[i3 * 6 + d]; if (j >= 0) { s3 -= (PL[CPI[j]][3] || 0) - a3; n3++; } }); SH[i3] = n3 ? Math.max(-0.22, Math.min(0.22, -s3 / n3 / 900)) : 0; }
  function hsh(i) { var h = (CQ[i] * 73856093) ^ (CR[i] * 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h >>> 0) % 10007) / 10007; }
  var W, H, dpr, FR = [], cam = { z: 1, x: 0, y: 0 }, MAIN, ZMAX = FINE ? 40 : 14;
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.parentNode.clientWidth;
    var m = groups[0], aspect = (m.y1 - m.y0) / (m.x1 - m.x0), strip = insets.length ? Math.round(Math.max(90, Math.min(150, W * 0.14))) : 0;
    H = W < 700 ? Math.round(Math.max(340, Math.min(W * aspect + strip + 20, window.innerHeight * 0.75))) : Math.round(Math.max(440, Math.min(W * aspect + strip + 20, window.innerHeight * 0.82, 940)));
    var side = asideEl && asideEl.getBoundingClientRect().left > cv.getBoundingClientRect().left + 40;   // panel beside the map: map and panel share one height
    if (side && !WORLD) H = Math.max(H, Math.round(Math.min(window.innerHeight * 0.8, 860)));
    if (asideEl) asideEl.style.maxHeight = side ? H + 'px' : '';
    var hm = H - strip; MAIN = [0, 0, W, hm];   // r22: the frame follows the map's shape, so the land is never adrift in empty sea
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
  function hexPath(c, cx, cy, rad) { for (var i = 0; i < 6; i++) { var a = Math.PI / 180 * (60 * i - 30), x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); }
  var VC = [], VS = []; for (var v0 = 0; v0 < 6; v0++) { var av = Math.PI / 180 * (60 * v0 - 30); VC.push(Math.cos(av)); VS.push(Math.sin(av)); }
  function hexStroke(c, cx, cy, rad, d) { var a = DIRS[d][2], b = DIRS[d][3]; c.moveTo(cx + rad * VC[a], cy + rad * VS[a]); c.lineTo(cx + rad * VC[b], cy + rad * VS[b]); }
  function hx(hex) { var A = parseInt(hex.slice(1), 16); return [A >> 16, (A >> 8) & 255, A & 255]; }
  function rgb(c, f) { return 'rgb(' + Math.min(255, Math.max(0, c[0] * f | 0)) + ',' + Math.min(255, Math.max(0, c[1] * f | 0)) + ',' + Math.min(255, Math.max(0, c[2] * f | 0)) + ')'; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rampc(cs, v) { v = Math.max(0, Math.min(1, v)); var f = v * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(f)); return mixc(hx(cs[i]), hx(cs[i + 1]), f - i); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  var densLog = PL.map(function (p) { return p[4] > 0 ? Math.log10(p[4]) : null; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
  var dLo = densLog[Math.floor(densLog.length * 0.03)] || 0, dHi = densLog[Math.floor(densLog.length * 0.97)] || 3;
  var NAT = {}; (D.nat || []).forEach(function (n) { var vs = (D.info || []).map(function (i) { return i && i.v[n[0]]; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; }); NAT[n[0]] = { lo: vs[0], hi: vs[vs.length - 1], rev: n[3] }; });
  function pcat(p, c) { var j = D.cats.indexOf(c); return j < 0 ? -1 : PL[p][12 + j]; }
  function pval(p, lay) {
    var r = PL[p];
    if (lay === 'people') return r[4] > 0 ? (Math.log10(r[4]) - dLo) / (dHi - dLo || 1) : null;
    if (lay === 'growth') return r[5] == null ? null : (Math.max(-10, Math.min(10, r[5])) + 10) / 20;
    if (NAT[lay]) { var inf = D.info[r[9]], v = inf && inf.v[lay], o = NAT[lay]; if (v == null) return null; var f = (v - o.lo) / ((o.hi - o.lo) || 1); return o.rev ? 1 - f : f; }
    var x = pcat(p, lay); return x >= 0 ? x / 100 : null;
  }
  // filter: lowest score per measure; a place outside any limit is dimmed
  var LIM = {}, PASS = new Uint8Array(NP).fill(1), nLim = 0;
  function applyFilter() { nLim = 0; var ks = Object.keys(LIM).filter(function (k) { return LIM[k] > 0; }); nLim = ks.length; for (var p = 0; p < NP; p++) { var ok = 1; for (var j = 0; j < ks.length; j++) { var v = pcat(p, ks[j]); if (!(v >= LIM[ks[j]])) { ok = 0; break; } } PASS[p] = ok; } }
  // patchwork: settled land is a quilt of fields, forests a mix of canopies (stable per cell)
  var FIELD = [[166, 201, 108], [196, 194, 112], [143, 190, 94], [181, 207, 122], [208, 194, 126], [156, 186, 96]], WOOD = [[79, 142, 82], [70, 128, 74], [88, 150, 88], [64, 120, 70]], TAIGA = [[74, 120, 96], [66, 110, 88], [82, 128, 100]];
  var COL = new Array(M);
  function recolor() {
    var tc = TCOL.map(hx);
    for (var i = 0; i < M; i++) {
      var p = CPI[i], r = PL[p], h = hsh(i), lit = 1 + SH[i], c;
      if (layer === 'terrain') { var base = r[2] === 1 ? FIELD[Math.floor(h * FIELD.length)] : r[2] === 2 ? WOOD[Math.floor(h * WOOD.length)] : r[2] === 9 ? TAIGA[Math.floor(h * TAIGA.length)] : r[2] === 0 && (r[6] === 'D' || r[6] === 'E') ? [176, 198, 150] : tc[r[2]], alt = r[3] || 0; c = alt > 600 && r[2] !== 5 ? mixc(base, [196, 188, 170], Math.min(0.35, (alt - 600) / 3000)) : base; lit *= 0.93 + Math.round(h * 4) * 0.035; }
      else if (cross && D.cats.indexOf(layer) >= 0) { var a = pcat(p, layer), b = pcat(p, cross); c = a >= 0 && b >= 0 ? hx(BIV[Math.min(2, Math.floor(b / 33.4)) * 3 + Math.min(2, Math.floor(a / 33.4))]) : [120, 132, 144]; }
      else { var v = pval(p, layer); c = v == null ? [120, 132, 144] : rampc(layer === 'growth' ? DIV : RAMP, v); lit *= 0.97 + Math.round(h * 2) * 0.03; }
      if (nLim && !PASS[p]) c = mixc(c, [18, 28, 40], 0.72);
      COL[i] = rgb(c, Math.round(lit * 40) / 40);
    }
  }
  function visibleCell(i, g, x, y, rad) { return x > -rad * 2 && x < W + rad * 2 && y > -rad * 2 && y < H + rad * 2 && (g || y < MAIN[3] + rad); }
  var SXC = new Float32Array(M), SYC = new Float32Array(M), SRC = new Float32Array(M), VIS = new Uint8Array(M);
  function project() { var k0 = sk(0) * F, ki = {}; insets.forEach(function (g) { ki[g] = sk(g) * F; }); for (var i = 0; i < M; i++) { var g = CG[i]; SXC[i] = sx(g, CX[i]); SYC[i] = sy(g, CY[i]); SRC[i] = g ? ki[g] : k0; VIS[i] = visibleCell(i, g, SXC[i], SYC[i], SRC[i]) ? 1 : 0; } }
  function draw(now) {
    var prog = 1; if (!reduce) { if (start == null) start = now; prog = Math.min(1, (now - start) / 1000); }
    ctx.clearRect(0, 0, W, H); project();
    FR.forEach(function (b) { rr(ctx, b[0], b[1], b[2], b[3], 12); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fill(); ctx.strokeStyle = 'rgba(232,181,58,.45)'; ctx.lineWidth = 1; ctx.stroke(); });
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, MAIN[3]); FR.forEach(function (b) { ctx.rect(b[0], b[1], b[2], b[3]); }); ctx.clip();
    ctx.globalAlpha = prog;
    var i, rad0 = sk(0) * F;
    // shallow water along every coast: a wide pale band, then a thin bright line of surf
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    [0].concat(insets).forEach(function (g) { var rg = sk(g) * F; [[3.2, 'rgba(126,196,224,.16)'], [1.7, 'rgba(150,214,236,.26)']].forEach(function (b) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || !CB[i] || CG[i] !== g) continue; for (var d = 0; d < 6; d++) if (CB[i] & (1 << d)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d); } ctx.lineWidth = Math.max(2, Math.min(40, rg * b[0])); ctx.strokeStyle = b[1]; ctx.stroke(); }); });
    // land: one path per colour
    var byC = {}; for (i = 0; i < M; i++) { if (!VIS[i]) continue; (byC[COL[i]] || (byC[COL[i]] = [])).push(i); }
    var grow = 1.02; Object.keys(byC).forEach(function (c) { ctx.beginPath(); byC[c].forEach(function (j) { hexPath(ctx, SXC[j], SYC[j], SRC[j] * grow); }); ctx.fillStyle = c; ctx.fill(); });
    // place outlines once the cells are large enough, region borders, coast
    if (rad0 > 4.5 && FINE) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || !PB[i]) continue; for (var d1 = 0; d1 < 3; d1++) if (PB[i] & (1 << d1)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d1); } ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(20,30,24,.16)'; ctx.stroke(); }
    ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || !RB[i]) continue; for (var d3 = 0; d3 < 3; d3++) if (RB[i] & (1 << d3)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d3); } ctx.setLineDash([5, 4]); ctx.lineWidth = rad0 > 3 ? 1.4 : 1; ctx.strokeStyle = 'rgba(255,248,226,.62)'; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || !CB[i]) continue; for (var d4 = 0; d4 < 6; d4++) if (CB[i] & (1 << d4)) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d4); } ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(14,38,58,.7)'; ctx.stroke();
    if (sel >= 0) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || PL[CPI[i]][9] !== sel) continue; for (var d5 = 0; d5 < 6; d5++) { var j5 = NB[i * 6 + d5]; if (j5 < 0 || PL[CPI[j5]][9] !== sel) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d5); } } ctx.setLineDash([6, 4]); ctx.lineWidth = 2.6; ctx.strokeStyle = '#f3cf68'; ctx.stroke(); ctx.setLineDash([]); }
    if (selP >= 0) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || CPI[i] !== selP) continue; for (var d6 = 0; d6 < 6; d6++) { var j6 = NB[i * 6 + d6]; if (j6 < 0 || CPI[j6] !== selP) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d6); } } ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(232,181,58,.9)'; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0; }
    PIN.forEach(function (p, k) { var c = CEN[p]; if (c < 0 || !VIS[c]) return; ctx.beginPath(); ctx.arc(SXC[c], SYC[c] - 14, 9, 0, 7); ctx.fillStyle = PINC[k]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0c1c2c'; ctx.stroke(); ctx.fillStyle = '#0c1c2c'; ctx.font = '700 11px "Public Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k + 1), SXC[c], SYC[c] - 14); ctx.textAlign = 'start'; });
    // relief and settlements
    if (rad0 > 6.5 && layer === 'terrain') for (i = 0; i < M; i++) if (VIS[i] && !CG[i]) { ctx.globalAlpha = nLim && !PASS[CPI[i]] ? 0.3 : prog; glyph(i, SXC[i], SYC[i], SRC[i]); } ctx.globalAlpha = prog;
    if (rad0 > 4 && layer !== 'terrain') for (i = 0; i < M; i++) if (VIS[i] && ISC[i] && !CG[i] && PL[CPI[i]][1] > 2000) { ctx.beginPath(); ctx.arc(SXC[i], SYC[i], Math.min(5, 1.2 + Math.log10(PL[CPI[i]][1]) * 0.6), 0, 7); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(12,28,44,.8)'; ctx.stroke(); }
    if (hover >= 0 && VIS[hover]) { ctx.beginPath(); for (i = 0; i < M; i++) { if (!VIS[i] || CPI[i] !== CPI[hover]) continue; for (var d7 = 0; d7 < 6; d7++) { var j7 = NB[i * 6 + d7]; if (j7 < 0 || CPI[j7] !== CPI[hover]) hexStroke(ctx, SXC[i], SYC[i], SRC[i], d7); } } ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore();
    // a soft vignette, like the edge of a map table
    var vg = ctx.createRadialGradient(W / 2, MAIN[3] / 2, Math.min(W, MAIN[3]) * 0.45, W / 2, MAIN[3] / 2, Math.hypot(W, MAIN[3]) * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,12,22,.38)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, MAIN[3]);
    if (prog >= 0.5) { bannerBoxes(); placeNames(); labels(); banners(Math.min(1, (prog - 0.5) / 0.5)); }
    if (prog >= 1 && GAME.marks) GAME.marks();
    drawMini();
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
  function glyph(i, x, y, r) {
    var p = PL[CPI[i]], t = p[2], kg = p[6], h = hsh(i), h2 = (h * 7.31) % 1, h3 = (h * 13.7) % 1, alt = p[3] || 0;
    ctx.save(); ctx.lineCap = 'round';
    function shadow(px, py, w) { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(px + w * .25, py + w * .1, w * .55, w * .2, 0, 0, 7); ctx.fill(); }
    function conifer(px, py, s, col) { shadow(px, py + s * .45, s); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * .5, py); ctx.lineTo(px + s * .3, py); ctx.lineTo(px + s * .6, py + s * .45); ctx.lineTo(px - s * .6, py + s * .45); ctx.lineTo(px - s * .3, py); ctx.lineTo(px - s * .5, py); ctx.fill(); }
    function broad(px, py, s, col) { shadow(px, py + s * .5, s); ctx.fillStyle = '#6b4f32'; ctx.fillRect(px - s * .07, py, s * .14, s * .5); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py - s * .15, s * .45, 0, 7); ctx.arc(px - s * .28, py + s * .05, s * .32, 0, 7); ctx.arc(px + s * .28, py + s * .05, s * .32, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(px - s * .12, py - s * .3, s * .18, 0, 7); ctx.fill(); }
    function palm(px, py, s) { ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = Math.max(1, s * .1); ctx.beginPath(); ctx.moveTo(px, py + s * .5); ctx.quadraticCurveTo(px + s * .15, py, px + s * .05, py - s * .45); ctx.stroke(); ctx.strokeStyle = '#2f8a46'; ctx.lineWidth = Math.max(1, s * .12); for (var k = 0; k < 5; k++) { var a = -Math.PI / 2 + (k - 2) * 0.7; ctx.beginPath(); ctx.moveTo(px + s * .05, py - s * .45); ctx.quadraticCurveTo(px + s * .05 + Math.cos(a) * s * .35, py - s * .7, px + s * .05 + Math.cos(a) * s * .6, py - s * .45 + Math.abs(Math.sin(a)) * s * .1 + s * .15); ctx.stroke(); } }
    function peak(px, py, s, col, snow) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px - s, py + s * .6); ctx.lineTo(px - s * .1, py - s); ctx.lineTo(px + s, py + s * .6); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.moveTo(px - s * .1, py - s); ctx.lineTo(px + s, py + s * .6); ctx.lineTo(px + s * .1, py + s * .6); ctx.fill(); if (snow) { ctx.fillStyle = '#fbfdff'; ctx.beginPath(); ctx.moveTo(px - s * .1, py - s); ctx.lineTo(px - s * .42, py - s * .42); ctx.lineTo(px - s * .2, py - s * .5); ctx.lineTo(px, py - s * .38); ctx.lineTo(px + s * .28, py - s * .5); ctx.fill(); } }
    function house(px, py, s, wall, roof) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(px - s * .3, py + s * .05, s * .9, s * .2); ctx.fillStyle = wall; ctx.fillRect(px - s * .45, py - s * .45, s * .9, s * .55); ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(px - s * .55, py - s * .42); ctx.lineTo(px, py - s * .85); ctx.lineTo(px + s * .55, py - s * .42); ctx.fill(); }
    function tower(px, py, w, hh, col) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(px - w / 2 + 2, py - 1, w + hh * .25, 3); ctx.fillStyle = col; ctx.fillRect(px - w / 2, py - hh, w, hh); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(px + w * .15, py - hh, w * .35, hh); ctx.fillStyle = 'rgba(255,236,170,.85)'; for (var yy = py - hh + 3; yy < py - 3; yy += 4) for (var xx = px - w / 2 + 2; xx < px + w / 2 - 2; xx += 3) if (((xx * 7 + yy * 3) | 0) % 5) ctx.fillRect(xx, yy, 1.2, 1.6); }
    var dense = p[4] || 0, cold = kg === 'D' || kg === 'E' || alt > 900, hot = kg === 'A';
    var dx = (h - .5) * r * .35, dy = (h2 - .5) * r * .3, s = r;
    if (t === 4 || t === 5) { peak(x - s * .18 + dx * .3, y + s * .08, s * (.4 + h3 * .1), t === 5 ? '#a8b2bb' : '#7b766e', t === 5 || alt > 1800); if (h > .35) peak(x + s * .28, y + s * .2, s * .3, t === 5 ? '#c0c9d0' : '#8f897f', t === 5); }
    else if (t === 3) { ctx.fillStyle = h > .5 ? '#93965c' : '#8a8f55'; [[-.26, .18, .3], [.2, .1, .34], [.0, .34, .22]].slice(0, 2 + (h3 > .5)).forEach(function (q) { ctx.beginPath(); ctx.ellipse(x + q[0] * s + dx * .3, y + q[1] * s, q[2] * s, q[2] * s * .62, 0, Math.PI, 0); ctx.fill(); }); if (h2 > .6) broad(x + s * .28, y - s * .2, s * .2, '#4f7f45'); }
    else if (t === 2 || t === 8 || t === 9) { var nT = s > 18 ? 5 : 3, spots = [[-.32, .16], [.02, -.18], [.3, .12], [-.06, .34], [.26, -.34]]; for (var k = 0; k < nT; k++) { var px = x + spots[(k + Math.floor(h * 5)) % 5][0] * s, py = y + spots[(k + Math.floor(h * 5)) % 5][1] * s, sz = s * (.2 + ((h * (k + 3)) % 1) * .08); if (hot || t === 8) palm(px, py, sz * 1.1); else if (cold || t === 9) conifer(px, py, sz, k % 2 ? '#2c5a42' : '#356a49'); else broad(px, py, sz, k % 2 ? '#3f7a3f' : '#4d8a43'); } }
    else if (t === 1) {
      if (dense > 60 && h > .25) { ctx.save(); ctx.translate(x + dx * .4, y + dy * .4); ctx.rotate((h3 - .5) * 1.2); var cols = ['#d9c77a', '#a9c66a', '#c9b05e', '#8fbf5a']; for (var f2 = 0; f2 < 2; f2++) { ctx.fillStyle = cols[(f2 + Math.floor(h * 4)) % 4]; ctx.fillRect(-s * .42 + f2 * s * .44, -s * .2, s * .4, s * .34); ctx.strokeStyle = 'rgba(90,110,50,.35)'; ctx.lineWidth = 0.8; for (var ln = 1; ln < 4; ln++) { ctx.beginPath(); ctx.moveTo(-s * .42 + f2 * s * .44, -s * .2 + ln * s * .085); ctx.lineTo(-s * .02 + f2 * s * .44, -s * .2 + ln * s * .085); ctx.stroke(); } } ctx.restore(); }
      else { ctx.strokeStyle = 'rgba(52,100,40,.5)'; ctx.lineWidth = Math.max(1, s * .05); [[-.25, .1], [.15, -.12], [.22, .26]].forEach(function (q) { var px = x + q[0] * s + dx * .3, py = y + q[1] * s; ctx.beginPath(); ctx.moveTo(px - s * .06, py); ctx.lineTo(px - s * .1, py - s * .13); ctx.moveTo(px, py); ctx.lineTo(px, py - s * .16); ctx.moveTo(px + s * .06, py); ctx.lineTo(px + s * .1, py - s * .13); ctx.stroke(); }); if (h2 > .55) (cold ? conifer : broad)(x + s * .3, y - s * .25, s * .2, '#477f42'); }
    }
    else if (t === 0) { ctx.strokeStyle = 'rgba(60,120,160,.55)'; ctx.lineWidth = Math.max(1, s * .06); for (var w2 = 0; w2 < 2; w2++) { var yy = y + (w2 ? s * .25 : -s * .05) + dy * .2; ctx.beginPath(); ctx.moveTo(x - s * .4, yy); ctx.quadraticCurveTo(x - s * .2, yy - s * .12, x, yy); ctx.quadraticCurveTo(x + s * .2, yy + s * .12, x + s * .4, yy); ctx.stroke(); } }
    else if (t === 6 || t === 7) { ctx.strokeStyle = t === 6 ? 'rgba(160,112,48,.6)' : 'rgba(128,120,60,.5)'; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x - s * .1 + dx * .3, y + s * .35, s * .35, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.beginPath(); ctx.arc(x + s * .25, y + s * .05, s * .25, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    else if (t === 10) { ctx.fillStyle = 'rgba(255,255,255,.6)'; [[-.2, .1], [.2, -.1], [.05, .25]].forEach(function (q) { ctx.beginPath(); ctx.arc(x + q[0] * s, y + q[1] * s, s * .06, 0, 7); ctx.fill(); }); }
    else if (t === 11) { ctx.fillStyle = '#5a9cc4'; ctx.beginPath(); ctx.ellipse(x + dx * .3, y + s * .05, s * .34, s * .19, (h - .5) * .6, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.stroke(); }
    if (ISC[i]) {   // the town of this place, sized by residents and density
      var pop = p[1] || 0, lg = Math.log10(Math.max(1, pop));
      if (pop > 150000 || dense > 2500) { var nB = Math.min(9, 3 + Math.round(lg - 4) * 2); for (var b = 0; b < nB; b++) { var a = b * 2.39 + h * 6, rr2 = s * (.08 + .045 * b), bx = x + Math.cos(a) * rr2, by = y + s * .2 + Math.sin(a) * rr2 * .55; tower(bx, by, s * .11, s * (.22 + ((b * 5 + Math.round(h * 9)) % 4) * .09), b % 3 ? '#d8d3c8' : '#b9c3cc'); } }
      else if (pop > 8000) { for (var b2 = 0; b2 < 4; b2++) house(x + (b2 % 2 ? .18 : -.2) * s + (b2 > 1 ? .06 : 0) * s, y + (b2 > 1 ? .24 : 0) * s, s * .3, '#efe6d3', b2 % 2 ? '#b4573e' : '#9c4a35'); }
      else if (pop > 800) { house(x - s * .12, y + s * .05, s * .3, '#efe6d3', '#b4573e'); house(x + s * .18, y + s * .18, s * .26, '#e8dcc4', '#8f4534'); }
      else house(x, y + s * .08, s * .26, '#efe6d3', '#a8523b');
    }
    ctx.restore();
  }
  function drawMini() {
    if (!mctx || !mini.offsetParent) return; var w = 170, h = 110, o = groups[0], k = Math.min(w / (o.x1 - o.x0), h / (o.y1 - o.y0)), ox = (w - (o.x1 - o.x0) * k) / 2, oy = (h - (o.y1 - o.y0) * k) / 2;
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0); mctx.clearRect(0, 0, w, h);
    for (var i = 0; i < N; i++) { if (G[i]) continue; mctx.fillStyle = TCOL[T[i][4]]; mctx.fillRect(ox + (X[i] - o.x0) * k - k * .9, oy + (o.y1 - Y[i]) * k - k * .9, k * 1.8 + .5, k * 1.8 + .5); }
    var a = unproject(0, 0), b = unproject(W, MAIN[3]); mctx.strokeStyle = '#E8B53A'; mctx.lineWidth = 1.5; mctx.strokeRect(ox + (a[0] - o.x0) * k, oy + (o.y1 - a[1]) * k, (b[0] - a[0]) * k, (a[1] - b[1]) * k);
    mini._map = function (mx, my) { return [(mx - ox) / k + o.x0, o.y1 - (my - oy) / k]; };
  }
  function lname(k) { var L = D.layers.filter(function (l) { return l[0] === k; })[0]; return L ? L[1] : (CAT[k] || k); }
  function legend() {
    var L = D.layers.filter(function (l) { return l[0] === layer; })[0] || [layer, lname(layer), ''];
    if (layer === 'terrain') { var cnt = {}; for (var i = 0; i < M; i++) { var t = PL[CPI[i]][2]; cnt[t] = (cnt[t] || 0) + 1; } leg.innerHTML = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (c) { return '<span class="sw"><i style="background:' + TCOL[c] + ';box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)"></i>' + TNAME[c] + '</span>'; }).join(''); return; }
    if (cross && D.cats.indexOf(layer) >= 0) { leg.innerHTML = '<span class="biv" role="img" aria-label="Cross lens: ' + esc(lname(layer)) + ' across, ' + esc(lname(cross)) + ' up">' + [2, 1, 0].map(function (rw) { return [0, 1, 2].map(function (cl) { return '<i style="background:' + BIV[rw * 3 + cl] + '"></i>'; }).join(''); }).join('') + '</span><span><b>' + esc(lname(layer)) + '</b> grows to the right, <b>' + esc(lname(cross)) + '</b> grows upwards; dark = strong in both</span>'; return; }
    var c = layer === 'growth' ? DIV : RAMP, lo, hi;
    if (layer === 'people') { lo = Math.round(Math.pow(10, dLo)) + ' per km²'; hi = Math.round(Math.pow(10, dHi)).toLocaleString('en-GB') + ' per km²'; }
    else if (layer === 'growth') { lo = '−10% or less'; hi = '+10% or more'; }
    else if (NAT[layer]) { var o = NAT[layer]; lo = (o.rev ? o.hi : o.lo).toLocaleString('en-GB', { maximumFractionDigits: 1 }); hi = (o.rev ? o.lo : o.hi).toLocaleString('en-GB', { maximumFractionDigits: 1 }); }
    else { lo = '0, weakest'; hi = '100, strongest'; }
    leg.innerHTML = '<b>' + L[1] + '</b><span>' + L[2] + '</span><span>' + lo + '</span><span class="ramp">' + c.map(function (x) { return '<i style="background:' + x + '"></i>'; }).join('') + '</span><span>' + hi + '</span><span class="sw"><i style="background:#78848f"></i>no figure</span>';
  }
  function at(px, py) {
    for (var j = FR.length - 1; j >= 0; j--) { var b = FR[j]; if (px >= b[0] && px <= b[0] + b[2] && py >= b[1] && py <= b[1] + b[3]) { var best = -1, bd = Infinity; for (var i = 0; i < M; i++) { if (CG[i] !== insets[j]) continue; var d = Math.hypot(SXC[i] - px, SYC[i] - py); if (d < bd) { bd = d; best = i; } } return best >= 0 && bd <= SRC[best] * 1.1 ? best : -1; } }
    if (py > MAIN[3]) return -1; var u = unproject(px, py), x = u[0] / F, y = u[1] / F, q = (S3 / 3 * x - y / 3), r = 2 / 3 * y, cx = q, cz = r, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz), dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry; var k = KEYC[rx + ',' + rz]; return k == null || CG[k] ? -1 : k;
  }
  function fmtN(v, d) { return v.toLocaleString('en-GB', { maximumFractionDigits: d || 0 }); }
  function tipFor(i, px, py) {
    if (i < 0) { tip.hidden = true; return; }
    var p = CPI[i], r = PL[p], v;
    if (layer === 'terrain') v = TNAME[r[2]] + (r[3] ? ', about ' + fmtN(r[3]) + ' m' : '');
    else if (layer === 'people') v = r[4] > 0 ? fmtN(r[4]) + ' residents per km²' : 'no area figure';
    else if (layer === 'growth') v = r[5] == null ? 'no figure' : (r[5] > 0 ? '+' : '') + r[5] + '% in about five years';
    else if (NAT[layer]) { var inf = D.info[r[9]], x = inf && inf.v[layer]; v = lname(layer) + ': ' + (x == null ? 'no figure' : fmtN(x, 1)); }
    else { var a = pcat(p, layer); v = lname(layer) + ': ' + (a >= 0 ? a + ' of 100' : 'no figure'); if (cross) { var b = pcat(p, cross); v += ' · ' + lname(cross) + ': ' + (b >= 0 ? b : 'no figure'); } }
    tip.textContent = ''; var b0 = document.createElement('b'); b0.textContent = r[0] + (!FINE && T[p] && T[p][3] > 1 ? ' and ' + (T[p][3] - 1) + ' more' : ''); tip.appendChild(b0);
    var rn = REG[r[9]]; tip.appendChild(document.createTextNode((rn ? rn.name + ' · ' : '') + fmtN(r[1]) + ' residents')); tip.appendChild(document.createElement('br')); tip.appendChild(document.createTextNode(v));
    if (nLim && !PASS[p]) { tip.appendChild(document.createElement('br')); tip.appendChild(document.createTextNode('Outside your filter')); }
    tip.hidden = false; var x2 = px + 14; if (x2 + 260 > W) x2 = px - 270; tip.style.left = Math.max(4, x2) + 'px'; tip.style.top = Math.min(py + 14, H - 90) + 'px';
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* tool kit: tabs in the side panel (Overview, Place, Filter, Compare), place search, cross lens */
  var TABS = FINE ? [['home', 'Overview'], ['region', 'Place'], ['filter', 'Filter'], ['cmp', 'Compare']] : [['home', 'Overview'], ['region', 'Country']];
  var tabBar = document.createElement('div'); tabBar.className = 'at-tabs'; tabBar.setAttribute('role', 'tablist'); tabBar.setAttribute('aria-label', 'Tools');
  TABS.forEach(function (t, k) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = t[0]; b.textContent = t[1]; b.setAttribute('aria-selected', String(!k)); tabBar.appendChild(b); });
  if (asideEl) { asideEl.insertBefore(tabBar, home); ['filter', 'cmp'].forEach(function (k) { if (!FINE) return; var d = document.createElement('div'); d.id = 'at-' + k; d.hidden = true; asideEl.appendChild(d); }); }
  function showTab(k) { TABS.forEach(function (t) { var n = document.getElementById('at-' + t[0]); if (n) n.hidden = t[0] !== k; }); tabBar.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === k)); }); if (k === 'filter') filterUI(); if (k === 'cmp') cmpUI(); if (k === 'region' && panel && !panel.innerHTML) panel.innerHTML = '<p class="small">Tap any cell on the map to open its ' + (WORLD ? 'country' : 'place') + ' here.</p>'; }
  tabBar.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  // place search
  if (FINE) { var top = document.querySelector('.at-top'), sw = document.createElement('div'); sw.className = 'at-search'; sw.innerHTML = '<input type="search" id="at-q" placeholder="Find a place" aria-label="Find a place on the map" autocomplete="off"><ul id="at-sug" role="listbox" hidden></ul>'; if (top) top.appendChild(sw);
    var qi = document.getElementById('at-q'), sug = document.getElementById('at-sug'), NAMES = PL.map(function (r, p) { return [r[0].toLowerCase(), p]; });
    qi.addEventListener('input', function () { var q = qi.value.trim().toLowerCase(); if (q.length < 2) { sug.hidden = true; return; } var hits = NAMES.filter(function (n) { return n[0].indexOf(q) === 0; }).concat(NAMES.filter(function (n) { return n[0].indexOf(q) > 0; })).slice(0, 8);
      sug.innerHTML = hits.map(function (n) { var r = PL[n[1]], R = REG[r[9]]; return '<li role="option"><button type="button" data-p="' + n[1] + '">' + esc(r[0]) + '<small>' + esc(R ? R.name : '') + ' · ' + fmtPop(r[1]) + '</small></button></li>'; }).join('') || '<li class="none">No place of that name here</li>'; sug.hidden = false; });
    sug.addEventListener('click', function (e) { var b = e.target.closest('[data-p]'); if (!b) return; sug.hidden = true; qi.value = PL[+b.dataset.p][0]; flyTo(+b.dataset.p); openPlace(+b.dataset.p); });
    qi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = sug.querySelector('[data-p]'); if (b) b.click(); } if (e.key === 'Escape') sug.hidden = true; });
    document.addEventListener('click', function (e) { if (!sw.contains(e.target)) sug.hidden = true; });
    // cross lens
    var bar = document.querySelector('.at-bar'), xs2 = document.createElement('label'); xs2.className = 'at-x'; xs2.innerHTML = 'Cross with <select id="at-xs"><option value="">no second measure</option>' + D.cats.filter(function (c) { return D.layers.some(function (l) { return l[0] === c; }); }).map(function (c) { return '<option value="' + c + '">' + esc(lname(c)) + '</option>'; }).join('') + '</select>'; if (bar) bar.insertBefore(xs2, leg);
    document.getElementById('at-xs').addEventListener('change', function (e) { cross = e.target.value; if (cross && D.cats.indexOf(layer) < 0) { var f = D.layers.filter(function (l) { return D.cats.indexOf(l[0]) >= 0 && l[0] !== cross; })[0]; if (f) setLayer(f[0]); } recolor(); legend(); redraw(); });
  }
  function flyTo(p) { var c = CEN[p]; if (c < 0 || CG[c]) return; var o = groups[0], bx = o.ox + (CX[c] - o.x0) * o.k, by = o.oy + (o.y1 - CY[c]) * o.k; cam.z = Math.max(cam.z, Math.min(ZMAX, 6 / (sk(0) / cam.z * F) * 1.4 + 1)); cam.z = Math.min(ZMAX, Math.max(cam.z, 4)); cam.x = -(bx - W / 2) * cam.z; cam.y = -(by - MAIN[3] / 2) * cam.z; clamp(); redraw(); }
  function rankOf(p, c) { var v = pcat(p, c); if (v < 0) return null; var above = 0, n = 0; for (var q = 0; q < NP; q++) { var w = pcat(q, c); if (w < 0) continue; n++; if (w > v) above++; } return [above + 1, n]; }
  function kmTo(p, q) { return Math.hypot(PL[p][7] - PL[q][7], PL[p][8] - PL[q][8]) * D.s * 111.2; }
  function openPlace(p) {
    if (!panel) return; selP = p; var r = PL[p], R = REG[r[9]], h = '<p class="at-pk">' + esc(R ? R.name : D.name) + '</p><h2>' + (r[11] ? '<a href="' + esc(String(r[11]).charAt(0) === '/' ? r[11] : '/places/' + D.cc.toLowerCase() + '/' + encodeURIComponent(r[11]) + '/') + '">' + esc(r[0]) + '</a>' : esc(r[0])) + '</h2>';
    h += '<div class="at-facts"><div><b>' + fmtN(r[1]) + '</b><span>residents</span></div>' + (r[4] > 0 ? '<div><b>' + fmtN(r[4]) + '</b><span>per km²</span></div>' : '') + (r[3] != null ? '<div><b>' + fmtN(r[3]) + ' m</b><span>altitude</span></div>' : '') + (r[5] != null ? '<div><b>' + (r[5] > 0 ? '+' : '') + r[5] + '%</b><span>5-year change</span></div>' : '') + '<div><b>' + TNAME[r[2]] + '</b><span>terrain</span></div></div>';
    var rows = D.cats.map(function (c) { var v = pcat(p, c); if (v < 0) return ''; var rk = rankOf(p, c); return '<li><span>' + esc(CAT[c] || c) + '</span><i><em style="width:' + v + '%"></em></i><b>' + v + '</b><small>#' + fmtN(rk[0]) + ' of ' + fmtN(rk[1]) + '</small></li>'; }).join('');
    if (rows) h += '<h3>Scores within ' + esc(D.name) + '</h3><ul class="at-bars">' + rows + '</ul>';
    var rings = [10, 25, 50].map(function (km) { var s = 0, n = 0; for (var q = 0; q < NP; q++) if (kmTo(p, q) <= km) { s += PL[q][1]; n++; } return '<div><b>' + fmtPop(s) + '</b><span>within ' + km + ' km</span><small>' + n + ' places</small></div>'; }).join('');
    h += '<h3>Catchment</h3><div class="at-facts">' + rings + '</div>';
    var vec = D.cats.map(function (c) { return pcat(p, c); }), sim = [];
    for (var q = 0; q < NP; q++) { if (q === p) continue; var s2 = 0, n2 = 0; D.cats.forEach(function (c, j) { var w = pcat(q, c); if (w >= 0 && vec[j] >= 0) { s2 += (w - vec[j]) * (w - vec[j]); n2++; } }); if (n2 >= Math.max(3, vec.filter(function (x) { return x >= 0; }).length - 2)) sim.push([Math.sqrt(s2 / n2), q]); }
    sim.sort(function (a, b) { return a[0] - b[0]; });
    if (sim.length) h += '<h3>Places most like it</h3><ul class="at-rl">' + sim.slice(0, 5).map(function (x) { var o = PL[x[1]]; return '<li><button type="button" class="at-go" data-p="' + x[1] + '">' + esc(o[0]) + '</button><small>' + fmtN(Math.round(kmTo(p, x[1]))) + ' km away · ' + fmtPop(o[1]) + '</small></li>'; }).join('') + '</ul>';
    h += '<div class="at-acts"><button type="button" class="at-btn" data-pin="' + p + '">' + (PIN.indexOf(p) >= 0 ? 'Pinned to compare' : 'Pin to compare') + '</button>' + (R ? '<button type="button" class="at-btn ghost" data-reg="' + r[9] + '">Region overview</button>' : '') + '</div>';
    h += '<p class="small">Each cell shows the figures of the one place it lies in. Scores compare places within ' + esc(D.name) + ' (0 to 100).</p>';
    panel.innerHTML = h; showTab('region'); redraw();
  }
  function openRegion(ri) {
    if (!panel || ri < 0 || !REG[ri]) return; sel = ri; var R = REG[ri], h = '<p class="at-pk">' + (WORLD ? 'Country' : 'Region') + '</p><h2>' + esc(R.name) + '</h2>';
    h += '<p class="small">' + fmtN(R.pop) + ' people in ' + fmtN(R.n) + ' places</p>';
    if (WORLD) {
      var inf = D.info[ri]; h += '<h3>National figures</h3><div class="at-yg">' + (D.nat || []).map(function (n) { var x = inf && inf.v[n[0]]; return x == null ? '' : '<div><b>' + fmtN(x, 1) + '</b><span>' + esc(n[1]) + '</span></div>'; }).join('') + '</div>';
      if (inf) h += '<p><a class="at-btn" href="' + inf.href + '">Open the atlas of ' + esc(R.name) + '</a></p>';
    } else {
      var rows = D.cats.filter(function (c) { return R.cs[c] && R.cs[c][1]; }).map(function (c) { var v = R.cs[c][0] / R.cs[c][1], rk = 1 + REG.filter(function (Q) { return Q.cs[c] && Q.cs[c][1] && Q.cs[c][0] / Q.cs[c][1] > v; }).length, tot = REG.filter(function (Q) { return Q.cs[c] && Q.cs[c][1]; }).length; return '<div><b>' + Math.round(v) + '</b><span>' + esc(CAT[c] || c) + '</span><small>#' + rk + ' of ' + tot + '</small></div>'; });
      h += '<h3>Yields · rank among regions</h3><div class="at-yg">' + rows.join('') + '</div>';
      var ps = []; for (var p = 0; p < NP; p++) if (PL[p][9] === ri) ps.push(p); ps.sort(function (a, b) { return PL[b][1] - PL[a][1]; });
      if (ps.length) h += '<h3>Biggest places</h3><ul class="at-rl">' + ps.slice(0, 8).map(function (q) { return '<li><button type="button" class="at-go" data-p="' + q + '">' + esc(PL[q][0]) + '</button><small>' + fmtPop(PL[q][1]) + '</small></li>'; }).join('') + '</ul>';
      h += '<p class="small">A region shows the average of its places, weighted by residents.</p>';
    }
    panel.innerHTML = h; showTab('region'); redraw();
  }
  if (panel) panel.addEventListener('click', function (e) { var g = e.target.closest('.at-go'); if (g) { flyTo(+g.dataset.p); openPlace(+g.dataset.p); return; } var pn = e.target.closest('[data-pin]'); if (pn) { togglePin(+pn.dataset.pin); openPlace(+pn.dataset.pin); return; } var rg = e.target.closest('[data-reg]'); if (rg) { selP = -1; openRegion(+rg.dataset.reg); } });
  // filter
  function filterUI() {
    var box = document.getElementById('at-filter'); if (!box) return; var cs = D.cats.filter(function (c) { return D.layers.some(function (l) { return l[0] === c; }); });
    var n = 0, pop = 0, tp = 0; for (var p = 0; p < NP; p++) { tp += PL[p][1]; if (PASS[p]) { n++; pop += PL[p][1]; } }
    var top = []; for (var q = 0; q < NP; q++) if (PASS[q]) { var s = 0, k = 0; cs.forEach(function (c) { var v = pcat(q, c); if (v >= 0 && (!nLim || LIM[c] > 0)) { s += v; k++; } }); if (k) top.push([s / k, q]); } top.sort(function (a, b) { return b[0] - a[0]; });
    box.innerHTML = '<p class="at-pk">Filter</p><h2>Set your limits</h2><p class="small">Every place below a limit is dimmed on the map. Scores compare places within ' + esc(D.name) + '.</p>'
      + '<div class="at-sl">' + cs.map(function (c) { var v = LIM[c] || 0; return '<label><span>' + esc(CAT[c] || c) + '</span><input type="range" min="0" max="95" step="5" value="' + v + '" data-lim="' + c + '" aria-label="Lowest ' + esc(CAT[c] || c) + ' score"><b>' + (v ? 'from ' + v : 'any') + '</b></label>'; }).join('') + '</div>'
      + '<p class="at-match"><b>' + fmtN(n) + '</b> of ' + fmtN(NP) + ' places match, home to <b>' + fmtPop(pop) + '</b> residents (' + (tp ? Math.round(pop / tp * 100) : 0) + '%).</p>'
      + (nLim ? '<h3>Best matches</h3><ul class="at-rl">' + top.slice(0, 8).map(function (x) { return '<li><button type="button" class="at-go2" data-p="' + x[1] + '">' + esc(PL[x[1]][0]) + '</button><small>' + Math.round(x[0]) + ' average</small></li>'; }).join('') + '</ul>' : '')
      + '<div class="at-acts"><button type="button" class="at-btn ghost" data-clear>Clear limits</button><button type="button" class="at-btn" data-csv' + (n ? '' : ' disabled') + '>Download matches (CSV)</button></div>';
  }
  var ft;
  document.addEventListener('input', function (e) { var s = e.target.closest && e.target.closest('[data-lim]'); if (!s) return; LIM[s.dataset.lim] = +s.value; s.nextElementSibling.textContent = +s.value ? 'from ' + s.value : 'any'; clearTimeout(ft); ft = setTimeout(function () { var act = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.lim : null; applyFilter(); recolor(); redraw(); filterUI(); if (act) { var n = document.querySelector('[data-lim="' + act + '"]'); if (n) n.focus(); } }, 140); });
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    if (t.closest('[data-clear]')) { LIM = {}; applyFilter(); recolor(); redraw(); filterUI(); }
    var g = t.closest('.at-go2'); if (g) { flyTo(+g.dataset.p); openPlace(+g.dataset.p); }
    if (t.closest('[data-csv]')) { var cs = D.cats, lines = ['place,region,residents,' + cs.map(function (c) { return (CAT[c] || c).toLowerCase().replace(/ /g, '_'); }).join(',')]; for (var p = 0; p < NP; p++) if (PASS[p]) { var r = PL[p], R = REG[r[9]]; lines.push(['"' + r[0].replace(/"/g, '""') + '"', '"' + (R ? R.name : '').replace(/"/g, '""') + '"', r[1]].concat(cs.map(function (c) { var v = pcat(p, c); return v >= 0 ? v : ''; })).join(',')); }
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'nestlyzer-' + D.cc.toLowerCase() + '-places.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    var un = t.closest('[data-unpin]'); if (un) { togglePin(+un.dataset.unpin); cmpUI(); }
  });
  // compare board: up to four pinned places side by side
  var PIN = [], PINC = ['#E8B53A', '#7fd1ff', '#f08fb0', '#9be38a'];
  function togglePin(p) { var k = PIN.indexOf(p); if (k >= 0) PIN.splice(k, 1); else { if (PIN.length >= 4) PIN.shift(); PIN.push(p); } var b = tabBar.querySelector('[data-tab="cmp"]'); if (b) b.innerHTML = 'Compare' + (PIN.length ? ' <span class="n">' + PIN.length + '</span>' : ''); redraw(); }
  function cmpUI() {
    var box = document.getElementById('at-cmp'); if (!box) return;
    if (!PIN.length) { box.innerHTML = '<p class="at-pk">Compare</p><h2>Pin up to four places</h2><p class="small">Open a place on the map or through the search and press "Pin to compare". The board lines them up measure by measure.</p>'; return; }
    var hd = '<tr><th></th>' + PIN.map(function (p, k) { return '<th><i class="dot" style="background:' + PINC[k] + '"></i>' + esc(PL[p][0]) + '<button type="button" class="x" data-unpin="' + p + '" aria-label="Remove ' + esc(PL[p][0]) + '">×</button></th>'; }).join('') + '</tr>';
    var row = function (lbl, f, hiBest) { var vs = PIN.map(f), best = hiBest ? Math.max.apply(null, vs.filter(function (v) { return v != null && v >= 0; })) : null; return '<tr><th>' + lbl + '</th>' + vs.map(function (v) { return '<td' + (hiBest && v === best && PIN.length > 1 ? ' class="best"' : '') + '>' + (v == null || v < 0 ? '–' : fmtN(v, 1)) + '</td>'; }).join('') + '</tr>'; };
    var body = row('Residents', function (p) { return PL[p][1]; }) + row('Per km²', function (p) { return PL[p][4]; }) + row('Altitude, m', function (p) { return PL[p][3]; }) + D.cats.map(function (c) { return PIN.some(function (p) { return pcat(p, c) >= 0; }) ? row(esc(CAT[c] || c), function (p) { return pcat(p, c); }, true) : ''; }).join('');
    box.innerHTML = '<p class="at-pk">Compare</p><h2>' + PIN.length + ' places side by side</h2><div class="at-cmpw"><table class="at-cmpt"><colgroup><col class="l">' + PIN.map(function () { return '<col>'; }).join('') + '</colgroup><thead>' + hd + '</thead><tbody>' + body + '</tbody></table></div><p class="small">The strongest score in each row is marked in gold. Scores compare places within ' + esc(D.name) + '.</p>';
  }
  // camera: drag, wheel, pinch, buttons, keyboard
  var drag = null, moved = false, pts = {};
  function clamp() { if (cam.z <= 1) { cam.z = 1; cam.x = 0; cam.y = 0; return; } var mx = W * (cam.z - 1) / 2 + W * 0.25, my = MAIN[3] * (cam.z - 1) / 2 + MAIN[3] * 0.25; cam.x = Math.max(-mx, Math.min(mx, cam.x)); cam.y = Math.max(-my, Math.min(my, cam.y)); }
  var raf = 0; function soon() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; redraw(); }); }
  function zoomAt(f, px, py) { var nz = Math.max(1, Math.min(ZMAX, cam.z * f)); f = nz / cam.z; cam.x = px - W / 2 - (px - W / 2 - cam.x) * f; cam.y = py - MAIN[3] / 2 - (py - MAIN[3] / 2 - cam.y) * f; cam.z = nz; clamp(); soon(); }
  cv.addEventListener('pointerdown', function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} pts[e.pointerId] = [e.offsetX, e.offsetY]; drag = [e.offsetX, e.offsetY, cam.x, cam.y]; moved = false; });
  cv.addEventListener('pointermove', function (e) {
    var ids = Object.keys(pts);
    if (pts[e.pointerId] && ids.length === 2) { var o = pts[ids[0]], p = pts[ids[1]], d0 = Math.hypot(o[0] - p[0], o[1] - p[1]); pts[e.pointerId] = [e.offsetX, e.offsetY]; o = pts[ids[0]]; p = pts[ids[1]]; var d1 = Math.hypot(o[0] - p[0], o[1] - p[1]); if (d0 > 0) zoomAt(d1 / d0, (o[0] + p[0]) / 2, (o[1] + p[1]) / 2); moved = true; return; }
    if (drag && pts[e.pointerId]) { var dx = e.offsetX - drag[0], dy = e.offsetY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (moved && cam.z > 1) { cam.x = drag[2] + dx; cam.y = drag[3] + dy; clamp(); soon(); } tip.hidden = true; return; }
    var i = at(e.offsetX, e.offsetY); if ((i < 0 ? -1 : CPI[i]) !== (hover < 0 ? -1 : CPI[hover])) { hover = i; soon(); } else hover = i; tipFor(i, e.offsetX, e.offsetY);
  });
  cv.addEventListener('pointerup', function (e) { delete pts[e.pointerId]; if (!drag) return; var was = moved; drag = null; if (was) return; if (GAME.click) { GAME.click(e.offsetX, e.offsetY); return; } var i = at(e.offsetX, e.offsetY); tipFor(i, e.offsetX, e.offsetY); if (i < 0) return; if (FINE) openPlace(CPI[i]); else openRegion(PL[CPI[i]][9]); });
  cv.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; drag = null; });
  cv.addEventListener('pointerleave', function () { if (!drag) { hover = -1; tip.hidden = true; soon(); } });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.offsetX, e.offsetY); }, { passive: false });
  cv.addEventListener('keydown', function (e) { var s = 40; if (e.key === '+' || e.key === '=') zoomAt(1.25, W / 2, MAIN[3] / 2); else if (e.key === '-') zoomAt(0.8, W / 2, MAIN[3] / 2); else if (e.key === 'ArrowLeft') { cam.x += s; clamp(); soon(); } else if (e.key === 'ArrowRight') { cam.x -= s; clamp(); soon(); } else if (e.key === 'ArrowUp') { cam.y += s; clamp(); soon(); } else if (e.key === 'ArrowDown') { cam.y -= s; clamp(); soon(); } else if (e.key === 'Escape') { sel = -1; selP = -1; showTab('home'); soon(); } else return; e.preventDefault(); });
  document.querySelectorAll('[data-zoom]').forEach(function (b) { b.addEventListener('click', function () { var z = +b.dataset.zoom; if (!z) { cam = { z: 1, x: 0, y: 0 }; redraw(); } else zoomAt(z > 0 ? 1.5 : 1 / 1.5, W / 2, MAIN[3] / 2); }); });
  if (mini) mini.addEventListener('click', function (e) { if (!mini._map) return; var p = mini._map(e.offsetX, e.offsetY), o = groups[0], bx = o.ox + (p[0] - o.x0) * o.k, by = o.oy + (o.y1 - p[1]) * o.k; if (cam.z < 2) cam.z = 3; cam.x = -(bx - W / 2) * cam.z; cam.y = -(by - MAIN[3] / 2) * cam.z; clamp(); redraw(); });
  function setLayer(k) { layer = k; document.querySelectorAll('.at-l[data-layer]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.layer === k)); }); recolor(); legend(); redraw(); }
  document.querySelectorAll('.at-l[data-layer]').forEach(function (b) { b.addEventListener('click', function () { setLayer(b.dataset.layer); }); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { size(); redraw(); }, 120); });

  /* daily games (country atlas only): seeded by date and country, the same for everyone; results stay on this device */
  var GAME = { marks: null, click: null }, box = document.getElementById('at-game'), today = new Date().toISOString().slice(0, 10);
  function rng(seed) { var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; }
  function pick(R, a, n) { var c = a.slice(), o = []; while (c.length && o.length < n) o.push(c.splice(Math.floor(R() * c.length), 1)[0]); return o; }
  function save(k, v) { try { localStorage.setItem('nz:atlas:' + D.cc + ':' + k + ':' + today, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem('nz:atlas:' + D.cc + ':' + k + ':' + today)); } catch (e) { return null; } }
  function share(text) { var b = document.createElement('button'); b.type = 'button'; b.className = 'opt share'; b.textContent = 'Copy my result'; b.onclick = function () { try { navigator.clipboard.writeText(text + ' ' + location.href); b.textContent = 'Copied'; } catch (e) {} }; box.appendChild(b); }
  var pool = D.cities.filter(function (c) { return c[3] > 0; });
  function planeKm(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]) * D.s * 111.2; }
  function pin() {
    var R = rng('pin' + D.cc + today), idx = pick(R, pool.map(function (_, i) { return i; }).filter(function (i) { return CP[D.cities.indexOf(pool[i])][2] === 0; }), 5), k = 0, total = 0, done = load('pin');
    var span = Math.max(60, Math.hypot(groups[0].x1 - groups[0].x0, groups[0].y1 - groups[0].y0) * D.s * 111.2 / 3);
    if (done) { box.innerHTML = '<p>Today\'s Pinpoint is done: <span class="score">' + done.score + ' of 500</span>. New places tomorrow.</p>'; share('Pinpoint ' + D.name + ' ' + today + ': ' + done.score + '/500'); return; }
    var guess = null, ans = null;
    GAME.marks = function () { if (!ans) return; [[guess, '#f6a53b'], [ans, '#fff']].forEach(function (m) { if (!m[0]) return; var x = sx(0, m[0][0]), y = sy(0, m[0][1]); ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fillStyle = m[1]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0c1c2c'; ctx.stroke(); }); if (guess) { ctx.beginPath(); ctx.moveTo(sx(0, guess[0]), sy(0, guess[1])); ctx.lineTo(sx(0, ans[0]), sy(0, ans[1])); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]); } };
    function ask() { guess = null; ans = null; redraw(); box.innerHTML = '<p>Round ' + (k + 1) + ' of 5: tap the map where <b>' + esc(pool[idx[k]][0]) + '</b> lies.</p>';
      GAME.click = function (mx, my) { guess = unproject(mx, my); ans = cityPlane(pool[idx[k]]); var km = planeKm(guess, ans), p2 = Math.max(0, Math.round(100 * (1 - km / span))); total += p2; GAME.click = null; redraw();
        box.innerHTML = '<p><b>' + esc(pool[idx[k]][0]) + '</b>: you were ' + Math.round(km) + ' km away, <span class="score">' + p2 + ' points</span>.</p>'; var b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = k < 4 ? 'Next place' : 'See my score';
        b.onclick = function () { k++; if (k < 5) ask(); else { save('pin', { score: total }); GAME.marks = null; redraw(); box.innerHTML = '<p>Pinpoint done: <span class="score">' + total + ' of 500</span>.</p>'; share('Pinpoint ' + D.name + ' ' + today + ': ' + total + '/500'); } }; box.appendChild(b); }; }
    ask();
  }
  function duel() {
    var R = rng('duel' + D.cc + today), done = load('duel');
    if (done) { box.innerHTML = '<p>Today\'s Higher or lower is done: <span class="score">' + done.score + ' of 7</span>. New pairs tomorrow.</p>'; share('Higher or lower ' + D.name + ' ' + today + ': ' + done.score + '/7'); return; }
    var rounds = []; for (var t = 0; t < 40 && rounds.length < 7; t++) { var gi = Math.floor(R() * D.gc.length), ab = pick(R, pool, 2); if (ab.length < 2) break; var va = ab[0][5 + gi], vb = ab[1][5 + gi]; if (va >= 0 && vb >= 0 && va !== vb) rounds.push([ab[0], ab[1], gi]); }
    var k = 0, sc = 0;
    function ask() { var r = rounds[k], g = D.gc[r[2]]; box.innerHTML = '<p>Round ' + (k + 1) + ' of ' + rounds.length + ': which scores higher for <b>' + (CAT[g] || g) + '</b>?</p><div class="opts"></div>'; var o = box.querySelector('.opts');
      [0, 1].forEach(function (j) { var b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = r[j][0]; b.onclick = function () { var win = r[0][5 + r[2]] > r[1][5 + r[2]] ? 0 : 1; o.querySelectorAll('button').forEach(function (x, xi) { x.disabled = true; x.classList.add(xi === win ? 'ok' : 'no'); x.textContent = r[xi][0] + ': ' + r[xi][5 + r[2]]; }); if (j === win) sc++;
        var n = document.createElement('button'); n.type = 'button'; n.className = 'opt'; n.textContent = k < rounds.length - 1 ? 'Next pair' : 'See my score'; n.onclick = function () { k++; if (k < rounds.length) ask(); else { save('duel', { score: sc }); box.innerHTML = '<p>Higher or lower done: <span class="score">' + sc + ' of ' + rounds.length + '</span>. Scores compare each place with the other places of ' + esc(D.name) + '.</p>'; share('Higher or lower ' + D.name + ' ' + today + ': ' + sc + '/' + rounds.length); } }; box.appendChild(n); }; o.appendChild(b); }); }
    if (rounds.length) ask(); else box.innerHTML = '<p>Not enough scored places for this game here.</p>';
  }
  function lens() {
    var R = rng('lens' + D.cc + today), done = load('lens'), cand = D.layers.map(function (l) { return l[0]; }).filter(function (k) { return k !== 'terrain'; });
    if (done) { box.innerHTML = '<p>Today\'s Map detective is done: <span class="score">' + done.score + ' of 3</span>.</p>'; share('Map detective ' + D.name + ' ' + today + ': ' + done.score + '/3'); return; }
    var qs = pick(R, cand, 3), k = 0, sc = 0, keep = layer;
    function name(k2) { return D.layers.filter(function (l) { return l[0] === k2; })[0][1]; }
    function ask() { layer = qs[k]; recolor(); legend(); var rp = leg.querySelector('.ramp'); leg.innerHTML = '<b>?</b><span>hidden measure: low</span>' + (rp ? rp.outerHTML : '') + '<span>high</span>'; redraw();
      var opts = [qs[k]].concat(pick(R, cand.filter(function (x) { return x !== qs[k]; }), 3)).sort(function () { return R() - 0.5; });
      box.innerHTML = '<p>Round ' + (k + 1) + ' of ' + qs.length + ': which measure colours the map now?</p><div class="opts"></div>'; var o = box.querySelector('.opts');
      opts.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = name(x); b.onclick = function () { o.querySelectorAll('button').forEach(function (y, yi) { y.disabled = true; if (opts[yi] === qs[k]) y.classList.add('ok'); else if (y === b) y.classList.add('no'); }); if (x === qs[k]) sc++; legend();
        var n = document.createElement('button'); n.type = 'button'; n.className = 'opt'; n.textContent = k < qs.length - 1 ? 'Next map' : 'See my score'; n.onclick = function () { k++; if (k < qs.length) ask(); else { save('lens', { score: sc }); layer = keep; recolor(); legend(); redraw(); box.innerHTML = '<p>Map detective done: <span class="score">' + sc + ' of ' + qs.length + '</span>.</p>'; share('Map detective ' + D.name + ' ' + today + ': ' + sc + '/' + qs.length); } }; box.appendChild(n); }; o.appendChild(b); }); }
    ask();
  }
  if (box && !WORLD) document.querySelectorAll('[data-game]').forEach(function (b) { b.addEventListener('click', function () { document.querySelectorAll('[data-game]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); GAME.marks = null; GAME.click = null; redraw(); ({ pin: pin, duel: duel, lens: lens })[b.dataset.game](); }); });
  size(); applyFilter(); recolor(); legend(); requestAnimationFrame(draw);
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 20px "Bricolage"'), document.fonts.load('700 13px "Public Sans"')]).then(function () { redraw(); }, function () {});
})();
