"""Live verification after a deployment (owner master mandate O). Reads the LIVE site, never a local build.

  python3 tests/live_verify.py https://nestlyzer.com [expected-version]

A fixed, small sample (key pages plus every n-th sitemap URL, at most 80 requests) so it stays a deployment test, not a
crawl. Fails when: the live VERSION.txt is not the release just deployed; robots.txt or the sitemap index is missing or
names another host; a sampled URL is not 200, has another canonical, carries noindex or has no title, description or H1;
the live data/facts.json disagrees with the counts on the live home page.
"""
import json, re, sys, time, urllib.request, html
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'https://nestlyzer.com').rstrip('/')
WANT = sys.argv[2] if len(sys.argv) > 2 else None
fails = []
def get(u, tries=3):
    for k in range(tries):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'nestlyzer-live-verify/1'}), timeout=30)
            return r.status, r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e: return e.code, ''
        except Exception:
            if k == tries - 1: return 0, ''
            time.sleep(5)
def check(k, ok, d=''):
    print(('ok   ' if ok else 'FAIL ') + k + ('' if ok else ': ' + d))
    if not ok: fails.append(k)
st, v = get(BASE + '/VERSION.txt')
check('live VERSION.txt answers', st == 200, str(st))
if WANT: check('live version is the release just deployed', WANT in v, f'live {v.strip()[:60]!r}, expected {WANT}')
st, rb = get(BASE + '/robots.txt'); check('robots.txt names the sitemap index', st == 200 and BASE + '/sitemap.xml' in rb)
check('robots.txt blocks no public page folder', not re.search(r'^Disallow:\s*/(places|best|business|rankings|assets|data)\b', rb.split('User-agent: GPTBot')[0], re.M))
st, idx = get(BASE + '/sitemap.xml'); subs = re.findall(r'<loc>([^<]+)</loc>', idx)
check('sitemap index lists sitemaps on this host', st == 200 and subs and all(s.startswith(BASE + '/') for s in subs))
urls = []
for s in subs:
    _, t = get(s); urls += re.findall(r'<loc>([^<]+)</loc>', t)
check('sitemaps list URLs', len(urls) > 1000, str(len(urls)))
key = [BASE + p for p in ['/', '/best/', '/business/', '/rankings/', '/world/', '/method/', '/facts/', '/press/', '/about/', '/sources/', '/insights/', '/atlas/']]
check('key pages are in the sitemap', all(k in set(urls) for k in key), str([k for k in key if k not in set(urls)]))
sample = key + [u for i, u in enumerate(urls) if i % max(1, len(urls) // 66) == 0][:68]
bad = []
for u in sample:
    st, s = get(u)
    if st != 200: bad.append(f'{st} {u}'); continue
    c = re.search(r'<link\s+rel=["\']?canonical["\']?\s+href=["\']?([^"\'\s>]+)', s)
    if not c or c.group(1) != u: bad.append(f'canonical {u} -> {c.group(1) if c else None}')
    if re.search(r'<meta\s+name=["\']?robots["\']?\s+content=["\']?[^>]*noindex', s, re.I): bad.append('noindex ' + u)
    if not re.search(r'<title>[^<]{5,}</title>', s) or not re.search(r'<meta\s+name=["\']?description', s) or len(re.findall(r'<h1[\s>]', s)) != 1: bad.append('title/description/H1 ' + u)
check(f'{len(sample)} sampled live pages: 200, own canonical, indexable, title, description, one H1', not bad, ' | '.join(bad[:6]))
st, f = get(BASE + '/data/facts.json')
if st == 200:
    F = json.loads(f); _, home = get(BASE + '/')
    check('live home page shows the counts of data/facts.json', f"{F['places']:,}" in home and f"{F['household_profiles']} + {F['business_profiles']}" in home, 'home page differs from facts.json')
else: check('live data/facts.json answers', False, str(st))
print(f'LIVE VERIFY: {"PASS" if not fails else "FAIL"} ({len(fails)} failed)'); sys.exit(1 if fails else 0)
