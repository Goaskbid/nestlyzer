# r28: measured climate for every place, from WorldClim 2.1 monthly normals 1970-2000 at 10 arc-minutes (about 18 km),
# Fick and Hijmans (2017), International Journal of Climatology 37(12), CC BY 4.0. Collected once by the intake workflow
# (plan 2e4cee731960) as the grid value at each place's centre point.
#
# Step 1 (only when the intake files are given): reduce the five monthly files to a small derived file in the repository:
#   python3 build/build_worldclim.py --from DIR   (DIR holds wc_{tavg,tmax,tmin,prec,srad}_at_places.csv.gz)
# Step 2 (always): add four columns to data/x/<CC>.json:
#   wc_hi  mean daily high of the warmest month, degrees C
#   wc_lo  mean daily low of the coldest month, degrees C
#   wc_pr  precipitation in a year, mm (to 10 mm)
#   wc_sun solar radiation, annual mean, tenths of kWh per m2 per day
# Nothing is estimated: a place without a grid value (open water, a few islands) keeps empty cells.
import csv, gzip, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DER = os.path.join(ROOT, 'build', 'source', 'worldclim_places.json.gz')
COLS = ['wc_hi', 'wc_lo', 'wc_pr', 'wc_sun']

def reduce(src):
    V = {}
    for v in ['tmax', 'tmin', 'prec', 'srad']:
        with gzip.open(os.path.join(src, f'wc_{v}_at_places.csv.gz'), 'rt') as f:
            r = csv.reader(f); next(r)
            for row in r:
                if len(row) != 13 or any(x == '' for x in row[1:]): continue
                V.setdefault(row[0], {})[v] = [float(x) for x in row[1:]]
    out = {}
    for pid, d in V.items():
        if len(d) != 4: continue
        hi, lo, pr, sr = max(d['tmax']), min(d['tmin']), sum(d['prec']), sum(d['srad']) / 12 / 3600
        if not (-60 < lo <= hi < 60 and 0 <= pr < 15000 and 0 < sr < 12): continue
        out[pid] = [round(hi), round(lo), int(round(pr / 10) * 10), round(sr * 10)]
    doc = {'source': 'WorldClim 2.1 monthly climate normals 1970-2000, 10 arc-minutes (about 18 km); Fick and Hijmans (2017); CC BY 4.0',
           'url': 'https://www.worldclim.org/data/worldclim21.html', 'collected': 'intake plan 2e4cee731960 (5 Dec 2026)',
           'fields': COLS, 'places': dict(sorted(out.items()))}
    with gzip.GzipFile(DER, 'wb', mtime=0) as f: f.write(json.dumps(doc, separators=(',', ':')).encode())
    print('worldclim: derived values for', len(out), 'places')

def apply():
    doc = json.load(gzip.open(DER, 'rt')); P = doc['places']; n = m = 0
    for fn in sorted(os.listdir(os.path.join(ROOT, 'data', 'x'))):
        if not fn.endswith('.json'): continue
        cc = fn[:-5]; xp = os.path.join(ROOT, 'data', 'x', fn); cp = os.path.join(ROOT, 'data', 'c', fn)
        if not os.path.exists(cp): continue
        c = json.load(open(cp)); x = json.load(open(xp)); oi = c['cols'].index('oid')
        vals = [P.get(cc + ':' + str(r[oi])) for r in c['rows']]
        for k, name in enumerate(COLS): x['cols'][name] = [v[k] if v else None for v in vals]
        n += len(vals); m += sum(1 for v in vals if v)
        json.dump(x, open(xp, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f'worldclim: {m} of {n} places carry measured climate')

if __name__ == '__main__':
    if '--from' in sys.argv: reduce(sys.argv[sys.argv.index('--from') + 1])
    apply()
