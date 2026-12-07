#!/usr/bin/env python3
"""r27: UNESCO biosphere reserves and UNESCO Global Geoparks for the atlas layers, from the files the release collector saved
(UNESCO Data Hub, datasets mab001 and eg0001; positions as published, credited to UNESCO). Writes build/source/unesco_sites.json.
Run: python3 build/make_unesco_sites.py unesco_biosphere_0.csv unesco_geoparks_0.csv"""
import csv, json, os, re, sys
def pt(s):
    m = re.match(r'\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)', s or '')
    if not m: return None
    la, lo = float(m.group(1)), float(m.group(2))
    return (round(la, 4), round(lo, 4)) if -90 <= la <= 90 and -180 <= lo <= 180 else None
def rows(f, cc):
    out = []
    for r in csv.DictReader(open(f, encoding='utf-8-sig')):
        p = pt(r.get('coordinates')); name = (r.get('title_en') or '').strip()
        if not p or not name or (r.get('withdrawal') or '0').strip() not in ('', '0'): continue
        out.append({'name': name[:70], 'lat': p[0], 'lon': p[1], 'cc': cc(r), 'url': (r.get('url') or '').strip()[:140], 'year': (r.get('date') or '')[:4]})
    return sorted(out, key=lambda o: (o['cc'] or '', o['name']))
bio = rows(sys.argv[1], lambda r: (r.get('iso2') or '').strip().upper()[:2] or None)
geo = rows(sys.argv[2], lambda r: None)
out = {'source': 'UNESCO Data Hub: Man and the Biosphere reserves (mab001) and UNESCO Global Geoparks (eg0001), positions as published, credited to UNESCO', 'biosphere': bio, 'geopark': geo}
json.dump(out, open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'build', 'source', 'unesco_sites.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('biosphere reserves', len(bio), 'geoparks', len(geo))
