#!/usr/bin/env python3
"""r38 local competition and crowding for consumer-facing and trade sites (owner 13 Dec 2026: "there needs to be an assessment
of crowding and local competition for all these. that differs from other profiles").

Writes two columns into data/x/<cc>.json, both 0-100 percentiles within the country (100 = better for a new outlet):

  comp_s   local competition. A shop draws customers only as far as the next bigger centre lets it (the gravity, or Huff,
           model of retail trade areas). capture = own residents / (own residents + residents of every other current place
           within 25 km, each weighted 1 / (1 + (d / 6 km)^2)). A town next to a big city keeps little of its own spending;
           a regional centre with no bigger rival keeps most. Second part: how many other centres of 10,000+ residents lie
           within 10 km (each is a cluster of existing outlets). comp = 70 % capture + 30 % fewer rival centres.
           Where outlet counts per place are published (United Kingdom: supermarkets per 10,000 and places to eat per 1,000
           residents), more outlets per resident count as more competition: half of the score then comes from them.
  core     1 where no other current place within 25 km has more than 1.18 times as many people within 10 km of it: the heart
           of a city (Manhattan, Westminster, Zurich) rather than one of its suburbs or outer boroughs.
  crowd_s  crowding: residents per km² within 10 km (pop10 / 314 km²). 100 = least crowded (easy access, parking, lower rents);
           used only where crowding hurts the site (drive-through, supermarket car park, retail park, trade counter).

Both are estimates from where people live, not counts of competing outlets (no open data per place outside the UK). The
engine labels them so. Former municipalities (sup) are left out of the sums. Safe to run again."""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R_KM, HALF_KM, RIVAL_KM, RIVAL_POP = 25.0, 6.0, 10.0, 10000


def pct(vals):
    idx = [i for i, v in enumerate(vals) if v is not None]
    order = sorted(idx, key=lambda i: vals[i]); out = [None] * len(vals); n = len(order)
    if n == 0: return out
    i = 0
    while i < n:
        j = i
        while j + 1 < n and vals[order[j + 1]] == vals[order[i]]: j += 1
        r = (i + j) / 2 / max(1, n - 1) * 100
        for k in range(i, j + 1): out[order[k]] = round(r, 1)
        i = j + 1
    return out


def one(cc):
    pc, px = os.path.join(ROOT, 'data', 'c', cc + '.json'), os.path.join(ROOT, 'data', 'x', cc + '.json')
    sh, xx = json.load(open(pc)), json.load(open(px)); c = sh['cols']; rows = sh['rows']; n = len(rows)
    iP, iLa, iLo = c.index('pop'), c.index('lat'), c.index('lon'); iS = c.index('sup') if 'sup' in c else None
    P = [r[iP] if isinstance(r[iP], (int, float)) else None for r in rows]; La = [r[iLa] for r in rows]; Lo = [r[iLo] for r in rows]
    cur = [P[i] is not None and La[i] is not None and Lo[i] is not None and not (iS is not None and rows[i][iS]) for i in range(n)]
    q10 = xx['cols'].get('pop10') or [None] * n; Q = [v if isinstance(v, (int, float)) else (P[i] or 0) for i, v in enumerate(q10)]
    g = 0.25; grid = {}
    for i in range(n):
        if cur[i]: grid.setdefault((int(La[i] // g), int(Lo[i] // g)), []).append(i)
    cap, riv, core = [None] * n, [None] * n, [None] * n
    for i in range(n):
        if not cur[i]: continue
        la, lo = La[i], Lo[i]; kx = math.cos(math.radians(la)) * 111.2; s = 0.0; rv = 0; big = False
        gi, gj = int(la // g), int(lo // g); span = int(math.ceil(R_KM / (g * max(30.0, kx)))) + 1
        for a in range(-2, 3):
            for b in range(-span, span + 1):
                for j in grid.get((gi + a, gj + b), ()):
                    if j == i: continue
                    d = math.hypot((La[j] - la) * 111.2, (Lo[j] - lo) * kx)
                    if d > R_KM: continue
                    s += P[j] / (1 + (d / HALF_KM) ** 2)
                    if d <= RIVAL_KM and P[j] >= RIVAL_POP: rv += 1
                    if Q[j] * 0.85 > Q[i]: big = True
        cap[i] = P[i] / (P[i] + s) if P[i] + s > 0 else None; riv[i] = rv; core[i] = 0 if big else 1
    pc_cap, pc_riv = pct(cap), pct(riv)
    comp = [None if pc_cap[i] is None else 0.7 * pc_cap[i] + 0.3 * (100 - pc_riv[i]) for i in range(n)]
    # published outlet counts (UK): more outlets per resident = more competition
    fr = sh.get('fr') or {}
    if fr.get('n_supermarkets_10k') or fr.get('n_food_outlets_uk'):
        def z(k):
            v = fr.get(k) or [None] * n; return pct([x if isinstance(x, (int, float)) else None for x in v])
        a, b = z('n_supermarkets_10k'), z('n_food_outlets_uk')
        for i in range(n):
            o = [v for v in (a[i], b[i]) if v is not None]
            if comp[i] is not None and o: comp[i] = 0.5 * comp[i] + 0.5 * (100 - sum(o) / len(o))
    comp = pct(comp)
    p10 = xx['cols'].get('pop10') or [None] * n
    crowd = [None if not isinstance(v, (int, float)) else -v for v in p10]
    xx['cols']['comp_s'] = [None if v is None else round(v) for v in comp]
    xx['cols']['core'] = core   # 1 = the largest place within 25 km (a city, not one of its suburbs)
    xx['cols']['crowd_s'] = [None if v is None else round(v) for v in pct(crowd)]
    json.dump(xx, open(px, 'w'), separators=(',', ':'), ensure_ascii=False)
    return sum(v is not None for v in comp), n


def main():
    meta = json.load(open(os.path.join(ROOT, 'data', 'meta.json')))
    tot = 0
    for c in meta['countries']:
        k, n = one(c['cc']); tot += k
    print('competition and crowding for', tot, 'places in', len(meta['countries']), 'countries')


if __name__ == '__main__':
    main()
