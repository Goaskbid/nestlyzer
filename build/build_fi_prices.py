# r28: price per m2 of older flats and terraced houses in housing companies, by Finnish municipality, 2025
# (Statistics Finland table 13mx, CC BY 4.0), collected once by the intake workflow (plan 2e4cee731960).
# Shown as a fact; not scored (the scores keep their published inputs). Values Statistics Finland keeps confidential
# ('.' in the table: too few sales) stay empty. The year shown is the latest year with a price, at most two years back.
# Step 1 (only with the intake file): python3 build/build_fi_prices.py --from DIR   (fi_prices_0.px)
# Step 2 (always): adds fi_m2 (EUR per m2), fi_m2_y (year) and fi_sales (sales that year) to data/x/FI.json.
import gzip, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DER = os.path.join(ROOT, 'build', 'source', 'fi_prices_13mx.json.gz')

def reduce(src):
    t = open(os.path.join(src, 'fi_prices_0.px'), encoding='utf-8-sig', errors='replace').read()
    L = lambda k: re.findall(r'"([^"]*)"', re.search(re.escape(k) + r'=(.*?);', t, re.S).group(1))
    yrs, kc, ty, inf = L('VALUES("Vuosi")'), L('CODES("Kunta")'), L('CODES("Talotyyppi")'), L('CODES("Tiedot")')
    data = t[t.index('DATA=') + 5:].replace(';', '').split()
    assert len(data) == len(yrs) * len(kc) * len(ty) * len(inf), 'table shape'
    num = lambda s: None if s.startswith('"') else float(s)
    cell = {}
    i = 0
    for y in yrs:
        for k in kc:
            for b in ty:
                for f in inf:
                    cell[(y, k, b, f)] = num(data[i]); i += 1
    out, last = {}, yrs[-1]
    for k in kc:
        for y in [last, str(int(last) - 1), str(int(last) - 2)]:
            p = cell.get((y, k, '0', 'keskihinta_aritm_nw'))
            if p:
                n = cell.get((y, k, '0', 'lkm_julk20')) or cell.get((y, k, '0', 'lkm_julk19'))
                out[k] = [int(round(p)), int(y), int(n) if n else None]; break
    doc = {'source': 'Statistics Finland, prices of dwellings in housing companies, table 13mx (CC BY 4.0)',
           'url': 'https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__ashi/statfin_ashi_pxt_13mx.px/', 'latest_year': int(last),
           'fields': ['fi_m2', 'fi_m2_y', 'fi_sales'], 'municipalities': dict(sorted(out.items()))}
    with gzip.GzipFile(DER, 'wb', mtime=0) as f: f.write(json.dumps(doc, separators=(',', ':')).encode())
    print('fi prices: derived values for', len(out), 'municipalities')

def apply():
    doc = json.load(gzip.open(DER, 'rt')); M = doc['municipalities']
    c = json.load(open(os.path.join(ROOT, 'data', 'c', 'FI.json'))); xp = os.path.join(ROOT, 'data', 'x', 'FI.json'); x = json.load(open(xp))
    oi = c['cols'].index('oid'); vals = [M.get(str(r[oi]).zfill(3)) for r in c['rows']]
    for k, name in enumerate(doc['fields']): x['cols'][name] = [v[k] if v else None for v in vals]
    json.dump(x, open(xp, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f"fi prices: {sum(1 for v in vals if v)} of {len(vals)} Finnish places carry a price")

if __name__ == '__main__':
    if '--from' in sys.argv: reduce(sys.argv[sys.argv.index('--from') + 1])
    apply()
