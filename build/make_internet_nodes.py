#!/usr/bin/env python3
"""r26: internet exchange points and data centres for the atlas, from the collector's Wikidata files (CC0).
Usage: python3 build/make_internet_nodes.py <intake folder>  ->  build/source/internet_nodes.json
A node without its own position takes the position of the town it is recorded in (flagged 'town'); nodes with neither are left out."""
import json, os, re, sys
src = sys.argv[1] if len(sys.argv) > 1 else '.'
def rows(name):
    out = []
    for f in sorted(os.listdir(src)):
        if f.startswith(name + '_') and f.endswith('.json'):
            out += json.load(open(os.path.join(src, f))).get('results', {}).get('bindings', [])
    return out
def pt(v):
    m = re.match(r'Point\(([-\d.eE]+) ([-\d.eE]+)\)', v or '')
    return (float(m.group(2)), float(m.group(1))) if m else None
def reduce(name, extra):
    best = {}
    for b in rows(name):
        g = lambda k: b.get(k, {}).get('value')
        qid = (g('item') or '').rsplit('/', 1)[-1]
        if not qid: continue
        own, town = pt(g('coord')), pt(g('lcoord'))
        p = own or town
        if not p or not g('label') or re.fullmatch(r'Q\d+', g('label')): continue
        o = best.setdefault(qid, {'qid': qid, 'name': g('label')[:60], 'lat': round(p[0], 4), 'lon': round(p[1], 4), 'at': 'own' if own else 'town', 'cc': g('cc')})
        if own and o['at'] == 'town': o.update(lat=round(own[0], 4), lon=round(own[1], 4), at='own')
        for k in extra:
            v = g(k)
            if v and not o.get(k): o[k] = int(float(v)) if k == 'members' else v[:80]
    return sorted(best.values(), key=lambda o: (o['cc'] or '', o['name']))
out = {'source': 'Wikidata (CC0 1.0), collected once by the release collector', 'ixp': reduce('wd_ixp', ['site', 'members']), 'dc': reduce('wd_datacentre', ['op'])}
os.makedirs('build/source', exist_ok=True)
json.dump(out, open('build/source/internet_nodes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('internet nodes:', len(out['ixp']), 'exchanges,', len(out['dc']), 'data centres')
