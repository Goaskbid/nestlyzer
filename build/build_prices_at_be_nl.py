# r29: official home and land prices for Austria, Belgium and the Netherlands, collected once by the intake workflow
# (plan 2e4cee731960). Shown as facts on place pages, in the app and on the Atlas; never scored (the scores keep their
# published inputs). Licences, confirmed 6 Dec 2026:
#   Austria  STATISTIK AUSTRIA, Immobiliendurchschnittspreise 2025: reuse, also commercial, with the source "STATISTIK AUSTRIA" cited
#            and the content reproduced accurately (statistik.at, website information, copyright). Transactions 2021-2025 at 2025 prices.
#   Belgium  Statbel, real estate prices by municipality: CC BY 4.0 (statbel.fgov.be/en/cc-40)
#   Netherlands CBS table 85036NED, average WOZ value of homes on 1 January: CC BY 4.0 (stated in the table's catalogue)
# Step 1 (only with the intake files): python3 build/build_prices_at_be_nl.py --from DIR
# Step 2 (always): adds the columns to data/x/AT.json, BE.json and NL.json.
import csv, gzip, io, json, os, re, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DER = os.path.join(ROOT, 'build', 'source', 'prices_at_be_nl.json.gz')
FIELDS = {'AT': ['at_land_m2', 'at_flat_m2'], 'BE': ['be_house_med', 'be_flat_med', 'be_y', 'be_n'], 'NL': ['nl_woz', 'nl_woz_y']}

def num(v):
    try:
        f = float(v)
        return None if f != f else f
    except (TypeError, ValueError):
        return None

def austria(src):
    import pandas as pd
    land, bez_name = {}, {}
    for sheet, v in pd.read_excel(os.path.join(src, 'at_prices_0.ods'), engine='odf', sheet_name=None, header=None).items():
        bnr = None
        for row in v.itertuples(index=False):
            a, b, g, name, p = (list(row) + [None] * 5)[:5]
            if num(a) and isinstance(b, str): bnr = str(int(num(a))); bez_name[re.sub(r'(\s*\d+\))+$', '', b).strip().lower()] = bnr
            if num(g) and num(p): land[str(int(num(g)))] = int(round(num(p)))
    flat = {}
    for sheet, v in pd.read_excel(os.path.join(src, 'at_prices_2.ods'), engine='odf', sheet_name=None, header=None).items():
        for row in v.itertuples(index=False):
            r = list(row)
            if len(r) < 10 or not isinstance(r[0], str): continue
            k = re.sub(r'(\s*\d+\))+$', '', r[0]).strip().lower()
            if k in bez_name and num(r[8]): flat[bez_name[k]] = int(round(num(r[8])))   # built from 1991, 59 to 81 m2
    # Vienna is one municipality made of 23 districts; Statistik Austria publishes district averages only. Vienna gets the
    # median of its district averages, and the page says so.
    import statistics
    vl = [int(round(num(r[4]))) for r in pd.read_excel(os.path.join(src, 'at_prices_0.ods'), engine='odf', sheet_name='Wien', header=None).itertuples(index=False) if num(r[0]) and str(int(num(r[0]))).startswith('9') and num(r[4])]
    vf = [int(round(num(r[8]))) for r in pd.read_excel(os.path.join(src, 'at_prices_2.ods'), engine='odf', sheet_name='Wien', header=None).itertuples(index=False)
          if isinstance(r[0], str) and r[0].strip().startswith('Wien') and len(r) > 8 and num(r[8])]   # Vienna's middle band is 54 to 77 m2
    if vl: land['90001'] = int(statistics.median(vl))
    if vf: flat['900'] = int(statistics.median(vf))
    return {'land': land, 'flat_by_district': flat, 'vienna_districts': [len(vl), len(vf)]}

def belgium(src):
    import pandas as pd
    v = pd.read_excel(os.path.join(src, 'be_prices_0.xlsx'), sheet_name='Par commune', header=None)
    best = {}
    for row in v.itertuples(index=False):
        r = list(row)
        if not num(r[0]) or str(r[3]) != 'Y' or not num(r[2]): continue
        code, y = str(int(num(r[0]))), int(num(r[2]))
        n_house, med_house, n_flat, med_flat = num(r[5]), num(r[6]), num(r[20]), num(r[21])
        if not (n_house and n_house >= 10 and med_house): continue
        if code not in best or y > best[code][2]:
            best[code] = [int(med_house), int(med_flat) if med_flat and n_flat and n_flat >= 10 else None, y, int(n_house)]
    return best

def netherlands(src):
    z = zipfile.ZipFile(os.path.join(src, 'nl_woz_0.zip'))
    cat = z.read('Catalog.csv').decode('utf-8-sig'); assert 'creativecommons.org/licenses/by/4.0' in cat
    out = {}
    for r in csv.DictReader(io.TextIOWrapper(z.open('Observations.csv'), 'utf-8-sig'), delimiter=';'):
        if r['Eigendom'] != 'T001132' or not r['RegioS'].startswith('GM') or not num(r['Value']): continue
        y = int(r['Perioden'][:4]); code = r['RegioS'].strip()
        if code not in out or y > out[code][1]: out[code] = [int(num(r['Value']) * 1000), y]
    return out

def reduce(src):
    doc = {'AT': austria(src), 'BE': belgium(src), 'NL': netherlands(src), 'fields': FIELDS,
           'sources': {'AT': 'STATISTIK AUSTRIA, Immobiliendurchschnittspreise 2025 (transactions 2021-2025 at 2025 prices)',
                       'BE': 'Statbel, real estate prices by municipality (CC BY 4.0)',
                       'NL': 'CBS, table 85036NED, average WOZ value of homes on 1 January (CC BY 4.0)'}}
    with gzip.GzipFile(DER, 'wb', mtime=0) as f: f.write(json.dumps(doc, separators=(',', ':'), sort_keys=True).encode())
    print('prices: AT land', len(doc['AT']['land']), 'AT districts', len(doc['AT']['flat_by_district']), 'BE', len(doc['BE']), 'NL', len(doc['NL']))

def apply():
    doc = json.load(gzip.open(DER, 'rt'))
    for cc in ['AT', 'BE', 'NL']:
        c = json.load(open(os.path.join(ROOT, 'data', 'c', cc + '.json'))); xp = os.path.join(ROOT, 'data', 'x', cc + '.json'); x = json.load(open(xp))
        ids = [str(r[c['cols'].index('oid')]) for r in c['rows']]
        if cc == 'AT':
            vals = [[doc['AT']['land'].get(i), doc['AT']['flat_by_district'].get(i[:3])] for i in ids]
        else:
            vals = [doc[cc].get(i) or [None] * len(FIELDS[cc]) for i in ids]
        for k, name in enumerate(FIELDS[cc]): x['cols'][name] = [v[k] for v in vals]
        json.dump(x, open(xp, 'w'), separators=(',', ':'), ensure_ascii=False)
        print(f'prices {cc}: {sum(1 for v in vals if v[0] is not None)} of {len(vals)} places carry a price')

if __name__ == '__main__':
    if '--from' in sys.argv: reduce(sys.argv[sys.argv.index('--from') + 1])
    apply()
