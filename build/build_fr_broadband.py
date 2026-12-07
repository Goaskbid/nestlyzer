# r28: fixed broadband in every French commune, from Arcep "Ma connexion internet" (Licence Ouverte 2.0), status 30 June 2026,
# collected once by the intake workflow (plan 2e4cee731960). For each commune: the share of premises (logements and
# locaux) that can order at least 100 Mbit/s, and the share that can order fibre to the home (FTTH).
# Step 1 (only with the intake files): python3 build/build_fr_broadband.py --from DIR  (fr_broadband_1.csv, fr_broadband_2.csv)
# Step 2 (always): adds bb100_pct and ftth_pct to data/x/FR.json. Communes without Arcep figures keep empty cells.
import csv, gzip, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DER = os.path.join(ROOT, 'build', 'source', 'fr_broadband_arcep_2026q2.json.gz')

def reduce(src):
    out = {}
    for fn, col in [('fr_broadband_1.csv', 'elig_thd100'), ('fr_broadband_2.csv', 'elig_ftth')]:
        with open(os.path.join(src, fn), encoding='utf-8-sig') as f:
            for row in csv.DictReader(f, delimiter=';'):
                if row.get('type') != 'all': continue
                try: n, e = int(row['nbr']), int(row[col])
                except (ValueError, KeyError): continue
                if n <= 0 or e < 0 or e > n: continue
                out.setdefault(row['code_insee'], [None, None])[0 if col == 'elig_thd100' else 1] = round(100 * e / n)
    doc = {'source': 'Arcep, Ma connexion internet, statistics by commune (Licence Ouverte / Open Licence 2.0)', 'status': '2026-06-30',
           'url': 'https://data.arcep.fr/fixe/maconnexioninternet/statistiques/last/commune/', 'fields': ['bb100_pct', 'ftth_pct'],
           'communes': dict(sorted(out.items()))}
    with gzip.GzipFile(DER, 'wb', mtime=0) as f: f.write(json.dumps(doc, separators=(',', ':')).encode())
    print('fr broadband: derived values for', len(out), 'communes')

def apply():
    doc = json.load(gzip.open(DER, 'rt')); C = doc['communes']
    c = json.load(open(os.path.join(ROOT, 'data', 'c', 'FR.json'))); xp = os.path.join(ROOT, 'data', 'x', 'FR.json'); x = json.load(open(xp))
    oi = c['cols'].index('oid'); vals = [C.get(str(r[oi])) for r in c['rows']]
    for k, name in enumerate(doc['fields']): x['cols'][name] = [v[k] if v else None for v in vals]
    json.dump(x, open(xp, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f"fr broadband: {sum(1 for v in vals if v)} of {len(vals)} French places carry Arcep figures")

if __name__ == '__main__':
    if '--from' in sys.argv: reduce(sys.argv[sys.argv.index('--from') + 1])
    apply()
