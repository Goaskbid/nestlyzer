#!/usr/bin/env python3
"""r38 prime retail streets (owner 13 Dec 2026: "high street location ... you can be very selective" ... "more like gucci and
luxury retail"; "it must be working globally or we leave it").

Source: Cushman & Wakefield, Main Streets Across the World 2025, the table of the most expensive retail street in each of 50
markets worldwide (build/source/prime_streets_2025.json). One survey, one method, one year for every market: a globally
consistent measure of where luxury and flagship retail actually pays the highest rents.

Each street is given to the current place whose centre lies nearest to it (50,000+ residents, within 15 km, same country):
Westminster for New Bond Street, Manhattan for Fifth Avenue, Zurich for the Bahnhofstrasse. A whole-city entry that
the site lists only for reference (Shanghai, Toronto, São Paulo, whose districts are the ranked places) is skipped. Where that rule picks a
neighbouring district, the source row names the right one (column place); Ho Chi Minh City's District 1 is not in the place
list, so Dong Khoi is not placed. Writes data/x/<cc>.json column
prime_s: 100 for the world's most expensive street, falling 2 points per rank to 2 for rank 50; empty everywhere else.
Safe to run again."""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    src = json.load(open(os.path.join(ROOT, 'build', 'source', 'prime_streets_2025.json')))
    meta = json.load(open(os.path.join(ROOT, 'data', 'meta.json'))); have = {c['cc'] for c in meta['countries']}
    by = {}
    for r in src['rows']: by.setdefault(r[2], []).append(r)
    done = []
    for cc in sorted(have):
        px = os.path.join(ROOT, 'data', 'x', cc + '.json'); xx = json.load(open(px)); n = xx['n']; col = [None] * n
        if cc in by:
            sh = json.load(open(os.path.join(ROOT, 'data', 'c', cc + '.json'))); c = sh['cols']
            iP, iLa, iLo, iN = c.index('pop'), c.index('lat'), c.index('lon'), c.index('name'); iS = c.index('sup') if 'sup' in c else None
            iO = c.index('oid'); WH = set(map(str, (sh.get('world') or {}).get('whole') or []))   # whole-city entries are not ranked (their districts are): use the district
            for rank, city, _, street, la, lo, hint in by[cc]:
                best, bd = None, 15.0
                if hint == '-': continue
                if hint:
                    best = next((i for i, row in enumerate(sh['rows']) if row[iN] == hint and not (iS is not None and row[iS])), None); bd = 0.0
                    if best is None: raise SystemExit('prime street place not found: ' + hint)
                for i, row in enumerate(sh['rows'] if not hint else []):
                    if (iS is not None and row[iS]) or str(row[iO]) in WH: continue
                    if not isinstance(row[iP], (int, float)) or row[iP] < 50000 or row[iLa] is None: continue
                    d = math.hypot((row[iLa] - la) * 111.2, (row[iLo] - lo) * 111.2 * math.cos(math.radians(la)))
                    if d < bd: best, bd = i, d
                if best is not None:
                    v = 100 - (rank - 1) * 2
                    col[best] = max(col[best] or 0, v); done.append((rank, street, cc, sh['rows'][best][iN], round(bd, 1)))
        xx['cols']['prime_s'] = col
        json.dump(xx, open(px, 'w'), separators=(',', ':'), ensure_ascii=False)
    for d in sorted(done): print('  %2d %s -> %s %s (%s km)' % (d[0], d[1][:30], d[2], d[3], d[4]))
    print('prime streets placed:', len(done), 'of', len(src['rows']))


if __name__ == '__main__':
    main()
