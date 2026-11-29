#!/usr/bin/env python3
"""r23 (audit NZ13-11): apply dated administrative changes from build/source/admin_lifecycle.json. A unit that no longer exists
is marked superseded (kept as a historical record, left out of current rankings) and its change is recorded in the country file
under lifecycle. Idempotent. Run: python3 build/fix_lifecycle_r23.py --write"""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L = json.load(open(os.path.join(R, 'build/source/admin_lifecycle.json'), encoding='utf-8'))['units']
changed = 0; missing = []
for u in L:
    cc, oid = u['id'].split(':', 1); P = os.path.join(R, 'data', 'c', cc + '.json'); d = json.load(open(P, encoding='utf-8')); C = {k: i for i, k in enumerate(d['cols'])}
    row = next((r for r in d['rows'] if str(r[C['oid']]) == oid), None)
    if row is None: missing.append(u['id']); continue
    lc = d.setdefault('lifecycle', {})
    if not row[C['sup']] or oid not in lc:
        row[C['sup']] = 1; lc[oid] = {k: u[k] for k in ('name', 'type', 'valid_to', 'change', 'successors', 'source', 'url')}; changed += 1
        if '--write' in sys.argv: json.dump(d, open(P, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
    print(u['id'], u['name'], 'superseded from', u['valid_to'])
# keep data/meta.json counts in step (n = active places, superseded = historical records)
MP = os.path.join(R, 'data', 'meta.json'); ms = open(MP, encoding='utf-8').read()
for cc in sorted({u['id'].split(':', 1)[0] for u in L}):
    d = json.load(open(os.path.join(R, 'data', 'c', cc + '.json'), encoding='utf-8')); C = {k: i for i, k in enumerate(d['cols'])}
    ns = sum(1 for r in d['rows'] if r[C['sup']]); na = len(d['rows']) - ns
    import re
    ms2 = re.sub(r'(\{"cc":"%s","name":"[^"]*","n":)\d+(,"nAll":\d+,"superseded":)\d+' % cc, lambda m: m.group(1) + str(na) + m.group(2) + str(ns), ms, count=1)
    if ms2 != ms and '--write' in sys.argv: ms = ms2; open(MP, 'w', encoding='utf-8').write(ms)
print('changed', changed, '| not found', missing); sys.exit(1 if missing else 0)
