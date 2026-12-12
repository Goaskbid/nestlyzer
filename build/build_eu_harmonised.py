#!/usr/bin/env python3
"""r35 (owner, 12 Dec 2026: "harmonise across country and data borders ... be a Datenkrake, ingest much more data and use it
well"): figures with ONE definition for every European municipality, folded in from the official files the intake workflow
collected once (data-intake branches, plans 8c1561ec65d6 and 7b9003ea3c35). Nothing is estimated; a value is left empty when
the source withholds it.

  EU Census 2021, 1 km grid summed per LAU 2024 (Eurostat; reuse with attribution): residents, share under 15, share 65 and
    over, people in work per 100 aged 15 to 64, share without the country's citizenship, share who lived elsewhere one year
    earlier (moved within the country or from abroad) and share who arrived from abroad.
  Degree of urbanisation 2021 (Eurostat DEGURBA, LAU level): 1 city, 2 town or suburb, 3 rural area.
  GISCO healthcare services (Eurostat, compiled from national registers): distance to the nearest hospital, hospitals within
    25 km.
  GISCO education (Eurostat, compiled from national registers): distance to the nearest primary and secondary school
    (ISCED 1 and 2-3); 27 countries publish it.
  DVF (France, Licence Ouverte 2.0): median price per square metre of houses and flats sold, per commune, whole period.

Step 1 (only with the intake files): python3 build/build_eu_harmonised.py --from DIR
Step 2 (always): python3 build/build_eu_harmonised.py   adds the columns to data/x/CC.json. Columns stay empty where a
source has nothing; the build shows them as facts, uses them in the Evidence Lab and in the cross-border comparison.
"""
import csv, gzip, json, math, os, sys, statistics

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DER = os.path.join(ROOT, 'build', 'source', 'eu_harmonised_2021.json.gz')
FIELDS = ['c21_pop', 'c21_kids', 'c21_old', 'c21_work', 'c21_foreign', 'c21_moved', 'c21_abroad', 'degurba', 'hosp_km', 'hosp25', 'school1_km', 'school2_km', 'dvf_m2']
EU = ['AL', 'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK']


def gid(cc, oid):
    return [cc + '_' + str(oid), cc + '_' + cc + str(oid)]


def places():
    import subprocess
    js = "const N=require('./src/data.js');const out={};for(const cc of %s){let c;try{c=require('./data/c/'+cc+'.json')}catch(e){continue}const r=N.hydrate(c);out[cc]=r.filter(x=>!x.superseded).map(x=>[x.oid,x.lat,x.lon,x.gisco||''])}process.stdout.write(JSON.stringify(out))" % json.dumps(EU)
    return json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


class Grid:
    def __init__(self, pts, cell=0.25):
        self.c, self.g = cell, {}
        for p in pts: self.g.setdefault((int(p[0] // cell), int(p[1] // cell)), []).append(p)

    def near(self, lat, lon, maxkm):
        r = int(math.ceil(maxkm / (111 * self.c))) + 1; i0, j0 = int(lat // self.c), int(lon // self.c); best, n = None, 0
        for i in range(i0 - r, i0 + r + 1):
            for j in range(j0 - r, j0 + r + 1):
                for p in self.g.get((i, j), ()):
                    d = hav(lat, lon, p[0], p[1])
                    if d <= maxkm: n += 1
                    if best is None or d < best: best = d
        return best, n


def hav(a, b, c, d):
    p = math.pi / 180; x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(min(1, x)))


def num(v):
    try: return float(v)
    except (TypeError, ValueError): return None


def reduce(src):
    P = places(); out = {}
    # census: a variable counts only when at most 10% of the LAU's grid cells withhold it
    cen = {}
    with gzip.open(os.path.join(src, 'census.csv.gz'), 'rt', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            cells = num(r['cells']) or 0
            def v(k):
                x, miss = num(r[k]), num(r[k + '_cells_missing']) or 0
                return x if x is not None and cells and miss <= 0.1 * cells else None
            T = v('T')
            if not T or T < 50: continue
            k15, k65, k1564, emp, eu, oth, chi, cho = v('Y_LT15'), v('Y_GE65'), v('Y_1564'), v('EMP'), v('EU_OTH'), v('OTH'), v('CHG_IN'), v('CHG_OUT')
            cen[r['GISCO_ID']] = [round(T), pct(k15, T), pct(k65, T), pct(emp, k1564), pct((eu or 0) + (oth or 0), T) if eu is not None and oth is not None else None,
                                  pct((chi or 0) + (cho or 0), T) if chi is not None and cho is not None else None, pct(cho, T)]
    deg = {}
    with gzip.open(os.path.join(src, 'degurba.csv.gz'), 'rt', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            if r['DGURBA'] in ('1', '2', '3'): deg[r['GISCO_ID']] = int(r['DGURBA'])
    hosp, s1, s2 = [], [], []
    for r in csv.DictReader(open(os.path.join(src, 'eu_healthcare_0.csv'), encoding='utf-8-sig')):
        a, b = num(r['lat']), num(r['lon'])
        if a is not None and b is not None: hosp.append((a, b))
    edu_cc = set()
    for r in csv.DictReader(open(os.path.join(src, 'eu_education_0.csv'), encoding='utf-8-sig')):
        a, b, L = num(r['lat']), num(r['lon']), r['levels']
        if a is None or b is None: continue
        edu_cc.add(r['cntr_id'])
        lv = set(L.replace(',', '-').split('-'))
        if '1' in lv: s1.append((a, b))
        if '2' in lv or '3' in lv: s2.append((a, b))
    hosp_cc = set()
    for r in csv.DictReader(open(os.path.join(src, 'eu_healthcare_0.csv'), encoding='utf-8-sig')): hosp_cc.add(r['cntr_id'])
    GH, G1, G2 = Grid(hosp), Grid(s1), Grid(s2)
    dvf = {}
    for r in csv.DictReader(open(os.path.join(src, 'fr_dvf_0.csv'), encoding='utf-8')):
        if r['echelle_geo'] != 'commune': continue
        n, m = num(r['nb_ventes_whole_apt_maison']), num(r['med_prix_m2_whole_apt_maison'])
        if n and n >= 5 and m: dvf[r['code_geo']] = round(m)
    for cc, rows in P.items():
        for oid, lat, lon, g in rows:
            keys = ([g] if g else []) + gid(cc, oid); c = next((cen[k] for k in keys if k in cen), None); d = next((deg[k] for k in keys if k in deg), None)
            row = (c or [None] * 7) + [d]
            if lat is not None and cc in hosp_cc:
                b, n = GH.near(lat, lon, 60); row += [round(b, 1) if b is not None else None, n if b is not None else None]
            else: row += [None, None]
            if lat is not None and cc in edu_cc:
                b1, _ = G1.near(lat, lon, 25); b2, _ = G2.near(lat, lon, 40)
                row += [round(b1, 1) if b1 is not None else None, round(b2, 1) if b2 is not None else None]
            else: row += [None, None]
            row.append(dvf.get(str(oid)) if cc == 'FR' else None)
            if any(v is not None for v in row): out[cc + ':' + str(oid)] = row
    doc = {'fields': FIELDS, 'sources': {
        'census': 'Eurostat, EU Census 2021 population grids (1 km), summed per LAU 2024 by the intake workflow',
        'degurba': 'Eurostat, Degree of urbanisation (DEGURBA) 2021, LAU level',
        'health': 'Eurostat GISCO, healthcare services (hospitals), compiled from national registers, %d sites, %d countries' % (len(hosp), len(hosp_cc)),
        'education': 'Eurostat GISCO, education facilities, compiled from national registers, %d countries' % len(edu_cc),
        'dvf': 'DGFiP, Demandes de valeurs foncieres (DVF), statistics by commune, Licence Ouverte 2.0'}, 'places': out}
    with gzip.GzipFile(DER, 'wb', mtime=0) as f: f.write(json.dumps(doc, separators=(',', ':')).encode())
    print('eu harmonised: %d places; census %d LAUs, degurba %d, hospitals %d, schools %d/%d, dvf %d' % (len(out), len(cen), len(deg), len(hosp), len(s1), len(s2), len(dvf)))


def pct(a, b):
    return round(100 * a / b, 1) if a is not None and b else None


def apply():
    doc = json.load(gzip.open(DER, 'rt')); D = doc['places']; F = doc['fields']; tot = 0
    for cc in EU:
        cp, xp = os.path.join(ROOT, 'data', 'c', cc + '.json'), os.path.join(ROOT, 'data', 'x', cc + '.json')
        if not (os.path.exists(cp) and os.path.exists(xp)): continue
        c = json.load(open(cp)); x = json.load(open(xp)); oi = c['cols'].index('oid')
        vals = [D.get(cc + ':' + str(r[oi])) for r in c['rows']]
        for i, k in enumerate(F):
            col = [v[i] if v else None for v in vals]
            if any(v is not None for v in col): x['cols'][k] = col
            else: x['cols'].pop(k, None)
        tot += sum(1 for v in vals if v)
        json.dump(x, open(xp, 'w'), separators=(',', ':'), ensure_ascii=False)
    print('eu harmonised: applied to', tot, 'places')


if __name__ == '__main__':
    if '--from' in sys.argv: reduce(sys.argv[sys.argv.index('--from') + 1])
    apply()
