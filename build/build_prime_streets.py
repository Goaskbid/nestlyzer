#!/usr/bin/env python3
"""r38 prime retail streets (owner 13 Dec 2026: "high street location ... you can be very selective" ... "more like gucci and
luxury retail"; "it must be working globally or we leave it").

Source: Cushman & Wakefield, Main Streets Across the World 2025: every surveyed prime retail street (141 streets in 50
markets: the Americas, Asia-Pacific and Europe tables plus Dubai from the global table) with its prime rent in US$ per sq ft
per year (build/source/prime_streets_2025.json). One survey, one method, one year for every street: a globally consistent
measure of where luxury and flagship retail actually pays the highest rents.

r39 (owner 14 Dec 2026: "nothing in LA? Nothing in Rio? come on!"): every surveyed street counts, not only the most expensive
street of each market, so Rodeo Drive (Beverly Hills), Ipanema (Rio de Janeiro), Miami, Melbourne, Montreal, Duesseldorf and
the others qualify. Each street is given to the current place whose centre lies nearest to it (5,000+ residents, within
15 km, same country); a whole-city entry whose districts are the ranked places is skipped; where that rule would pick a
neighbouring district, the source row names the right one (column place, "-": not in the place list).
Writes data/x/<cc>.json columns
  prime_s   score from the rent on a log scale: 100 for the world's most expensive street (US$2,231), about 70 at US$500,
            40 at US$100, 14 at US$25; a place with several surveyed streets keeps its best; empty everywhere else.
  prime_n   the surveyed street(s) in the place, best first, with their rents (shown in the place's score detail).
Safe to run again."""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    src = json.load(open(os.path.join(ROOT, 'build', 'source', 'prime_streets_2025.json')))
    meta = json.load(open(os.path.join(ROOT, 'data', 'meta.json'))); have = {c['cc'] for c in meta['countries']}
    top = max(r[6] for r in src['rows'])
    by = {}
    for r in src['rows']: by.setdefault(r[1], []).append(r)
    done, missing = [], []
    for cc in sorted(have):
        px = os.path.join(ROOT, 'data', 'x', cc + '.json'); xx = json.load(open(px)); n = xx['n']; col = [None] * n; nm = [None] * n
        if cc in by:
            sh = json.load(open(os.path.join(ROOT, 'data', 'c', cc + '.json'))); c = sh['cols']
            iP, iLa, iLo, iN = c.index('pop'), c.index('lat'), c.index('lon'), c.index('name'); iS = c.index('sup') if 'sup' in c else None
            iO = c.index('oid'); WH = set(map(str, (sh.get('world') or {}).get('whole') or []))
            for rank, _, city, street, la, lo, usd, hint in by[cc]:
                if hint == '-': missing.append(street); continue
                best, bd = None, 15.0
                if hint:
                    best = next((i for i, row in enumerate(sh['rows']) if row[iN] == hint and not (iS is not None and row[iS])), None); bd = 0.0
                    if best is None: raise SystemExit('prime street place not found: ' + hint)
                for i, row in enumerate(sh['rows'] if not hint else []):
                    if (iS is not None and row[iS]) or str(row[iO]) in WH: continue
                    if not isinstance(row[iP], (int, float)) or row[iP] < 5000 or row[iLa] is None: continue
                    d = math.hypot((row[iLa] - la) * 111.2, (row[iLo] - lo) * 111.2 * math.cos(math.radians(la)))
                    if d < bd: best, bd = i, d
                if best is None: missing.append(street); continue
                v = max(1, round(100 * math.log(usd / 12) / math.log(top / 12)))
                col[best] = max(col[best] or 0, v)
                nm[best] = (nm[best] + '; ' if nm[best] else '') + '%s (US$%s per sq ft a year, #%d of %d)' % (street, format(usd, ','), rank, len(src['rows']))
                done.append((rank, street, cc, sh['rows'][best][iN], round(bd, 1), v))
        T = xx['strs']
        def sid(t):
            if t not in T: T.append(t)
            return T.index(t)
        xx['cols']['prime_s'] = col; xx['cols']['prime_n'] = [sid(t) if t else None for t in nm]   # names live in strs, like port and lake names
        json.dump(xx, open(px, 'w'), separators=(',', ':'), ensure_ascii=False)
    for d in sorted(done): print('  %3d %-32s -> %s %s (%s km) %s' % (d[0], d[1][:32], d[2], d[3], d[4], d[5]))
    print('prime streets placed:', len(done), 'of', len(src['rows']), '; not placed:', missing)
    if len(done) < len(src['rows']) - 2: raise SystemExit('too many prime streets left unplaced')


if __name__ == '__main__':
    main()
