#!/usr/bin/env python3
"""r24: the railway network for the atlases, from Natural Earth 1:10m railroads (public domain, naturalearthdata.com).
Writes build/source/world_rail.json: one entry per line, [class, lon0, lat0, lon1, lat1, ...] with 3 decimals.
Class 0 = main line (Natural Earth category 1), 1 = secondary line (category 2), 2 = other line (category 3).
Run: python3 build/make_rail.py /path/to/ne_10m_railroads.geojson"""
import json, os, sys
from shapely.geometry import shape
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ne/ne_10m_railroads.geojson'
out = []
for f in json.load(open(src, encoding='utf-8'))['features']:
    p = f['properties']; c = p.get('category')
    if not f['geometry'] or p.get('featurecla') != 'Railroad' or c not in (1, 2, 3): continue
    g = shape(f['geometry']).simplify(0.006)
    for ln in (g.geoms if g.geom_type == 'MultiLineString' else [g]):
        cs = [v for x, y in ln.coords for v in (round(x, 3), round(y, 3))]
        if len(cs) >= 4: out.append([c - 1] + cs)
P = os.path.join(R, 'build', 'source', 'world_rail.json')
json.dump({'version': 1, 'source': 'Natural Earth 1:10m railroads, public domain (naturalearthdata.com)', 'classes': ['main line', 'secondary line', 'other line'], 'lines': out}, open(P, 'w'), separators=(',', ':'))
print('wrote', P, os.path.getsize(P) // 1024, 'KB,', len(out), 'lines', file=sys.stderr)
