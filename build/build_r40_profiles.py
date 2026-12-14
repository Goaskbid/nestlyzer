#!/usr/bin/env python3
"""r40 Evidence Lab weights (owner, 14 Dec 2026: "strengthen evidence for all our profiles"; "know where international schools
and kindergartens are close for expats and rich kid profiles"). Adds the measured on-the-ground criteria to the profiles they
matter to, at modest weights, so they sharpen a ranking without overturning it. A criterion without records for a place is
absent there and the other weights carry the score (the engine never fills it). Run after build_r38_profiles.py."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADD = json.load(open(os.path.join(ROOT, 'build', 'r40_profile_additions.json')))['additions']   # the owner-requested additions, also read by the weight test
LAB = {'intlschool': 'International schools and kindergartens within 10 km (OpenStreetMap, yearly)', 'cowork': 'Coworking spaces within 10 km (OpenStreetMap, yearly)',
       'hospitals': 'Hospitals within 15 km (OpenStreetMap, yearly)', 'luxstores': 'Stores of the leading luxury houses within 3 km (OpenStreetMap, yearly)'}
NEED = {'intlschool': 'International schools close by', 'cowork': 'Coworking spaces close by', 'hospitals': 'Hospitals within reach', 'luxstores': 'Luxury houses already trading here'}
pm = os.path.join(ROOT, 'data', 'meta.json'); m = json.load(open(pm)); P = m['config']['profiles']
for k, add in ADD.items():
    p = P.get(k)
    if not p: continue
    p.setdefault('weights', {}).update(add)
    nd = p.get('needs')
    if isinstance(nd, list):
        have = {c for n in nd for c in (n[1] if len(n) > 1 else [])}
        KW = {'intlschool': 'international school', 'cowork': 'cowork', 'hospitals': 'hospital', 'luxstores': 'luxury'}
        for c in add:
            if c in have: continue
            hole = next((n for n in nd if len(n) > 1 and not n[1] and KW[c] in n[0].lower()), None)   # a need named before its data existed
            if hole: hole[:] = [hole[0], [c]]
            else: nd.append([NEED[c], [c]])
m.setdefault('categoryLabels', {}).update(LAB)
json.dump(m, open(pm, 'w'), separators=(',', ':'), ensure_ascii=False); print('r40 evidence weights on', len(ADD), 'profiles')
