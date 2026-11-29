#!/usr/bin/env python3
"""r23: the road network for the atlases, from Natural Earth 1:10m roads (public domain, naturalearthdata.com).
Writes build/source/world_roads.json: one entry per line, [class, lon0, lat0, lon1, lat1, ...] with 3 decimals.
Class 0 = motorway (expressways, beltways, bypasses), 1 = major highway, 2 = other main road. Ferries and tracks are left out.
Run: python3 build/make_roads.py /path/to/ne_10m_roads.geojson"""
import json, os, sys
from shapely.geometry import shape
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ne/ne_10m_roads.geojson'
out = []
for f in json.load(open(src, encoding='utf-8'))['features']:
    p = f['properties']; t = p.get('type') or ''
    if not f['geometry'] or p.get('featurecla') != 'Road' or t in ('Ferry Route', 'Track'): continue
    cls = 0 if (p.get('expressway') == 1 or t in ('Beltway', 'Bypass')) else 1 if t == 'Major Highway' else 2
    g = shape(f['geometry']).simplify(0.006)
    for ln in (g.geoms if g.geom_type == 'MultiLineString' else [g]):
        cs = [v for x, y in ln.coords for v in (round(x, 3), round(y, 3))]
        if len(cs) >= 4: out.append([cls] + cs)
P = os.path.join(R, 'build', 'source', 'world_roads.json')
json.dump({'version': 1, 'source': 'Natural Earth 1:10m roads, public domain (naturalearthdata.com)', 'classes': ['motorway', 'major highway', 'main road'], 'lines': out}, open(P, 'w'), separators=(',', ':'))
print('wrote', P, os.path.getsize(P) // 1024, 'KB,', len(out), 'lines', file=sys.stderr)
