#!/usr/bin/env python3
"""r20 (audit NZ10-03/04/05/09): fault fixtures for the one-time data intake (build/collect/reduce_r20.py). Offline,
synthetic inputs only. Unknown stays unknown (never zero), rasters are read only where they have data and only from the
member the plan names, short or error downloads are refused, a partial monthly set is marked partial, an all-failed run
fails, superseded municipalities are not sampled.   python3 tests/test_intake_r20.py"""
import time, csv, gzip, importlib.util, io, json, os, pathlib, sys, tempfile, zipfile
from unittest.mock import patch
R = pathlib.Path(__file__).resolve().parents[1]
c = {}
try:
    import numpy as np, geopandas as gpd, rasterio
    from shapely.geometry import box
    from rasterio.transform import from_origin
except Exception as e:   # the libraries are installed on the runner by the intake itself; locally they may be missing
    print('SKIP intake fixtures: ' + str(e)); print('INTAKE TEST: PASS (skipped, geospatial libraries not installed)'); sys.exit(0)
spec = importlib.util.spec_from_file_location('intake', R / 'build/collect/reduce_r20.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
T = pathlib.Path(tempfile.mkdtemp())
rows = lambda p: list(csv.DictReader(gzip.open(p, 'rt', newline='')))
def tif(p, val, w=2, h=2, nodata=None):
    with rasterio.open(p, 'w', driver='GTiff', height=h, width=w, count=1, dtype='float32', crs='EPSG:4326', transform=from_origin(0, 2, 1, 1), nodata=nodata) as ds: ds.write(np.full((1, h, w), val, dtype='float32'))
# census: suppressed cells stay unknown, a complete variable is summed, a measured zero stays zero
lau = T / 'lau.gpkg'; gpd.GeoDataFrame({'GISCO_ID': ['XX_1']}, geometry=[box(4000000, 3000000, 4003000, 3001000)], crs='EPSG:3035').to_file(lau, driver='GPKG')
z = T / 'g.zip'
with zipfile.ZipFile(z, 'w') as f: f.writestr('g.csv', 'GRD_ID,CNTR_ID,T,AGE_65,EMP,ZERO\nCRS3035RES1000mN3000000E4000000,XX,100,-9999,30,0\nCRS3035RES1000mN3000000E4001000,XX,200,-9999,-9999,0\n')
o = rows(T / m.census_grid(z, lau, T)['file'])[0]
c['census: all-suppressed variable is empty, not 0'] = o['AGE_65'] == '' and o['AGE_65_cells_missing'] == '2'
c['census: partly suppressed variable is empty with its counts (1 ok, 1 missing)'] = o['EMP'] == '' and o['EMP_cells_ok'] == '1' and o['EMP_cells_missing'] == '1'
c['census: complete variable summed (300), measured zero kept (0.0)'] = o['T'] == '300.0' and o['ZERO'] == '0.0'
# raster: outside the bounds is missing; the member is chosen by the plan, never by size
f = T / 'k.tif'; tif(f, 12)
r = m.raster_pts(f, T, 'k', [('XX:in', 'x', 1.5, 0.5), ('XX:out', 'y', 40.0, 40.0)]); o = rows(T / r['file'])
c['raster: a point outside the raster is missing, not 0'] = [x['place_id'] for x in o] == ['XX:in'] and r['places_missing'] == 1
tif(T / 'concentration.tif', 12); tif(T / 'uncertainty.tif', 99, 4, 4); za = T / 'air.zip'
with zipfile.ZipFile(za, 'w') as zz:
    for n in ('concentration.tif', 'uncertainty.tif'): zz.write(T / n, n)
try: m.raster_pts(za, T, 'air', [('XX:t', 't', 1.5, 0.5)]); c['raster: no member pattern is refused'] = False
except ValueError: c['raster: no member pattern is refused'] = True
r = m.raster_pts(za, T, 'air2', [('XX:t', 't', 1.5, 0.5)], member=r'^concentration\.tif$')
c['raster: the named member is read (12, not the larger 99)'] = float(rows(T / r['file'])[0]['value']) == 12
# r21 (NZ11-05): the plan's NO2 pattern never picks an uncertainty layer; band 2 is read; scale and offset are applied
import json as _j
plan = _j.load(open(R / 'build/collect/acquisition_plan.json')); no2 = [t for t in plan['tasks'] if t['id'] == 'eu_no2'][0]['member']
tif(T / 'no2_uncertainty.tif', 99); zu = T / 'unc.zip'
with zipfile.ZipFile(zu, 'w') as zz: zz.write(T / 'no2_uncertainty.tif', 'no2_uncertainty.tif')
try: m.raster_pts(zu, T, 'u', [('XX:t', 't', 1.5, 0.5)], member=no2); c['raster: an archive with only an uncertainty layer is refused'] = False
except ValueError: c['raster: an archive with only an uncertainty layer is refused'] = True
b2 = T / 'two.tif'
with rasterio.open(b2, 'w', driver='GTiff', height=2, width=2, count=2, dtype='float32', crs='EPSG:4326', transform=from_origin(0, 2, 1, 1)) as ds: ds.write(np.stack([np.full((2, 2), 1, 'float32'), np.full((2, 2), 2, 'float32')]))
r = m.raster_pts(b2, T, 'b2', [('XX:t', 't', 1.5, 0.5)], band=2)
c['raster: band 2 of a two-band raster is read (2)'] = float(rows(T / r['file'])[0]['value']) == 2
so = T / 'so.tif'
with rasterio.open(so, 'w', driver='GTiff', height=2, width=2, count=1, dtype='float32', crs='EPSG:4326', transform=from_origin(0, 2, 1, 1)) as ds: ds.write(np.full((1, 2, 2), 120, 'float32')); ds.scales = (0.1,); ds.offsets = (-5,)
r = m.raster_pts(so, T, 'so', [('XX:t', 't', 1.5, 0.5)])
c['raster: scale 0.1 and offset -5 turn 120 into 7'] = abs(float(rows(T / r['file'])[0]['value']) - 7) < 1e-6 and r['scale'] == 0.1
# monthly set: fewer layers than expected is partial
zm = T / 'months.zip'
with zipfile.ZipFile(zm, 'w') as zz:
    for mo in range(1, 13): p = T / f'wc_{mo:02d}.tif'; tif(p, mo); zz.write(p, p.name)
with patch.object(m, 'left', side_effect=[100, 40] + [40] * 20): r = m.raster_multi(zm, T, 'mon', [('XX:t', 't', 1.5, 0.5)], member=r'wc_\d{2}\.tif$', expect=12)
c['monthly: an interrupted set is marked partial'] = r['partial'] is True and len(r['layers']) < 12
# downloads: truncated and error bodies are refused
class Resp(io.BytesIO):
    def __init__(s, b, h): super().__init__(b); s.headers = h
    def __enter__(s): return s
    def __exit__(s, *a): return False
with patch.object(m.urllib.request, 'urlopen', return_value=Resp(b'a,b\n1,2\n', {'Content-Type': 'text/csv', 'Content-Length': '1000'})):
    try: m.fetch('https://example.invalid/x.csv', T / 'x.csv'); c['download: truncated file refused'] = False
    except ValueError: c['download: truncated file refused'] = True
with patch.object(m.urllib.request, 'urlopen', return_value=Resp(b'{"error":"quota"}', {'Content-Type': 'application/json'})):
    try: m.fetch('https://example.invalid/x.json', T / 'x.json'); c['download: error body refused'] = False
    except ValueError: c['download: error body refused'] = True
# an all-failed run fails
with patch.object(m.urllib.request, 'urlopen', side_effect=OSError('down')):
    code = m.run({'version': 't', 'tasks': [{'id': 'a', 'urls': ['https://example.invalid/a.csv'], 'reduce': 'keep'}]}, R, T / 'run')
c['run: all tasks failed gives a non-zero exit and accepted_for_review false'] = code == 2 and json.loads((T / 'run' / 'RUN_STATUS.json').read_text())['acceptance']['accepted_for_review'] is False
# superseded municipalities are not current places
# r21 (NZ11-04, NZ11-12): partial inputs, empty extractions and dropped outputs are never accepted; archive members never overwrite
def fake_fetch(u, d, **k):
    if 'bad' in u: raise OSError('down')
    if u.endswith('.zip'):
        with zipfile.ZipFile(d, 'w') as z:
            if 'empty' in u: z.writestr('readme.pdf', b'%PDF')
            else: z.writestr('a/t.csv', 'x\n1\n'); z.writestr('b/t.csv', 'x\n2\n')
    else: d.write_bytes(b'x,y\n1,2\n')
    return {'url': u, 'bytes': d.stat().st_size}
with patch.object(m, 'fetch', side_effect=fake_fetch):
    code = m.run({'version': 't', 'tasks': [{'id': 'p', 'urls': ['https://e.invalid/ok.csv', 'https://e.invalid/bad.csv'], 'reduce': 'keep'}]}, R, T / 'r1')
    st = json.loads((T / 'r1' / 'RUN_STATUS.json').read_text())
    c['intake: one of two required downloads failing is partial and non-zero'] = code != 0 and st['tasks']['p']['status'].startswith('partial') and not st['acceptance']['accepted_for_review']
    code = m.run({'version': 't', 'tasks': [{'id': 'z', 'urls': ['https://e.invalid/empty.zip'], 'reduce': 'zip_tables'}]}, R, T / 'r2')
    st = json.loads((T / 'r2' / 'RUN_STATUS.json').read_text())
    c['intake: an archive with no supported tables is a failure'] = code != 0 and st['tasks']['z']['status'].startswith('failed') and not st['acceptance']['accepted_for_review']
    code = m.run({'version': 't', 'tasks': [{'id': 'y', 'urls': ['https://e.invalid/two.zip'], 'reduce': 'zip_tables'}]}, R, T / 'r3')
    st = json.loads((T / 'r3' / 'RUN_STATUS.json').read_text())
    c['intake: equal file names in different archive folders are both kept'] = code == 0 and len(st['tasks']['y']['output_files']) == 2
    old = m.LIMIT; m.LIMIT = 3
    code = m.run({'version': 't', 'tasks': [{'id': 'k', 'urls': ['https://e.invalid/big.csv'], 'reduce': 'keep'}]}, R, T / 'r4')
    m.LIMIT = old; st = json.loads((T / 'r4' / 'RUN_STATUS.json').read_text())
    c['intake: a task whose only output is dropped is not accepted'] = code != 0 and not st['tasks']['k']['status'].startswith('kept') and not st['acceptance']['accepted_for_review']
# r22: a task that would run past the time budget is stopped; its half-written output is removed and the rest is saved
def slow_fetch(u, d, **k):
    if 'slow' in u:
        d.write_bytes(b'x\n'); (d.parent.parent / 'r5' / 'half.csv').write_bytes(b'half'); time.sleep(30)
    d.write_bytes(b'x,y\n1,2\n'); return {'url': u, 'bytes': d.stat().st_size}
with patch.object(m, 'fetch', side_effect=slow_fetch):
    oldw, oldm = m.MIN_WALL, m.MARGIN; m.MIN_WALL, m.MARGIN = 2.0, 10**9; t0 = time.time()
    code = m.run({'version': 't', 'tasks': [{'id': 's', 'order': 1, 'urls': ['https://e.invalid/slow.csv'], 'reduce': 'keep'},
                                            {'id': 'f', 'order': 2, 'urls': ['https://e.invalid/fast.csv'], 'reduce': 'keep'}]}, R, T / 'r5')
    m.MIN_WALL, m.MARGIN = oldw, oldm; st = json.loads((T / 'r5' / 'RUN_STATUS.json').read_text())
    c['intake: an overrunning task is stopped within its window and recorded as skipped'] = time.time() - t0 < 15 and st['tasks']['s']['status'].startswith('skipped: time budget')
    c['intake: the stopped task leaves no half-written output'] = not (T / 'r5' / 'half.csv').exists()
    c['intake: the next task still runs and is saved'] = st['tasks']['f']['status'] == 'kept' and (T / 'r5' / 'f_0').exists() and code != 0
# NZ12-04 / NZ12-08: unusable outputs are never accepted; archive members never overwrite each other
class _Resp(io.BytesIO):
    def __init__(self, body, ct): super().__init__(body); self.headers = {'Content-Type': ct}
    def __enter__(self): return self
    def __exit__(self, *a): return False
for nm, body, ct in [('html', b'<!DOCTYPE html><html><body>Service unavailable</body></html>', 'text/html'), ('empty', b'', 'text/csv')]:
    (T / ('h_' + nm)).mkdir()
    with patch.object(m.urllib.request, 'urlopen', return_value=_Resp(body, ct)):
        code = m.run({'version': 't', 'tasks': [{'id': 'hmlr', 'urls': ['https://e.invalid/pp.csv'], 'reduce': 'hmlr'}]}, R, T / ('h_' + nm))
    st = json.loads((T / ('h_' + nm) / 'RUN_STATUS.json').read_text())
    c[f'intake: price paid {nm} response fails, is not accepted and leaves no table'] = code != 0 and st['tasks']['hmlr']['status'].startswith('failed') and not st['acceptance']['accepted_for_review'] and not (T / ('h_' + nm) / 'hmlr_price_paid_by_district_year.csv').exists()
hdr = T / 'hdr.csv'; hdr.write_text('place_id,value\n'); c['intake: a header-only table counts as zero observations'] = m.check_output(hdr) == 0
pg = T / 'pg.csv'; pg.write_text('<!doctype html><p>error</p>'); c['intake: a web page saved as a table is recognised'] = m.check_output(pg) == 'html'
def dbf(val):
    import struct
    fld = b'VAL'.ljust(11, b'\0') + b'C' + b'\0' * 4 + bytes([3]) + b'\0' * 15
    hdr0 = struct.pack('<BBBBIHH20x', 3, 26, 1, 1, 1, 32 + 32 + 1, 1 + 3)
    return hdr0 + fld + b'\x0d' + b' ' + val.encode().ljust(3) + b'\x1a'
zp = T / 'coll.zip'
with zipfile.ZipFile(zp, 'w') as z: z.writestr('a/b.dbf', dbf('1')); z.writestr('a~b.dbf', dbf('2'))
(T / 'coll').mkdir(); made = m.zip_tables(zp, T / 'coll', 'x')
vals = sorted(gzip.open(T / 'coll' / f, 'rt').read().split()[-1] for f in made)
c['intake: a/b.dbf and a~b.dbf become two distinct tables (1 and 2)'] = len(set(made)) == 2 and vals == ['1', '2']
c['intake: the receipt does not list itself with a stale digest'] = 'RUN_STATUS.json' not in json.loads((T / 'r5' / 'RUN_STATUS.json').read_text()).get('files', {})
P = m.places(R); ids = {p[0] for p in P}
d = json.load(open(R / 'data/c/CH.json')); ci = {k: i for i, k in enumerate(d['cols'])}
sup = {'CH:' + str(r[ci['oid']]) for r in d['rows'] if r[ci['sup']]}
c[f'places: {len(sup)} superseded Swiss municipalities are not sampled'] = not (ids & sup) and len(P) > 140000
for k, v in c.items(): print(('ok   ' if v else 'FAIL ') + k)
ok = all(c.values()); print('INTAKE TEST:', 'PASS' if ok else 'FAIL', f'({sum(c.values())} of {len(c)} passed)'); sys.exit(0 if ok else 1)
