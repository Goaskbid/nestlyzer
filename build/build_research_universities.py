#!/usr/bin/env python3
"""r37: leading research universities for the atlas layer (owner: "harvard and yale are not in the hex map").
Reads build/source/research_universities.json (selection rule there), places each university at its ROR anchor
coordinates (data/anchors_ror.json, ROR CC0) or, failing that, at the Nestlyzer place of its city. Unplaced entries are
listed in docs/audit/universities_unresolved.json and never guessed.
    python3 build/build_research_universities.py   -> data/universities.json"""
import json, os, unicodedata
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(os.path.join(R, 'build/source/research_universities.json'), encoding='utf-8'))
ror = {u[0]: u for u in json.load(open(os.path.join(R, 'data/anchors_ror.json'), encoding='utf-8'))['uni']}
ALIAS_ROR = {'University of Tokyo': 'The University of Tokyo', 'University of Melbourne': 'The University of Melbourne'}
fold = lambda s: unicodedata.normalize('NFKD', s.replace('\u2019', "'")).encode('ascii', 'ignore').decode().lower().strip()
places = {}
def city(cc, name):
    if cc not in places:
        p = os.path.join(R, 'data/c', cc + '.json')
        if not os.path.exists(p): places[cc] = {}; return None
        c = json.load(open(p, encoding='utf-8')); I = {k: i for i, k in enumerate(c['cols'])}; d = {}
        for r in c['rows']:
            if r[I['lat']] is None or (I.get('sup') is not None and r[I['sup']]): continue
            for nm in {r[I['name']], r[I['name']].split(' (')[0], r[I['name']].split(', ')[0]}:
                k = fold(nm)
                if k not in d or (r[I['pop']] or 0) > (d[k][2] or 0): d[k] = (r[I['lat']], r[I['lon']], r[I['pop']])
        places[cc] = d
    v = places[cc].get(fold(name)) or places[cc].get(fold(name.split(' (')[0]))
    return v
out, miss = [], []
for name, cty, cc, grp in src['rows']:
    if grp == 'SKIP' or not cc: continue
    a = ror.get(ALIAS_ROR.get(name, name))
    ll = (a[1], a[2]) if a and a[1] is not None else None
    if not ll:
        v = city(cc, cty)
        ll = (v[0], v[1]) if v else None
    if ll: out.append([name, cc, round(ll[0], 4), round(ll[1], 4), grp])
    else: miss.append([name, cty, cc])
json.dump({'about': src['about'], 'sources': src['sources'], 'rows': out}, open(os.path.join(R, 'data/universities.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
os.makedirs(os.path.join(R, 'docs/audit'), exist_ok=True)
json.dump(miss, open(os.path.join(R, 'docs/audit/universities_unresolved.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('universities placed', len(out), 'unresolved', len(miss), miss[:20])
