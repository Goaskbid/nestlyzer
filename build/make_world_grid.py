#!/usr/bin/env python3
"""r23: the hexagon grid of the whole world for the world atlas (build/source/world_grid.json).

Every land cell of the Earth gets a country and a map style. The map style is a stylised picture, not measured land cover:
  - climate group from the Koppen-Geiger map of Beck et al. (2018), Scientific Data 5:180214, CC BY 4.0
    (the simplified 1 km A/B/C/D/E raster shipped with JPL's koppengeiger package, Apache 2.0);
  - mountain ranges, plateaus, deserts, glaciers, ice shelves, lakes and rivers from Natural Earth 1:50m (public domain);
  - country shapes from Natural Earth 1:50m (public domain).
World Heritage sites: the UNESCO World Heritage List (CC BY-SA 3.0 IGO), 1,273 sites, July 2026 session.
The raw inputs are large and are not kept; this script and its compact output are. Run once:
  python3 build/make_world_grid.py --kg KG_simplified_uint8.tif --ne DIR --whs whs.csv
Output classes (same numbers as the country atlases): 3 hills, 4 mountains, 6 desert, 7 steppe, 8 tropical, 9 boreal,
10 tundra, 11 wetlands, 12 not classified, 13 ice, 14 temperate land."""
import argparse, csv, json, math, os, sys
import numpy as np, shapely, shapely.affinity
from shapely.geometry import shape, Point
import pycountry, rasterio

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser(); ap.add_argument('--kg', required=True); ap.add_argument('--ne', required=True); ap.add_argument('--whs', required=True); ap.add_argument('--target', type=int, default=90000)
A = ap.parse_args()
def miller(lat): return 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * lat * math.pi / 180)) * 180 / math.pi
def imiller(y): return (math.atan(math.exp(y * math.pi / 180 / 1.25)) - math.pi / 4) / 0.4 * 180 / math.pi
S3 = math.sqrt(3)

# ---- countries (TopoJSON, Natural Earth 50m)
topo = json.load(open(os.path.join(R, 'build/source/natural-earth_countries-50m.topo.json')))
sc, tr = topo['transform']['scale'], topo['transform']['translate']
arcs = []
for a in topo['arcs']:
    x = y = 0; pts = []
    for dx, dy in a: x += dx; y += dy; pts.append((x * sc[0] + tr[0], y * sc[1] + tr[1]))
    arcs.append(pts)
def ring(ix):
    out = []
    for i in ix:
        p = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(p if not out else p[1:])
    return out
def poly(p):
    """A polygon; one that crosses the 180th meridian (Russia's Chukotka and Wrangel Island, Fiji) is unwrapped and cut in two,
    otherwise it would cover a thin band of latitude round the whole Earth."""
    ext = ring(p[0]); holes = [ring(h) for h in p[1:]]
    if max(x for x, y in ext) - min(x for x, y in ext) <= 300: return [shapely.Polygon(ext, holes)]
    sh = lambda r: [(x + 360 if x < 0 else x, y) for x, y in r]
    g = shapely.make_valid(shapely.Polygon(sh(ext), [sh(h) for h in holes]))
    east = shapely.intersection(g, shapely.box(0, -90, 180, 90)); west = shapely.affinity.translate(shapely.intersection(g, shapely.box(180, -90, 360, 90)), -360)
    out = []
    for part in (east, west):
        for q in getattr(part, 'geoms', [part]):
            if q.geom_type == 'Polygon' and not q.is_empty: out.append(q)
    return out
def geom(g):
    if g['type'] == 'Polygon': ps = poly(g['arcs'])
    elif g['type'] == 'MultiPolygon': ps = [q for p in g['arcs'] for q in poly(p)]
    else: return None
    return shapely.MultiPolygon(ps) if len(ps) > 1 else (ps[0] if ps else None)
meta = json.load(open(os.path.join(R, 'data/meta.json'))); NZ = {c['cc']: c['name'] for c in meta['countries']}
FIX = {'GR': 'EL', 'GB': 'UK'}
CTRY, CG = [], []
for g in topo['objects']['countries']['geometries']:
    gg = geom(g)
    if gg is None or gg.is_empty: continue
    gg = shapely.make_valid(gg); iso = ''
    try:
        c = pycountry.countries.get(numeric=str(g.get('id')).zfill(3)); iso = c.alpha_2 if c else ''
    except Exception: iso = ''
    iso = FIX.get(iso, iso); nm = (g.get('properties') or {}).get('name') or iso
    CTRY.append([iso, NZ.get(iso, nm)]); CG.append(gg)
tree = shapely.STRtree(CG)
land = shapely.union_all(CG)
def load(n): return [shape(f['geometry']) for f in json.load(open(os.path.join(A.ne, n + '.geojson')))['features'] if f['geometry']]
def loadf(n): return json.load(open(os.path.join(A.ne, n + '.geojson')))['features']
lakes = shapely.union_all([shapely.make_valid(g) for g in load('ne_50m_lakes')])
ice = shapely.union_all([shapely.make_valid(g) for g in load('ne_50m_glaciated_areas') + load('ne_50m_antarctic_ice_shelves_polys')])
REG = loadf('ne_50m_geography_regions_polys')
def cls(f): return (f['properties'].get('FEATURECLA') or f['properties'].get('featurecla') or '')
def union_of(*names): return shapely.union_all([shapely.make_valid(shape(f['geometry'])) for f in REG if cls(f) in names])
mtn, hills, desert, wet = union_of('Range/mtn'), union_of('Plateau', 'Foothills'), union_of('Desert'), union_of('Wetlands', 'Delta')
for g in (land, lakes, ice, mtn, hills, desert, wet): shapely.prepare(g)

# ---- the grid: pointy-top hexagons on the plane x = longitude, y = Miller(latitude)
Y0, Y1 = miller(-56.5), miller(83.7)   # Antarctica is left out: no places and no figures, and in this projection it would take a third of the cells
def cells(sf):
    xs, ys, qs, rs = [], [], [], []
    for r in range(math.floor(Y0 / (1.5 * sf)) - 1, math.ceil(Y1 / (1.5 * sf)) + 2):
        y = 1.5 * sf * r
        if y < Y0 or y > Y1: continue
        q0 = math.floor(-180 / (S3 * sf) - r / 2) - 1
        for q in range(q0, q0 + int(360 / (S3 * sf)) + 3):
            x = S3 * sf * (q + r / 2)
            if -180 <= x < 180: xs.append(x); ys.append(y); qs.append(q); rs.append(r)
    lat = np.array([imiller(y) for y in ys]); lon = np.array(xs)
    ok = shapely.contains_xy(land, lon, lat) & ~shapely.contains_xy(lakes, lon, lat)
    return lon[ok], lat[ok], np.array(qs)[ok], np.array(rs)[ok], np.array(ys)[ok]
sf = 0.2
for it in range(6):
    lon, lat, Q, Rr, Yp = cells(sf); n = len(lon); print('cell size', round(sf, 4), 'land cells', n, file=sys.stderr)
    if abs(n - A.target) / A.target < 0.06: break
    sf *= math.sqrt(n / A.target)

pts = shapely.points(lon, lat)
ci = np.full(len(lon), -1)
hit = tree.query(pts, predicate='within')
ci[hit[0]] = hit[1]
miss = np.where(ci < 0)[0]
if len(miss):   # a cell centre on a coastline gap takes the nearest country
    near = tree.query_nearest(pts[miss]); ci[miss[near[0]]] = near[1]

with rasterio.open(A.kg) as ds:
    kg = np.array([v[0] for v in ds.sample(zip(lon, lat))], dtype=np.uint8)
    for d in (0.08, 0.16, 0.3):   # a coastal cell centre that falls on the raster's sea takes the nearest land value
        z = np.where(kg == 0)[0]
        if not len(z): break
        for ox, oy in ((d, 0), (-d, 0), (0, d), (0, -d), (d, d), (-d, -d), (d, -d), (-d, d)):
            z = np.where(kg == 0)[0]
            if not len(z): break
            v = np.array([w[0] for w in ds.sample(zip(lon[z] + ox, np.clip(lat[z] + oy, -89.9, 89.9)))], dtype=np.uint8); kg[z] = np.where(v > 0, v, 0)
T = np.full(len(lon), 12)
T[kg == 1] = 8; T[kg == 2] = 7; T[kg == 3] = 14; T[kg == 4] = 9; T[kg == 5] = 10
T[shapely.contains_xy(desert, lon, lat) & (kg == 2)] = 6
T[shapely.contains_xy(wet, lon, lat)] = 11
T[shapely.contains_xy(hills, lon, lat)] = 3
T[shapely.contains_xy(mtn, lon, lat)] = 4
T[(T == 4) & (kg == 5)] = 5
T[shapely.contains_xy(ice, lon, lat)] = 13
# palette of (country, map style) pairs; rows run-length coded like the country atlases
pal, PL = {}, []
rows = {}
for i in range(len(lon)):
    k = (int(ci[i]), int(T[i]))
    if k not in pal: pal[k] = len(PL); PL.append([k[0], k[1]])
    rows.setdefault(int(Rr[i]), []).append((int(Q[i]), pal[k]))
enc = []
for r in sorted(rows):
    c = sorted(rows[r]); out = [r, c[0][0]]; q = c[0][0]
    for cq, pi in c:
        if cq > q: out.append(-(cq - q))
        out.append(pi); q = cq + 1
    enc.append(out)
# rivers (major ones) and the names of mountain ranges, deserts and plains
riv = []
for f in loadf('ne_50m_rivers_lake_centerlines'):
    if (f['properties'].get('scalerank') or 9) > 6 or not f['geometry']: continue
    g = shape(f['geometry']).simplify(0.08)
    for ln in (g.geoms if g.geom_type == 'MultiLineString' else [g]):
        cs = [[round(x, 2), round(miller(y), 2)] for x, y in ln.coords]
        if len(cs) >= 2: riv.append([int(f['properties'].get('scalerank') or 6)] + [v for p in cs for v in p])
lab = []
for f in REG:
    c0 = cls(f)
    if c0 not in ('Range/mtn', 'Desert', 'Plateau', 'Basin', 'Tundra', 'Plain', 'Wetlands', 'Delta'): continue
    nm = f['properties'].get('NAME') or f['properties'].get('name'); sr = f['properties'].get('SCALERANK') or f['properties'].get('scalerank') or 5
    if not nm: continue
    p = shapely.make_valid(shape(f['geometry'])).representative_point()
    nm = ' '.join(w if w.lower() in ('of', 'de', 'la', 'and') else w[:1].upper() + w[1:].lower() for w in str(nm).split())
    lab.append([nm, c0, round(p.x, 2), round(miller(p.y), 2), int(sr)])
whs = []
for r in csv.DictReader(open(A.whs, encoding='utf-8')):
    if not r['lat']: continue
    whs.append([int(r['id'].split('-')[1]), r['name_en'], r['category'][0], round(float(r['lon']), 3), round(miller(float(r['lat'])), 3), int(r['year'])])
out = {'version': 1, 's': round(sf, 5), 'n': len(lon), 'ctry': CTRY, 'pal': PL, 'rows': enc, 'rivers': riv, 'labels': lab, 'whs': whs,
       'sources': ['Climate group: Beck et al. (2018), Present and future Koppen-Geiger climate classification maps at 1-km resolution, Scientific Data 5:180214, CC BY 4.0',
                   'Country shapes, mountain ranges, plateaus, deserts, wetlands, glaciers, ice shelves, lakes and rivers: Natural Earth 1:50m, public domain',
                   'World Heritage sites: UNESCO World Heritage Centre, World Heritage List (1,273 sites after the 2026 session), CC BY-SA 3.0 IGO'],
       'note': 'A stylised map style, not measured land cover. Each cell carries the climate group and named physical region at its centre.'}
p = os.path.join(R, 'build/source/world_grid.json')
json.dump(out, open(p, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
print('wrote', p, os.path.getsize(p) // 1024, 'KB;', len(lon), 'cells,', len(PL), 'palette,', len(riv), 'rivers,', len(lab), 'labels,', len(whs), 'heritage sites', file=sys.stderr)
