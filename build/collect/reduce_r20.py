#!/usr/bin/env python3
"""Nestlyzer r20 data intake: download official open files ONCE and reduce the large ones to compact tables.

Run by .github/workflows/nz-collect-once.yml (through collect_once.py) after the r19 release is published, when
build/collect/acquisition_plan.json says "mode": "download_and_reduce". Bounded and read-only: one request per listed
file, no crawling, no schedule, a hard time budget inside the job's 30 minutes. Nothing is published; the results go to the
data-intake branch and are folded into a later release by hand, with tests.

Each task is independent; a failure is logged in RUN_STATUS.json and never stops the others. Output files stay under
95 MB (GitHub's file limit); a raw file that is larger is reduced here and the raw copy is not kept.
Reductions (all keyed by official codes, nothing is estimated):
  census_grid  EU Census 2021 1 km grid -> sums per LAU (point in the LAU 2024 polygon, both EPSG:3035)
  raster_pts   annual mean concentration rasters -> value at each Nestlyzer place centre
  hmlr         HM Land Registry price paid -> count, median and mean price per local authority district and year
  zip_tables   zip archives -> their attribute tables (.csv, .dbf as csv) only
"""
from __future__ import annotations
import csv, datetime as dt, glob, gzip, hashlib, io, json, os, statistics, subprocess, sys, time, urllib.request, zipfile
from pathlib import Path

UA = 'Nestlyzer-Official-Data-Intake/2.0 (one-off, user-initiated; bounded requests)'
LIMIT = 49 * 1024 * 1024   # r39: below GitHub's 50 MB warning size (owner: "must remain github compliant")
T0 = time.time()
BUDGET = float(os.environ.get('NZ_INTAKE_BUDGET_S', 20 * 60))   # the job has 30 minutes; checkout and the push need the rest (r22: every task is hard-stopped inside it)
LOG = []
MIN_WALL, MARGIN = 20.0, 45.0   # r22: shortest task window, and the seconds kept back for writing the status and saving

def left() -> float: return BUDGET - (time.time() - T0)
def now() -> str: return dt.datetime.now(dt.timezone.utc).isoformat()
def sha(p: Path) -> str:
    h = hashlib.sha256()
    with p.open('rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''): h.update(c)
    return h.hexdigest()

def fetch(url: str, dest: Path, timeout: float = 60, max_bytes: int | None = None, html_ok: bool = False) -> dict:
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    t = time.time(); n = 0; part = dest.with_name(dest.name + '.part')
    with urllib.request.urlopen(req, timeout=timeout) as r, part.open('wb') as f:
        ct = r.headers.get('Content-Type', ''); cl = r.headers.get('Content-Length')
        while True:
            if left() < 30: raise TimeoutError('time budget reached during download')
            b = r.read(1 << 20)
            if not b: break
            n += len(b); f.write(b)
            if max_bytes and n > max_bytes: raise ValueError(f'larger than {max_bytes} bytes')
    if cl and cl.isdigit() and int(cl) != n: part.unlink(); raise ValueError(f'truncated: {n} of {cl} bytes')   # r20 (NZ10-05)
    if n == 0: part.unlink(); raise ValueError('empty response')
    part.replace(dest)
    head = dest.open('rb').read(256).lstrip().lower()
    if head.startswith(b'{') and (b'"error"' in head or b'"success":false' in head.replace(b' ', b'')): raise ValueError('error response, not data')
    if not html_ok and (head.startswith(b'<!doctype html') or head.startswith(b'<html')): raise ValueError('HTML page instead of a data file')
    return {'url': url, 'bytes': n, 'content_type': ct, 'seconds': round(time.time() - t, 1), 'sha256': sha(dest)}

TRANSIENT = ('429', '500', '502', '503', '504', 'timed out', 'timeout', 'Connection reset', 'Remote end closed', 'temporarily', 'truncated', 'URLError')


def check_query_answer(d: Path, t: dict) -> int:
    """r39: a query service can answer 200 with a cut-off or empty result (Wikidata on its 60-second limit, Overpass with a
    runtime-error remark). Such an answer is refused, so the next mirror is tried instead of storing a hole."""
    data = json.loads(d.read_text(encoding='utf8'))
    if 'results' in data: n = len(data['results'].get('bindings', []))
    elif 'elements' in data:
        rm = str(data.get('remark', '')).lower()
        if 'error' in rm or 'timed out' in rm or 'out of memory' in rm: raise ValueError('query service stopped early: ' + rm[:160])
        n = len(data['elements'])
    else: raise ValueError('not a query result')
    if n < int(t.get('min_rows', 1)): raise ValueError(f'only {n} rows (expected at least {t.get("min_rows", 1)})')
    return n


def fetch_robust(t: dict, i: int, u: str, d: Path, red: str) -> dict:
    """r39 (owner: "make this crawl break proof"): each source URL gets up to two tries (a short pause after a busy or
    failed answer), then each listed mirror the same way; a query answer must parse and hold rows. Every try is logged.
    One task never waits longer than its own limit, and a failed task never stops the others."""
    tries, cands = [], [u] + (list(t.get('mirrors', [])) if i == 0 else [])
    for c in cands:
        for k in (1, 2):
            if left() < 90: tries.append({'url': c[:120], 'error': 'time budget'}); raise ValueError('time budget reached; tries: ' + json.dumps(tries)[:600])
            try:
                info = fetch(c, d, timeout=float(t.get('timeout', 60)), max_bytes=t.get('max_bytes'), html_ok=red == 'index')
                if red == 'compact': info['rows'] = check_query_answer(d, t)
                info['via'] = c[:120]; info['tries'] = tries + [{'url': c[:120], 'ok': True}]; return info
            except Exception as e:
                msg = f'{type(e).__name__}: {e}'[:200]; tries.append({'url': c[:120], 'try': k, 'error': msg})
                if d.exists(): d.unlink()
                if k == 1 and any(x in msg for x in TRANSIENT): time.sleep(min(20, max(1, left() / 60))); continue
                break
    raise ValueError('every source and mirror failed; tries: ' + json.dumps(tries)[:600])


def pip(*pk: str) -> bool:
    """r24: wheels only, so a runner whose Python has no wheel for a pinned version fails in seconds instead of compiling for
    minutes (the r23 run lost its whole budget there). Pinned versions first (NZ10-10), then the newest wheels of the same
    packages; the PEP 668 flag variants are only tried when the error is about the externally managed system Python."""
    t0 = time.time()
    for spec in (list(pk), [p.split('==')[0] for p in pk]):
        for extra in (['--user', '--break-system-packages'], ['--break-system-packages'], ['--user'], []):
            if time.time() - t0 > 300: LOG.append({'pip': spec, 'error': 'stopped: five minutes spent on package installs'}); return False
            try:
                subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--disable-pip-version-check', '--only-binary=:all:', *extra, *spec], check=True, timeout=180, capture_output=True)
                import site, importlib; importlib.invalidate_caches()
                us = site.getusersitepackages()
                if us not in sys.path: sys.path.append(us)
                LOG.append({'pip': spec, 'flags': extra, 'ok': True, 'python': sys.version.split()[0]})
                return True
            except Exception as e:
                err = (getattr(e, 'stderr', b'') or b'')[-300:].decode('utf-8', 'replace') or str(e)[:300]
                LOG.append({'pip': spec, 'flags': extra, 'error': err, 'python': sys.version.split()[0]})
                if 'externally' not in err and 'user site' not in err.lower(): break   # not a PEP 668 problem: other flags will not help
    return False

def places(root: Path) -> list[tuple[str, str, float, float]]:
    out = []
    meta = json.loads((root / 'data/meta.json').read_text(encoding='utf-8'))
    for c in meta['countries']:
        f = root / 'data/c' / (c['cc'] + '.json')
        if not f.exists(): continue
        d = json.loads(f.read_text(encoding='utf-8')); ci = {k: i for i, k in enumerate(d['cols'])}
        for r in d['rows']:
            if 'sup' in ci and r[ci['sup']]: continue      # r20 (NZ10-09): superseded municipalities are not current places
            la, lo = r[ci['lat']], r[ci['lon']]
            if isinstance(la, (int, float)) and isinstance(lo, (int, float)):
                out.append((c['cc'] + ':' + str(r[ci['oid']]), str(r[ci['gisco']] if 'gisco' in ci and r[ci['gisco']] else c['cc'] + '_' + str(r[ci['oid']])), float(la), float(lo)))
    return out

# ---------------------------------------------------------------- reductions
def safe_member(name: str) -> str:
    """NZ11-12: the whole member path, so equal file names in different folders never overwrite each other."""
    import re as _re
    return _re.sub(r'[^A-Za-z0-9._-]+', '~', name.strip('/'))[-180:]

def plan_names(members: list, stem: str) -> dict:
    """NZ12-08: every supported member gets its output name before anything is written. Names that would coincide after cleaning
    (a/b.dbf and a~b.dbf, or names differing only in case) all get a short digest of their full member path, so none overwrites another."""
    import hashlib
    def base(m):
        low = m.filename.lower()
        if low.endswith(('.csv', '.txt', '.xlsx', '.ods', '.json')): return stem + '__' + safe_member(m.filename), ('.gz' if m.file_size > LIMIT // 2 else '')
        if low.endswith('.dbf'): return stem + '__' + safe_member(m.filename[:-4]), '.csv.gz'
        return None
    cand = {m.filename: base(m) for m in members if base(m)}
    seen = {}
    for f, (b, ext) in cand.items(): seen.setdefault((b + ext).lower(), []).append(f)
    out = {}
    for f, (b, ext) in cand.items():
        out[f] = b + ('~' + hashlib.sha1(f.encode('utf-8')).hexdigest()[:8] if len(seen[(b + ext).lower()]) > 1 else '') + ext
    if len(set(v.lower() for v in out.values())) != len(out): raise ValueError('archive members still collide after naming')
    return out

def zip_tables(src: Path, out: Path, stem: str) -> list[str]:
    """Keep the attribute tables of an archive: CSV/TXT members as they are (gzip if large), DBF members converted to CSV."""
    made = []
    with zipfile.ZipFile(src) as z:
        names = plan_names(z.infolist(), stem)
        for m in z.infolist():
            low = m.filename.lower()
            if low.endswith(('.csv', '.txt', '.xlsx', '.ods', '.json')):
                p = out / names[m.filename]
                with z.open(m) as a, (gzip.open(p, 'wb') if p.suffix == '.gz' else p.open('wb')) as b:
                    while True:
                        c = a.read(1 << 20)
                        if not c: break
                        b.write(c)
                if p.name in made: raise ValueError('two archive members map to the same output name: ' + p.name)
                made.append(p.name)
            elif low.endswith('.dbf'):
                p = out / names[m.filename]
                with z.open(m) as a, gzip.open(p, 'wt', encoding='utf-8', newline='') as b: dbf_to_csv(a.read(), b)
                if p.name in made: raise ValueError('two archive members map to the same output name: ' + p.name)
                made.append(p.name)
    return made

def dbf_to_csv(raw: bytes, out) -> None:
    import struct
    n, hlen, rlen = struct.unpack('<IHH', raw[4:12]); fields = []; p = 32
    while raw[p] != 0x0D:
        name = raw[p:p + 11].split(b'\0')[0].decode('latin-1'); typ = chr(raw[p + 11]); ln = raw[p + 16]; fields.append((name, typ, ln)); p += 32
    w = csv.writer(out); w.writerow([f[0] for f in fields])
    for i in range(n):
        rec = raw[hlen + i * rlen: hlen + (i + 1) * rlen]
        if not rec or rec[0:1] == b'*': continue
        q = 1; row = []
        for name, typ, ln in fields:
            v = rec[q:q + ln]; q += ln
            try: s = v.decode('utf-8').strip()
            except UnicodeDecodeError: s = v.decode('latin-1').strip()
            row.append(s)
        w.writerow(row)

def census_grid(zsrc: Path, lau_gpkg: Path, out: Path) -> dict:
    """Sum every census grid variable per LAU 2024 polygon. Cells are assigned by their centre (EPSG:3035 grid IDs)."""
    import numpy as np, pyogrio, shapely
    lau = pyogrio.read_dataframe(lau_gpkg)
    idc = next(c for c in lau.columns if c.upper() in ('GISCO_ID',))
    geoms = np.array(lau.geometry.values); tree = shapely.STRtree(geoms)
    with zipfile.ZipFile(zsrc) as z:
        names = z.namelist(); csvs = [n for n in names if n.lower().endswith('.csv')]
        if csvs:
            src = max(csvs, key=lambda n: z.getinfo(n).file_size)
            rows = list(csv.reader(io.TextIOWrapper(z.open(src), encoding='utf-8-sig')))
            head, rows = rows[0], rows[1:]
        else:
            g = [n for n in names if n.lower().endswith('.gpkg')][0]; tmp = out.parent / 'census_tmp.gpkg'
            with z.open(g) as a, tmp.open('wb') as b:
                while True:
                    c = a.read(1 << 20)
                    if not c: break
                    b.write(c)
            df = pyogrio.read_dataframe(tmp, read_geometry=False); head = list(df.columns); rows = df.astype(str).values.tolist(); tmp.unlink()
    gi = next(i for i, h in enumerate(head) if h.upper() in ('GRD_ID', 'GRD_NEWID', 'GRID_ID'))
    num = [i for i, h in enumerate(head) if i != gi and h.upper() not in ('CNTR_ID', 'TOT_P_CI', 'LAND_SURFACE', 'POPULATED')]
    xs, ys, keep = [], [], []
    import re
    for r in rows:
        m = re.search(r'N(\d+)E(\d+)', r[gi])
        if not m: continue
        ys.append(int(m.group(1)) + 500); xs.append(int(m.group(2)) + 500); keep.append(r)
    pts = shapely.points(np.array(xs), np.array(ys))
    pi, gi2 = tree.query(pts, predicate='within')
    owner = np.full(len(pts), -1); owner[pi] = gi2
    # r20 (audit NZ10-03): unknown is not zero. Per LAU and variable: the sum of the numeric cells, how many cells were
    # numeric, and how many were suppressed or missing. The sum is published only when no cell was missing (complete);
    # otherwise the value is left empty and the counts say why. A measured zero stays zero.
    acc = {}
    for k, r in enumerate(keep):
        o = owner[k]
        if o < 0: continue
        a = acc.setdefault(o, {'cells': 0, 'v': [[0.0, 0, 0] for _ in num]})
        a['cells'] += 1
        for j, i in enumerate(num):
            raw = r[i].strip() if isinstance(r[i], str) else r[i]
            try: v = float(raw)
            except (TypeError, ValueError): a['v'][j][2] += 1; continue
            if v != v or v < 0: a['v'][j][2] += 1; continue   # NaN and negative codes mark suppressed cells
            a['v'][j][0] += v; a['v'][j][1] += 1
    p = out / 'census2021_grid_by_lau2024.csv.gz'; tmp = out / 'census2021_grid_by_lau2024.csv.gz.part'
    with gzip.open(tmp, 'wt', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['GISCO_ID', 'cells'] + [x for i in num for x in (head[i], head[i] + '_cells_ok', head[i] + '_cells_missing')])
        for o, a in acc.items():
            row = [lau[idc].iloc[o], a['cells']]
            for sm, ok, miss in a['v']: row += [round(sm, 1) if miss == 0 and ok > 0 else '', ok, miss]
            w.writerow(row)
    tmp.replace(p)
    return {'file': p.name, 'lau_with_cells': len(acc), 'cells': len(keep), 'cells_outside_lau': int((owner < 0).sum()), 'variables': [head[i] for i in num]}

def sample_masked(ds, pts, band: int = 1):
    """Values at the points; outside the raster bounds, masked, nodata or non-finite cells are missing (None), a real
    measured zero stays zero (r20, audit NZ10-04)."""
    from pyproj import Transformer
    tr = Transformer.from_crs('EPSG:4326', ds.crs, always_xy=True)
    X, Y = tr.transform([p[3] for p in pts], [p[2] for p in pts]); b = ds.bounds; nod = ds.nodata
    inside = [(b.left <= x <= b.right and b.bottom <= y <= b.top) for x, y in zip(X, Y)]
    vals = [None] * len(pts); idx = [i for i, ok in enumerate(inside) if ok]
    sc = (ds.scales[band - 1] if ds.scales else 1.0) or 1.0; of = (ds.offsets[band - 1] if ds.offsets else 0.0) or 0.0
    for i, v in zip(idx, ds.sample([(X[i], Y[i]) for i in idx], indexes=band, masked=True)):
        import numpy as _np
        if bool(_np.ma.getmaskarray(v)[0]): continue
        x = float(v[0])
        if x != x or (nod is not None and x == nod) or abs(x) > 1e30: continue
        vals[i] = x * sc + of            # NZ11-05: the documented scale and offset give the physical value
    return vals

def pick_member(z: zipfile.ZipFile, pattern: str | None) -> list[str]:
    """Raster members chosen by an explicit pattern from the plan, never by size (r20, audit NZ10-04)."""
    import re as _re
    tifs = sorted(n for n in z.namelist() if n.lower().endswith(('.tif', '.tiff')))
    if not pattern: raise ValueError('no member pattern in the plan: ' + ', '.join(tifs[:8]))
    hit = [n for n in tifs if _re.search(pattern, n)]
    # NZ11-05: companion layers (uncertainty, error, count, flags, quality) are never the variable itself
    hit = [n for n in hit if not _re.search(r'(?i)(uncert|error|stdev|std_?dev|_sd\b|count|flag|quality|qa\b|mask|coverage)', Path(n).name)]
    if not hit: raise ValueError('no raster matches ' + pattern + ' among ' + ', '.join(tifs[:8]))
    return hit

def raster_pts(src: Path, out: Path, stem: str, pts, member: str | None = None, band: int = 1) -> dict:
    import rasterio
    path = src
    if zipfile.is_zipfile(src):
        with zipfile.ZipFile(src) as z:
            m = pick_member(z, member)
            if len(m) != 1: raise ValueError('the member pattern matches ' + str(len(m)) + ' rasters; it must name exactly one')
            path = out.parent / (stem + '.tif')
            with z.open(m[0]) as a, path.open('wb') as b:
                while True:
                    c = a.read(1 << 20)
                    if not c: break
                    b.write(c)
    with rasterio.open(path) as ds:
        if band < 1 or band > ds.count: raise ValueError(f'band {band} not in 1..{ds.count}')
        vals = sample_masked(ds, pts, band)
        meta = {'crs': str(ds.crs), 'res': list(ds.res), 'nodata': ds.nodata, 'band': band, 'scale': (ds.scales or [1])[band - 1], 'offset': (ds.offsets or [0])[band - 1], 'band_description': ds.descriptions[band - 1] if ds.descriptions else None, 'units': ds.units[band - 1] if ds.units else None, 'bounds': list(ds.bounds)}
    p = out / (stem + '_at_places.csv.gz'); n = miss = 0; tmp = out / (stem + '_at_places.csv.gz.part')
    with gzip.open(tmp, 'wt', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['place_id', 'value'])
        for pt, v in zip(pts, vals):
            if v is None: miss += 1; continue
            w.writerow([pt[0], round(v, 3)]); n += 1
    tmp.replace(p)
    if path != src: path.unlink(missing_ok=True)
    return {'file': p.name, 'places_with_value': n, 'places_missing': miss, 'member': member, **meta}

def raster_multi(src: Path, out: Path, stem: str, pts, member: str | None = None, expect: int = 0) -> dict:
    """Every raster matching the plan's pattern (e.g. the 12 monthly layers), one column each; fewer layers than expected
    marks the result partial (r20, audit NZ10-05)."""
    import rasterio
    cols, vals = [], []
    with zipfile.ZipFile(src) as z:
        names = pick_member(z, member)
        for n in names:
            if left() < 45: break
            tmp = out.parent / ('_m_' + Path(n).name)
            with z.open(n) as a, tmp.open('wb') as b:
                while True:
                    c = a.read(1 << 20)
                    if not c: break
                    b.write(c)
            with rasterio.open(tmp) as ds: col = sample_masked(ds, pts, 1)
            tmp.unlink(); cols.append(Path(n).stem); vals.append(col)
    p = out / (stem + '_at_places.csv.gz'); tmp = out / (stem + '_at_places.csv.gz.part')
    with gzip.open(tmp, 'wt', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['place_id'] + cols)
        for i, pt in enumerate(pts):
            row = [c[i] for c in vals]
            if any(x is not None for x in row): w.writerow([pt[0]] + ['' if x is None else round(x, 2) for x in row])
    tmp.replace(p)
    partial = bool(expect) and len(cols) != expect
    return {'file': p.name, 'layers': cols, 'expected_layers': expect or None, 'partial': partial}

def hmlr(url: str, out: Path) -> dict:
    """Stream the price paid file once; keep only per district and year: count, median, mean (standard sales, category A)."""
    req = urllib.request.Request(url, headers={'User-Agent': UA}); by = {}; n = 0
    with urllib.request.urlopen(req, timeout=60) as r:
        ct = (r.headers.get('Content-Type') or '').lower()
        if 'html' in ct: raise ValueError('the price paid address returned a web page, not the CSV file')   # NZ12-04
        for row in csv.reader(io.TextIOWrapper(r, encoding='utf-8', errors='replace')):
            if n == 0 and row and row[0].lstrip().lower().startswith(('<!doctype', '<html')): raise ValueError('the price paid address returned a web page, not the CSV file')
            n += 1
            if n % 200000 == 0 and left() < 60: raise TimeoutError('time budget reached in price paid stream')
            if len(row) < 15: continue
            y = row[2][:4]
            if y < '2021' or row[14] != 'A': continue      # PPD category A = standard price paid
            try: by.setdefault((row[12], row[13], y), []).append(int(row[1]))
            except ValueError: pass
    if not by: raise ValueError(f'no standard sales found in {n} rows read (empty or wrong file)')   # NZ12-04: header-only output is never a success
    p = out / 'hmlr_price_paid_by_district_year.csv'
    with p.open('w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['district', 'county', 'year', 'sales', 'median_gbp', 'mean_gbp'])
        for (d, c, y), v in sorted(by.items()): w.writerow([d, c, y, len(v), int(statistics.median(v)), round(sum(v) / len(v))])
    return {'file': p.name, 'rows_read': n, 'groups': len(by)}

def check_output(p: Path, html_ok: bool = False):
    """NZ12-04: 'empty' for a zero-byte file, 'html' for a web page where data was expected, the number of data rows (up to 10)
    for a table (0 = header only), or 'binary' for other formats that cannot be counted here."""
    if not p.exists() or p.stat().st_size == 0: return 'empty'
    nm = p.name.lower()
    try:
        op = (lambda: gzip.open(p, 'rt', encoding='utf-8', errors='replace')) if nm.endswith('.gz') else (lambda: p.open('r', encoding='utf-8', errors='replace'))
        if any(nm.endswith(x) for x in ('.csv', '.csv.gz', '.txt', '.txt.gz', '.tsv', '.html')) or not any(nm.endswith(x) for x in ('.zip', '.tif', '.tiff', '.gpkg', '.xlsx', '.ods', '.nc', '.parquet', '.pdf', '.gz', '.json')):
            with op() as f:
                head = f.read(600)
            if not html_ok and head.lstrip().lower().startswith(('<!doctype', '<html')): return 'html'
            if nm.endswith('.html'): return 'binary'
            with op() as f:
                k = -1
                for k, line in enumerate(f):
                    if k >= 10: break
                rows = max(0, k)   # lines after the header
            return rows
        if nm.endswith('.json'):
            with op() as f: j = json.load(f)
            return len(j) if isinstance(j, (list, dict)) else 'binary'
    except (OSError, ValueError, EOFError): return 'binary'
    return 'binary'

# ---------------------------------------------------------------- driver
def _task(t: dict, raw: Path, out: Path, pts) -> dict:
    """One plan task (download, then reduce). Runs in its own process so the parent can stop it at the time budget."""
    tid = t['id']; rec = {'source': t.get('source'), 'licence': t.get('licence'), 'files': []}
    before = set(p.name for p in out.iterdir() if p.is_file())
    try:
        red = t.get('reduce', 'keep')
        if red == 'hmlr': rec['result'] = hmlr(t['urls'][0], out); rec['status'] = 'reduced'; return rec
        got = []
        for i, u in enumerate(t['urls']):
            d = raw / f"{tid}_{i}{t.get('ext', '')}"
            try: rec['files'].append(fetch_robust(t, i, u, d, red)); got.append(d)   # r39: retries, mirrors and a content check (fetch_robust)
            except Exception as e: rec['files'].append({'url': u, 'error': str(e)[:300]})
        if not got: rec['status'] = 'failed: nothing downloaded'; return rec
        if red == 'keep':
            for d in got:
                if d.stat().st_size <= LIMIT: d.replace(out / d.name)
                else:
                    g = out / (d.name + '.gz')
                    with d.open('rb') as a, gzip.open(g, 'wb', compresslevel=9) as b: b.write(a.read())
                    if g.stat().st_size > LIMIT: g.unlink(); rec.setdefault('dropped', []).append(d.name + ' (over 49 MB even gzipped)')
            rec['status'] = 'kept'
        elif red == 'compact':
            rec['result'] = [compact(d, out, f'{tid}_{i}', t.get('fields')) for i, d in enumerate(got)]; rec['status'] = 'reduced'
        elif red == 'raw_only':
            rec['status'] = 'downloaded for a later task (not kept)'; return rec
        elif red == 'zip_tables':
            rec['result'] = sum((zip_tables(d, out, f'{tid}_{i}') for i, d in enumerate(got)), []); rec['status'] = 'reduced'
        elif red == 'census_grid':
            lau = raw / t['lau_from']
            if not lau.exists(): rec['status'] = 'failed: LAU polygons missing'; return rec
            if not zipfile.is_zipfile(got[0]): rec['status'] = 'failed: census file is not a zip archive'; return rec
            rec['result'] = census_grid(got[0], lau, out); rec['status'] = 'reduced'
        elif red == 'raster_multi':
            rec['result'] = raster_multi(got[0], out, tid, pts, t.get('member'), t.get('expect_layers', 0)); rec['status'] = 'partial' if rec['result']['partial'] else 'reduced'
        elif red == 'index':
            for d in got: d.replace(out / (d.name + '.html')); rec['status'] = 'kept (listing page for a later request)'
        elif red == 'raster_pts':
            rec['result'] = raster_pts(got[0], out, tid, pts, t.get('member'), int(t.get('band', 1))); rec['status'] = 'reduced'
        for d in got:
            if d.exists() and red != 'keep' and not t.get('keep_raw_for'): d.unlink()
        # NZ11-04: complete inputs and non-empty outputs, or the task is not accepted
        opt = set(t.get('optional_urls', []))
        miss = [i for i, f in enumerate(rec['files']) if 'error' in f and i not in opt]
        made = sorted(set(p.name for p in out.iterdir() if p.is_file()) - before)
        rec['output_files'] = made
        st0 = rec.get('status', '')
        if miss and not st0.startswith('failed'): rec['status'] = f'partial: {len(miss)} of {len(t["urls"]) - len(opt)} required downloads failed'
        if red == 'zip_tables' and isinstance(rec.get('result'), list) and not rec['result']: rec['status'] = 'failed: the archive holds no supported tables'
        # NZ12-04: the size limit is applied here, then every surviving output is checked: no web pages, no empty files, tables with observations
        for n in list(made):
            q = out / n
            if q.stat().st_size > LIMIT: q.unlink(); made.remove(n); rec.setdefault('dropped', []).append(n + ' (over the 49 MB limit)')
        rec['output_files'] = made; empty = []
        for n in made:
            v = check_output(out / n, html_ok=red == 'index'); rec.setdefault('rows', {})[n] = v
            if v == 'html' or v == 0 or v == 'empty': empty.append(n)
        if rec.get('status', '').startswith(('kept', 'reduced')):
            if red not in ('raw_only', 'index') and not made: rec['status'] = 'failed: no usable output (nothing extracted or everything dropped)'
            elif empty and len(empty) == len(made): rec['status'] = 'failed: no observations in ' + ', '.join(empty[:4])
            elif empty: rec['status'] = 'partial: no observations in ' + ', '.join(empty[:4])
            elif rec.get('dropped'): rec['status'] = 'partial: ' + '; '.join(rec['dropped'])
    except Exception as e:
        rec['status'] = 'failed: ' + str(e)[:300]
    return rec

def _isolated(t: dict, raw: Path, out: Path, pts, wall: float) -> dict:
    """r22: run a task in a child process with a hard wall-clock limit. r21's collection ran past the job's 30 minutes
    inside a single reduction (budget checks only sat between downloads), so nothing was saved. Now a task that would
    overrun is stopped, its half-written outputs are removed, it is recorded as skipped, and the run still saves the rest."""
    import multiprocessing as mp, queue
    ctx = mp.get_context('fork'); q = ctx.Queue(); before = set(p.name for p in out.iterdir() if p.is_file())
    def child():
        try: q.put(_task(t, raw, out, pts))
        except BaseException as e: q.put({'source': t.get('source'), 'licence': t.get('licence'), 'files': [], 'status': 'failed: ' + str(e)[:300]})
    pr = ctx.Process(target=child, daemon=True); pr.start(); t0 = time.time(); rec = None
    while rec is None:
        try: rec = q.get(timeout=1)
        except queue.Empty:
            if time.time() - t0 > wall or not pr.is_alive():
                if pr.is_alive(): pr.kill()
                pr.join(5)
                for p in out.iterdir():
                    if p.is_file() and p.name not in before: p.unlink()
                for p in raw.glob('*.part'): p.unlink()
                why = f'skipped: time budget (stopped after {round(time.time() - t0)} s)' if time.time() - t0 > wall else 'failed: the task process ended without a result'
                rec = {'source': t.get('source'), 'licence': t.get('licence'), 'files': [], 'status': why}
    pr.join(5)
    return rec

def _checkpoint(status: dict, out: Path) -> None:
    (out / 'RUN_STATUS.json').write_text(json.dumps(status, indent=1), encoding='utf-8')

COMPACT_LIMIT = 45 * 1024 * 1024   # r39 (owner: "the crawl and commit must remain github compliant"): every intake file stays
                                   # below GitHub's 50 MB warning size, as a gzipped CSV of the fields actually used


def compact(src: Path, out: Path, name: str, fields=None) -> dict:
    """A query-service answer (Wikidata SPARQL JSON or Overpass JSON) as a small gzipped CSV: Wikidata entity links become
    their Q identifiers, Overpass elements keep their position and only the listed tags. No values are changed or added."""
    data = json.loads(src.read_text(encoding='utf8')); dest = out / (name + '.csv.gz')
    with gzip.open(dest, 'wt', encoding='utf8', newline='', compresslevel=9) as f:
        w = csv.writer(f); n = 0
        if 'results' in data:
            cols = data['head']['vars']; w.writerow(cols)
            for b in data['results']['bindings']:
                w.writerow([(b[c]['value'].rsplit('/', 1)[-1] if b[c].get('type') == 'uri' and 'wikidata.org/entity/' in b[c]['value'] else b[c]['value']) if c in b else '' for c in cols]); n += 1
        else:
            tags = list(fields or ['name', 'operator', 'product', 'industrial', 'brand'])
            w.writerow(['osm_type', 'osm_id', 'lat', 'lon'] + tags)
            for e in data.get('elements', []):
                c = e.get('center') or e; tg = e.get('tags') or {}
                if c.get('lat') is None: continue
                w.writerow([e.get('type'), e.get('id'), c.get('lat'), c.get('lon')] + [tg.get(k, '') for k in tags]); n += 1
    del data
    if dest.stat().st_size > COMPACT_LIMIT:
        dest.unlink(); return {'file': dest.name, 'rows': n, 'dropped': 'over 45 MB even as a gzipped CSV'}
    return {'file': dest.name, 'rows': n, 'bytes': dest.stat().st_size}


def run(plan: dict, root: Path, out: Path) -> int:
    out.mkdir(parents=True, exist_ok=True); raw = out.parent / 'raw'; raw.mkdir(exist_ok=True)
    status = {'started_at': now(), 'plan_version': plan.get('version'), 'tasks': {}}
    need = {t.get('reduce') for t in plan['tasks']}
    if need & {'census_grid'}: pip('numpy==2.1.3', 'shapely==2.0.6', 'pyogrio==0.10.0', 'geopandas==1.0.1')   # pinned (NZ10-10)
    if need & {'raster_pts', 'raster_multi'}: pip('numpy==2.1.3', 'rasterio==1.4.3', 'pyproj==3.7.0')
    pts = None
    for t in sorted(plan['tasks'], key=lambda t: t.get('order', 50)):
        tid = t['id']
        if left() < 60: status['tasks'][tid] = {'source': t.get('source'), 'licence': t.get('licence'), 'files': [], 'status': 'skipped: time budget'}; continue
        if t.get('reduce') in ('raster_pts', 'raster_multi') and pts is None: pts = places(root)
        status['tasks'][tid] = rec = _isolated(t, raw, out, pts, min(float(t.get('max_seconds', 1e9)), max(MIN_WALL, left() - MARGIN)))   # r39: one task never eats the whole budget
        print(tid, rec.get('status'), round(time.time() - T0), 's', flush=True); _checkpoint(status, out)
    for p in out.iterdir():
        if p.is_file() and p.stat().st_size > LIMIT: p.unlink(); status.setdefault('dropped_over_limit', []).append(p.name)
    # NZ12-04: acceptance is decided after every cleanup: a task whose outputs are gone is not complete
    for tid, rec in status['tasks'].items():
        gone = [n for n in rec.get('output_files', []) if not (out / n).exists()]
        if gone and rec.get('status', '').startswith(('kept', 'reduced', 'partial')):
            rec['status'] = ('failed: every output was removed after reduction (' if len(gone) == len(rec['output_files']) else 'partial: outputs removed after reduction (') + ', '.join(gone[:4]) + ')'
    status['finished_at'] = now(); status['seconds'] = round(time.time() - T0); status['pip'] = LOG
    status['files'] = {p.name: {'bytes': p.stat().st_size, 'sha256': sha(p)} for p in sorted(out.iterdir()) if p.is_file() and p.name != 'RUN_STATUS.json'}   # NZ13-12: the receipt never lists itself
    status['note'] = 'Downloaded once from the listed official sources and reduced without estimation. Not published; folded into a release only after review and tests.'
    st = [v.get('status', '') for v in status['tasks'].values()]
    ok = sum(x.startswith(('kept', 'reduced', 'downloaded')) for x in st); bad = sum(x.startswith(('failed', 'skipped')) for x in st); part = sum(x.startswith('partial') for x in st)
    status['acceptance'] = {'tasks': len(st), 'completed': ok, 'partial': part, 'failed_or_skipped': bad, 'accepted_for_review': bad == 0 and part == 0,
                            'note': 'Raw acquisitions (kept) still need an adapter before any value reaches the site; production_writes stays false.'}
    (out / 'RUN_STATUS.json').write_text(json.dumps(status, indent=1), encoding='utf-8')
    return 0 if status['acceptance']['accepted_for_review'] else (1 if ok else 2)   # NZ11-04: anything incomplete is a non-zero result

if __name__ == '__main__':
    plan = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    raise SystemExit(run(plan, Path(sys.argv[3]) if len(sys.argv) > 3 else Path('.'), Path(sys.argv[2])))
