#!/usr/bin/env python3
"""Retired in r42 (owner 19 Dec 2026: "i really really cannot take any risks"). The prime-street figures came from a
commercial survey whose terms do not allow republication, so the source table was deleted from the repository and no
column is written. Kept as a step that does nothing because the publishing workflow (.github/workflows/site.yml) still
calls it; the workflow update shipped with r42 drops the call. It also removes any leftover prime columns."""
import glob, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for f in glob.glob(os.path.join(ROOT, 'data', 'x', '*.json')):
    d = json.load(open(f, encoding='utf-8')); c = d.get('cols', {})
    if any(k in c for k in ('prime_s', 'prime_n')):
        for k in ('prime_s', 'prime_n'): c.pop(k, None)
        json.dump(d, open(f, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
print('prime streets: retired (no third-party survey data is used)')
