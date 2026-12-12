"""r34 (owner 8 Dec: "add this capability somewhere nice" (georank.org: compare countries across topics) and "ideally also
with some dynamism, Hans Rosling type"). Builds build/source/compare_countries.json from the World Bank WDI files already in
build/source/wdi/: every country (no aggregates), 1990 to the latest year, 18 indicators in 7 topics.
  python3 tools/make_compare_data.py"""
import csv, json, os, math
import pycountry, pycountry_convert as pcc
R = os.path.join(os.path.dirname(__file__), '..'); W = os.path.join(R, 'build', 'source', 'wdi')
IND = [  # key, file, label, unit, better (1 higher, -1 lower, 0 neither), topic, decimals
 ('pop', 'sp.pop.totl', 'Population', 'people', 0, 'People', 0), ('popg', 'sp.pop.grow', 'Population growth', '% a year', 0, 'People', 2),
 ('old', 'sp.pop.65up.to.zs', 'Aged 65 and over', '% of people', 0, 'People', 1), ('urb', 'sp.urb.totl.in.zs', 'Living in cities', '% of people', 0, 'People', 1),
 ('gdppc', 'ny.gdp.pcap.pp.cd', 'Income per person', 'US$ at local prices (PPP)', 1, 'Economy', 0), ('grow', 'ny.gdp.mktp.kd.zg', 'Economic growth', '% a year', 1, 'Economy', 1),
 ('infl', 'fp.cpi.totl.zg', 'Inflation', '% a year', -1, 'Economy', 1), ('unemp', 'sl.uem.totl.zs', 'Unemployment', '% of workforce', -1, 'Economy', 1),
 ('life', 'sp.dyn.le00.in', 'Life expectancy', 'years', 1, 'Health', 1), ('imr', 'sp.dyn.imrt.in', 'Infant deaths', 'per 1,000 births', -1, 'Health', 1),
 ('beds', 'sh.med.beds.zs', 'Hospital beds', 'per 1,000 people', 1, 'Health', 1), ('homi', 'vc.ihr.psrc.p5', 'Homicides', 'per 100,000 people', -1, 'Safety', 1),
 ('road', 'sh.sta.traf.p5', 'Road deaths', 'per 100,000 people', -1, 'Safety', 1), ('gini', 'si.pov.gini', 'Income inequality (Gini)', 'index 0-100', -1, 'Fairness', 1),
 ('femw', 'sl.tlf.cact.fe.zs', 'Women in work', '% of women 15+', 1, 'Fairness', 1), ('uni', 'se.ter.enrr', 'University enrolment', '% of age group', 1, 'Education and digital', 0),
 ('bb', 'it.net.bbnd.p2', 'Fixed broadband', 'per 100 people', 1, 'Education and digital', 1), ('pm25', 'en.atm.pm25.mc.m3', 'Air pollution (PM2.5)', 'µg/m³', -1, 'Environment', 1),
 ('renew', 'eg.elc.rnew.zs', 'Renewable electricity', '% of output', 1, 'Environment', 1), ('debt', 'gc.dod.totl.gd.zs', 'Government debt', '% of GDP', -1, 'Government', 0),
 ('area', 'ag.lnd.totl.k2', 'Land area', 'km²', 0, 'People', 0)]
Y0 = 1990
def cont(a2):
    try: return {'AF': 'Africa', 'AS': 'Asia', 'EU': 'Europe', 'NA': 'North America', 'SA': 'South America', 'OC': 'Oceania'}[pcc.country_alpha2_to_continent_code(a2)]
    except Exception: return None
C = {}; ylast = 0
for key, f, *_ in IND:
    for row in csv.DictReader(open(os.path.join(W, f + '.csv'), encoding='utf-8')):
        c = pycountry.countries.get(alpha_3=row['Country Code'])
        if not c or not row['Value']: continue
        y = int(row['Year']); v = float(row['Value'])
        if y < Y0 or not math.isfinite(v): continue
        a2 = c.alpha_2; o = C.setdefault(a2, {'n': row['Country Name'], 'k': cont(a2), 's': {}}); o['s'].setdefault(key, {})[y] = v; ylast = max(ylast, y)
Y = list(range(Y0, ylast + 1)); out = []
def rnd(v, d): return round(v, d) if d else int(round(v))
for a2, o in sorted(C.items(), key=lambda kv: kv[1]['n']):
    if not o['k'] or 'pop' not in o['s']: continue
    s = {k: [rnd(o['s'][k][y], d) if y in o['s'].get(k, {}) else None for y in Y] for k, _, _, _, _, _, d in IND if k in o['s']}
    out.append({'cc': 'EL' if a2 == 'GR' else 'UK' if a2 == 'GB' else a2, 'n': o['n'], 'k': o['k'], 's': s})
json.dump({'y0': Y0, 'y1': ylast, 'src': 'World Bank, World Development Indicators (CC BY 4.0)', 'ind': [[k, l, u, b, t, d] for k, _, l, u, b, t, d in IND], 'c': out},
          open(os.path.join(R, 'build', 'source', 'compare_countries.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'countries', Y0, '-', ylast, os.path.getsize(os.path.join(R, 'build', 'source', 'compare_countries.json')) // 1024, 'KB')
