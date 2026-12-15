#!/usr/bin/env python3
"""r40 Evidence Lab (owner, 14 Dec 2026: "check where the industries are really building and where they are downsizing ... no
manual inputs ... it must be global ... strengthen evidence for all our profiles and visualise this nicely ... add it to the maps").

Input: one yearly intake folder (the gzipped CSVs the one-off collection writes, build/collect/reduce_r20.py 'compact'):
  wd_plants_0, wd_plant_products_0, wd_companies_0, wd_industry_labels_0 (Wikidata, CC0), osm_luxury_stores_0, osm_intl_schools_0,
  osm_coworking_0, osm_hospitals_0, osm_diplomatic_0 (OpenStreetMap, ODbL), fr_urssaf_commune_ape_0 (Urssaf, Licence Ouverte).
Any missing file is skipped and said so; nothing is estimated or typed by hand.

Output
  data/c/<cc>.json   fr/fs cluster_<profile> where no official industry statistics exist: plants and large companies of the
                     profile's industries within 25 km, percentile within the country (run after build_clusters.py)
  build/source/industry/FR_urssaf.csv           French salaried staff per commune and NACE division (measured jobs)
  build/source/evidence/<year>/summary.csv.gz   per place and year: counts by kind, openings and closures (yearly trends)
  data/x/<cc>.json   columns ev_sch, ev_hosp, ev_cow, ev_lux, ev_emb, ev_plant, ev_open, ev_close (counts within reach)
  data/ev/<cc>/<k>.json  the nearest named records per place (name, km, source id), 16 small files per country, loaded on demand
  data/ev/pts/<cc>.json  map points by kind (plants, schools, luxury stores, hospitals, coworking, embassies)
    python3 build/build_evidence.py <intake folder> [year]"""
import csv, glob, gzip, json, math, os, re, sys, zlib
from collections import defaultdict
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ISO = {'GB': 'UK', 'GR': 'EL'}
RADIUS = {'sch': 10, 'hosp': 15, 'cow': 10, 'lux': 3, 'emb': 20, 'plant': 25}
RECENT = 5   # openings and closures of the last five years count as momentum
# NACE divisions from industry and product names where Wikidata gives no code: a method table, applied to every record alike
KEYS = [('29', r'\b(automo|cars?\b|motor vehicle|vehicle|truck|automotive part|tyre|tire)'), ('30', r'(aircraft|aerospace|aviation|helicopter|rocket|satellite|shipbuild|railway vehicle|rolling stock)'),
        ('21', r'(pharma|drug|vaccine|medicine)'), ('26', r'(semiconductor|electronic|microchip|integrated circuit|computer hardware|optical)'), ('27', r'(batter|electrical equipment|electric motor|cable|solar panel|photovolta)'),
        ('20', r'(chemic|polymer|plastic resin|fertili|petrochem|polyamide)'), ('19', r'(refin|petroleum product|coke)'), ('24', r'(steel|iron|alumin|metallurg|foundry|smelt|copper)'),
        ('23', r'(cement|glass|ceramic|brick|concrete)'), ('17', r'(paper|pulp|cardboard)'), ('10', r'(food|dairy|meat|sugar|bakery|chocolate|confection)'), ('11', r'(beverage|brewer|beer|wine|spirits|distill|soft drink)'),
        ('28', r'(machinery|machine tool|turbine|engine manufactur|pump|compressor)'), ('22', r'(rubber|plastic product)'), ('62', r'(software|information technology|it service)'), ('64', r'(bank|financial service|asset manag|insurance)'),
        ('59', r'(film|television|video game|animation)'), ('52', r'(logistic|warehous|freight|shipping)')]


def nace_of(labels):
    out = set()
    for t in labels:
        if not t: continue
        m = re.match(r'^\s*([0-9]{2})', t)
        if m: out.add(m.group(1)); continue
        for d, rx in KEYS:
            if re.search(rx, t.lower()): out.add(d)
    return out


def rd(path):
    if not os.path.exists(path): return []
    with gzip.open(path, 'rt', encoding='utf8') as f: return list(csv.DictReader(f))


def pt(s):
    m = re.match(r'Point\(([-0-9.eE]+) ([-0-9.eE]+)\)', s or '', re.I)
    return (float(m.group(2)), float(m.group(1))) if m else None


def year(s):
    m = re.match(r'^[+-]?(\d{4})', s or ''); return int(m.group(1)) if m else None


def main():
    src = sys.argv[1]; Y = int(sys.argv[2]) if len(sys.argv) > 2 else 2026
    f = lambda n: os.path.join(src, n + '_0.csv.gz')
    meta = json.load(open(os.path.join(ROOT, 'data', 'meta.json'))); ccs = [c['cc'] for c in meta['countries']]
    places = {}
    for cc in ccs:
        sh = json.load(open(os.path.join(ROOT, 'data', 'c', cc + '.json'))); C = sh['cols']
        iO, iN, iLa, iLo, iS = C.index('oid'), C.index('name'), C.index('lat'), C.index('lon'), (C.index('sup') if 'sup' in C else None)
        places[cc] = [(str(r[iO]), r[iN], r[iLa], r[iLo], bool(iS is not None and r[iS])) for r in sh['rows']]
    # industry codes and names
    lab = {r['ind']: r for r in rd(f('wd_industry_labels'))}
    ind_nace = {q: nace_of([(r.get('nace') or '').replace('.', '')[:2] if r.get('nace') else '', r.get('l', '')]) for q, r in lab.items()}
    prod = defaultdict(set)
    raw_prod = defaultdict(list)
    for r in rd(f('wd_plant_products')):
        raw_prod[r['item']].append(r.get('prodLabel') or '')
        prod[r['item']] |= nace_of([r.get('prodLabel', '')]) | ind_nace.get(r.get('ind', ''), set())
    # records by country: (lat, lon, kind, name, source id, divisions, opened, closed, staff)
    recs = defaultdict(list); seen = set(); missing = []
    plants = rd(f('wd_plants'))
    if not plants: missing.append('wd_plants')
    for r in plants:
        p = pt(r['coord']); cc = ISO.get(r.get('cc'), r.get('cc'))
        if not p or cc not in places or r['item'] in seen: continue
        if not working_plant(r, raw_prod.get(r['item'], [])): continue   # r41: heritage buildings, old mints and closed works are not industry
        seen.add(r['item']); st = (r.get('state') or '')
        recs[cc].append((p[0], p[1], 'plant', r.get('label') or r.get('opLabel') or '', 'wd:' + r['item'], prod.get(r['item'], set()) | nace_of([r.get('label', '')]), year(r.get('inc')), year(r.get('dis')), r.get('emp'), r.get('opLabel') or ''))
        FIRST_PROD['wd:' + r['item']] = next((x for x in raw_prod.get(r['item'], []) if x and x != 'coin'), '')
    comp = defaultdict(lambda: [None, set(), None, None, None, None])
    for r in rd(f('wd_companies')):
        c = comp[r['co']]; c[0] = c[0] or (pt(r['hqcoord']), ISO.get(r.get('cc'), r.get('cc'))); c[1] |= ind_nace.get(r.get('ind', ''), set()); c[2] = r.get('label'); c[3] = year(r.get('inc')); c[4] = year(r.get('dis')); c[5] = r.get('emp')
    for q, c in comp.items():
        if not (c[2] or '').strip() or c[4]: continue   # r41: no unnamed or dissolved companies
        if c[0] and c[0][0] and c[0][1] in places: recs[c[0][1]].append((c[0][0][0], c[0][0][1], 'company', c[2] or '', 'wd:' + q, c[1], c[3], c[4], c[5], ''))
    for kind, name in (('lux', 'osm_luxury_stores'), ('sch', 'osm_intl_schools'), ('cow', 'osm_coworking'), ('hosp', 'osm_hospitals'), ('emb', 'osm_diplomatic')):
        rows = rd(f(name))
        if not rows: missing.append(name)
        for r in rows:
            try: la, lo = float(r['lat']), float(r['lon'])
            except (TypeError, ValueError): continue
            nm = (r.get('brand') or r.get('name') or '') if kind == 'lux' else (r.get('name') or '')
            recs[('?', la, lo)].append((la, lo, kind, nm, 'osm:' + r['osm_type'][0] + r['osm_id'], set(), year(r.get('start_date') or r.get('opening_date')), None, None, r.get('amenity', '')))
    if not rd(f('osm_intl_schools')):   # Wikidata's international schools stand in when the OpenStreetMap list is missing
        for r in rd(f('wd_intl_schools')):
            p = pt(r.get('coord')); cc = ISO.get(r.get('cc'), r.get('cc'))
            if p and cc in places: recs[cc].append((p[0], p[1], 'sch', r.get('label') or '', 'wd:' + r['s'], set(), None, None, None, 'school'))
    # OpenStreetMap rows carry no country: each goes to the country of its nearest place (within 40 km)
    grid = {}
    for cc, ps in places.items():
        for o, n, la, lo, sup in ps:
            if la is None or sup: continue
            grid.setdefault((int(la * 2), int(lo * 2)), []).append((la, lo, cc))
    def near_cc(la, lo):
        best, bd = None, 40.0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for pla, plo, cc in grid.get((int(la * 2) + dx, int(lo * 2) + dy), []):
                    d = km(la, lo, pla, plo)
                    if d < bd: best, bd = cc, d
        return best
    for key in [k for k in recs if isinstance(k, tuple)]:
        for r in recs.pop(key):
            cc = near_cc(r[0], r[1])
            if cc: recs[cc].append(r)
    os.makedirs(os.path.join(ROOT, 'build', 'source', 'evidence', str(Y)), exist_ok=True); os.makedirs(os.path.join(ROOT, 'data', 'ev', 'pts'), exist_ok=True)
    ev_rows, tot = [], defaultdict(int)
    for cc in ccs:
        R = recs.get(cc, []); idx = defaultdict(list)
        for i, r in enumerate(R): idx[(int(r[0] * 4), int(r[1] * 4))].append(i)
        px = os.path.join(ROOT, 'data', 'x', cc + '.json'); xx = json.load(open(px)); n = xx['n']
        cols = {k: [None] * n for k in ('ev_sch', 'ev_hosp', 'ev_cow', 'ev_lux', 'ev_emb', 'ev_plant', 'ev_open', 'ev_close')}
        chunks = defaultdict(dict)
        for i, (o, nm, la, lo, sup) in enumerate(places[cc]):
            if la is None or sup or not R: continue
            got = defaultdict(list)
            for dx in range(-2, 3):
                for dy in range(-3, 4):
                    for j in idx.get((int(la * 4) + dx, int(lo * 4) + dy), []):
                        r = R[j]; d = km(la, lo, r[0], r[1]); k = r[2] if r[2] in RADIUS else ('plant' if r[2] == 'company' else None)
                        if k and d <= RADIUS[k]: got[k].append((d, r))
            for k, short in (('sch', 'ev_sch'), ('hosp', 'ev_hosp'), ('cow', 'ev_cow'), ('lux', 'ev_lux'), ('emb', 'ev_emb'), ('plant', 'ev_plant')):
                if got[k]: cols[short][i] = len(got[k])
            op = sum(1 for d, r in got['plant'] if r[6] and r[6] >= Y - RECENT and not r[7]); cl = sum(1 for d, r in got['plant'] if r[7] and r[7] >= Y - RECENT)
            if op: cols['ev_open'][i] = op
            if cl: cols['ev_close'][i] = cl
            if got:
                ent = {k: [[r[3][:60], round(d, 1), r[4], sorted(r[5])[:3], r[6], r[7], r[9][:40], [round(r[1], 4), round(r[0], 4)]] for d, r in sorted(v, key=lambda t: t[0])[:5] if r[3]] for k, v in got.items()}
                ent = {k: v for k, v in ent.items() if v}
                if ent: chunks[zlib.crc32(o.encode()) % 16][o] = ent
                ev_rows.append([cc, o, Y] + [len(got[k]) for k in ('plant', 'sch', 'hosp', 'cow', 'lux', 'emb')] + [op, cl])
        for k, v in cols.items(): xx['cols'][k] = v
        json.dump(xx, open(px, 'w'), separators=(',', ':'), ensure_ascii=False)
        d = os.path.join(ROOT, 'data', 'ev', cc)
        for old in glob.glob(os.path.join(d, '*.json')): os.remove(old)
        if chunks:
            os.makedirs(d, exist_ok=True)
            for k, v in chunks.items(): json.dump(v, open(os.path.join(d, '%d.json' % k), 'w'), separators=(',', ':'), ensure_ascii=False)
        pts = [[round(r[1], 4), round(r[0], 4), r[2], r[3][:50], r[4], detail(r)] for r in R if r[3] and r[2] in ('plant', 'company', 'sch', 'lux', 'hosp', 'cow', 'emb') and not r[7]]   # r41: companies are their own kind (head offices), with a detail line for the Atlas
        if pts: json.dump(pts[:20000], open(os.path.join(ROOT, 'data', 'ev', 'pts', cc + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
        for r in R: tot[r[2]] += 1
        cluster_direct(cc, places[cc], R)
    with gzip.open(os.path.join(ROOT, 'build', 'source', 'evidence', str(Y), 'summary.csv.gz'), 'wt', encoding='utf8', newline='') as g:
        w = csv.writer(g); w.writerow(['cc', 'oid', 'year', 'plants', 'intl_schools', 'hospitals', 'coworking', 'luxury_stores', 'embassies', 'opened_recent', 'closed_recent']); w.writerows(ev_rows)
    urssaf(f('fr_urssaf_commune_ape'))
    finish_clusters()
    print('evidence records by kind:', dict(tot), '; missing intake files:', missing or 'none')


CL_DONE = set()
OFFICIAL = {os.path.basename(p).split('_')[0] for p in glob.glob(os.path.join(ROOT, 'build', 'source', 'industry', '*.csv')) if not os.path.basename(p).startswith('EV_')}


def cluster_direct(cc, ps, R):
    """Where no official industry statistics exist: plants and large companies of the profile's industries (NACE divisions,
    the same table as build_clusters.py) within 25 km of each place, as a percentile within the country. A place with none
    on record scores 0 when the country has at least five such records; with fewer the criterion stays absent (no data)."""
    if cc in OFFICIAL: return
    sys.path.insert(0, os.path.join(ROOT, 'build')); from build_clusters import CLUSTER
    act = [r for r in R if r[2] in ('plant', 'company') and not r[7] and r[5]]
    # r41 (gate: Neu-Isenburg and Meerbusch in Germany's port-industry top 6 from Frankfurt and Duesseldorf head offices):
    # a head office is where an industry is run, not where it produces. Production profiles count working sites only.
    OFFICE = {'biz_tech', 'biz_finance', 'biz_media', 'biz_services', 'biz_hq', 'biz_contact_center', 'biz_lab', 'biz_clinic'}
    if not act: return
    pth = os.path.join(ROOT, 'data', 'c', cc + '.json'); sh = json.load(open(pth))
    sec = lambda d: 'C' if '10' <= d <= '33' else None
    for p in CLUSTER:   # r41: a rerun starts clean, so a cluster that no longer has five records disappears instead of keeping its old value
        for part in ('fr', 'fs', 'fl'): sh.get(part, {}).pop('cluster_' + p, None)
    for p, codes in CLUSTER.items():
        want = set(codes.get('NACE2', []))
        mine = [r for r in act if (r[2] == 'plant' or p in OFFICE) and any(d in want or sec(d) in want for d in r[5])]
        if len(mine) < 5: continue
        idx = defaultdict(list)
        for r in mine: idx[(int(r[0] * 4), int(r[1] * 4))].append(r)
        col = []
        for o, nm, la, lo, sup in ps:
            if la is None or sup: col.append(None); continue
            col.append(sum(1 for dx in range(-2, 3) for dy in range(-3, 4) for r in idx.get((int(la * 4) + dx, int(lo * 4) + dy), []) if km(la, lo, r[0], r[1]) <= 25))
        # r41 (gate: Saint-Henri, Quebec, back in the world manufacturing top 5): a percentile of sparse counts lifts any place
        # near a single record into the top tenth. The score grows with the logarithm of the count instead, against the
        # country's 99th-percentile count, so only places near a real concentration score high.
        vals = sorted(v for v in col if v is not None); ref = max(1, vals[min(len(vals) - 1, int(len(vals) * 0.99))]) if vals else 1
        fid = 'cluster_' + p; sh['fr'][fid] = col; sh['fs'][fid] = [None if v is None else round(min(100.0, 100 * math.log1p(v) / math.log1p(ref)), 1) for v in col]
        sh.setdefault('fl', {})[fid] = [None] * len(col); CL_DONE.add(p)
    json.dump(sh, open(pth, 'w'), separators=(',', ':'), ensure_ascii=False)


def finish_clusters():
    """The cluster criterion and its factor entry for every profile that now has records (weights as build_clusters.py)."""
    if not CL_DONE: return
    sys.path.insert(0, os.path.join(ROOT, 'build')); from build_clusters import CLUSTER_W
    pm = os.path.join(ROOT, 'data', 'meta.json'); meta = json.load(open(pm)); have = {f['id'] for f in meta['factors']}
    for p in CL_DONE:
        fid = 'cluster_' + p
        if fid not in have: meta['factors'].append({'id': fid, 'name': 'Industry cluster for ' + meta['config']['profiles'].get(p, {}).get('name', p).lower(), 'category': 'cluster', 'direction': 'higher', 'score_role': 'raw', 'unit': 'plants and large companies within 25 km', 'source_name': 'Wikidata plants and companies (yearly intake), official statistics where published'})
        pr = meta['config']['profiles'].get(p)
        if pr and CLUSTER_W.get(p, 0): pr['weights']['cluster'] = CLUSTER_W[p]
    json.dump(meta, open(pm, 'w'), separators=(',', ':'), ensure_ascii=False)


def urssaf(path):
    rows = rd(path) if path.endswith('.gz') and os.path.exists(path) else []
    if not rows and os.path.exists(path[:-3]): rows = list(csv.DictReader(open(path[:-3], encoding='utf8'), delimiter=';'))
    if not rows: return
    k = list(rows[0].keys()); low = [x.lower() for x in k]
    com = next((k[i] for i, x in enumerate(low) if 'code commune' in x), None); ape = next((k[i] for i, x in enumerate(low) if 'ape' in x and 'code' in x), None)
    eff = sorted([k[i] for i, x in enumerate(low) if 'effectif' in x], key=lambda c: c)[-1:] if any('effectif' in x for x in low) else []
    if not (com and ape and eff): print('urssaf: columns not recognised', k[:12]); return
    by = defaultdict(lambda: defaultdict(float))
    for r in rows:
        try: v = float(str(r[eff[0]]).replace(',', '.'))
        except ValueError: continue
        a = re.sub(r'[^0-9A-Z]', '', str(r[ape]))[:2]
        if v > 0 and a.isdigit(): by[str(r[com]).zfill(5)][a] += v; by[str(r[com]).zfill(5)]['TOTAL'] += v
    with open(os.path.join(ROOT, 'build', 'source', 'industry', 'FR_urssaf.csv'), 'w', newline='', encoding='utf-8') as g:
        w = csv.writer(g); w.writerow(['cc', 'level', 'code', 'classification', 'sector', 'measure', 'value', 'period', 'source_id'])
        for c, s in by.items():
            for d, v in s.items(): w.writerow(['FR', 'place', c, 'NACE2', d, 'jobs', round(v), eff[0], 'urssaf_commune_ape'])


def flush_clusters():
    with open(os.path.join(ROOT, 'build', 'source', 'industry', 'EV_establishments.csv'), 'w', newline='', encoding='utf-8') as g:
        w = csv.writer(g); w.writerow(['cc', 'level', 'code', 'classification', 'sector', 'measure', 'value', 'period', 'source_id']); w.writerows(CL)


# r41 (owner: "the buchs car plant is borderline", Swiss plant lists full of old cheese dairies and mints): Wikidata's
# "factory" class also holds listed heritage buildings. A record counts as a working industrial site only if it is not
# dissolved, its name is not a heritage description, and it names an operator, a workforce or a real product.
HERITAGE = re.compile(r"\b(former|old|ehemalig\w*|ancien\w*|alte[rs]?|historic\w*|ruin\w*|mint|mints|apartment|building|museum|"
                      r"century|early.modern|medieval|roman)\b|\((?:\d{4}|around|\d)", re.I)
FIRST_PROD = {}


def detail(r):
    if r[2] == 'company':
        try: return 'Large employer, about %s staff' % format(int(float(r[8])), ',')
        except (TypeError, ValueError): return 'Large employer'
    if r[2] == 'plant': return ('Operator: ' + r[9] if r[9] and r[9] != r[3] else 'Makes ' + FIRST_PROD[r[4]] if FIRST_PROD.get(r[4]) else 'Industrial site')[:60]
    return ''


def working_plant(r, prods):
    if r.get('dis') or not (r.get('label') or '').strip() or HERITAGE.search(r.get('label') or ''): return False
    if 'coin' in prods and not r.get('op'): return False
    return bool(r.get('op') or r.get('emp') or [x for x in prods if x and x != 'coin'])


def km(a, b, c, d): return math.hypot((a - c) * 111.2, (b - d) * 111.2 * math.cos(math.radians(a)))


if __name__ == '__main__':
    main()
