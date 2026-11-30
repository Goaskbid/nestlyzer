# r25: how data/geo/m/<CC>.json.gz were made. 1) download geoBoundaries gbOpen <ISO3>/ADM<n>_simplified.geojson (level per
# country in build/source/boundaries_manifest.json) to /tmp/gb/m/<CC>.geojson; 2) export the active places to /tmp/gb/places.json;
# 3) run this join; 4) mapshaper -simplify 6% weighted keep-shapes (France 4%), topojson, quantization 60000 (France 50000), gzip -9.
# Assign municipal polygons to Nestlyzer places: a polygon is a place's boundary only when the place's reference point lies in it
# and it holds no other place's point (a district or county holding many places is not a municipal boundary).
import json,sys,unicodedata,re,difflib
from pyproj import Geod
GEOD=Geod(ellps='WGS84')
from shapely.geometry import shape,Point
from shapely.strtree import STRtree
P=json.load(open('/tmp/gb/places.json'))
def norm(s): s=unicodedata.normalize('NFKD',str(s)).encode('ascii','ignore').decode().lower(); s=re.sub(r'\(.*?\)','',s); return re.sub(r'[^a-z0-9]+','',s)
stats={}
for cc in sys.argv[1:]:
    g=json.load(open(f'/tmp/gb/m/{cc}.geojson')); geoms=[]; names=[]
    for f in g['features']:
        try: s=shape(f['geometry'])
        except Exception: continue
        if s.is_empty: continue
        if not s.is_valid: s=s.buffer(0)
        geoms.append(s); names.append(f['properties'].get('shapeName',''))
    tree=STRtree(geoms); pts=P.get(cc,[])
    inside={}  # polygon -> list of place idx
    for i,(oid,nm,lat,lon,pop,_ar) in enumerate(pts):
        pt=Point(lon,lat)
        for j in tree.query(pt, predicate='intersects'): inside.setdefault(int(j),[]).append(i)
    out=[]; nmok=0; multi=0; areabad=[0]
    for j,ls in inside.items():
        if len(ls)!=1: multi+=1; continue
        i=ls[0]; a,b=norm(pts[i][1]),norm(names[j]); sim=difflib.SequenceMatcher(None,a,b).ratio() if a and b else 0
        ok = sim>=0.6 or a in b or b in a
        ar=pts[i][5]
        if ok and ar:
            ga=abs(GEOD.geometry_area_perimeter(geoms[j])[0])/1e6; ok = 0.6 <= ga/ar <= 1.67
            if not ok: areabad[0]+=1
        nmok+=ok
        out.append({'type':'Feature','properties':{'id':pts[i][0]},'geometry':geoms[j].__geo_interface__,'_ok':ok})
    stats[cc]={'places':len(pts),'polygons':len(geoms),'assigned':len(out),'name_agree':nmok,'shared_polygons':multi,'area_mismatch':areabad[0]}
    keep=[{'type':'Feature','properties':o['properties'],'geometry':o['geometry']} for o in out if o['_ok']]
    json.dump({'type':'FeatureCollection','features':keep},open(f'/tmp/gb/out/{cc}.geojson','w'))
    print(cc,stats[cc],flush=True)
json.dump(stats,open('/tmp/gb/out/stats_'+'_'.join(sys.argv[1:3])+'.json','w'))
