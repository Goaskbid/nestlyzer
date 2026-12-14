"""Site integrity gate (owner master mandate, 7 Dec 2026). Runs on the built public folder (default _site) and fails on any
defect class that has ever reached the live site. One check per defect class; every newly found defect gets a check here.

  python3 tests/site_integrity.py [_site]

Checks (numbers refer to docs/ANTI-REGRESSION.md):
  N4     internal links and assets in 1,500 sampled pages resolve to a file in the build
  N5     every sitemap URL: file exists, canonical is itself, no noindex, not blocked by robots.txt
  N6     robots.txt names the sitemap; CSS, JS, assets and data are never blocked
  N7     homepage and the key static pages are in the sitemap
  N8     titles and descriptions present and unique across indexable pages
  N9     exactly one H1 and server-rendered main content on every indexable page
  N11    every JSON-LD block parses; no undefined, null or empty name/url inside
  N12    public counts (places, countries, profiles, Swiss municipalities) equal data/facts.json everywhere
  N13    no unresolved or empty template values in visible text ("at .", undefined, NaN, ${, {{, null)
  N14    no placeholder links (href="#", "", javascript:) and no placeholder text (lorem, TODO, TBD, FIXME)
  N15    no developer panels, debug output or internal source identifiers in public HTML
  N16    no duplicate URLs in the sitemaps; one URL form
  N17    every <img> has a file behind it and an alt attribute
  A3     ranking lists link places with static URLs; the app only as a separate explicit link
  A4     every source and measure links a real web address
  A8     no two indexable pages with the same main text
  I      no change-history date in the future; data/facts.json is internally consistent
"""
import json, os, re, sys, html, random, collections, datetime
from urllib.parse import urlparse, unquote

SITE = sys.argv[1] if len(sys.argv) > 1 else '_site'
ORIGIN = 'https://nestlyzer.com'
fails = collections.OrderedDict()
def check(key, ok, detail=''):
    print(('ok   ' if ok else 'FAIL ') + key + (': ' + detail if detail and not ok else ''))
    if not ok: fails[key] = detail
def rd(p):
    with open(os.path.join(SITE, p), encoding='utf-8', errors='replace') as f: return f.read()
def path_of(url):
    p = unquote(urlparse(url).path)
    if p.endswith('/'): p += 'index.html'
    return p.lstrip('/')
def exists(url): return os.path.isfile(os.path.join(SITE, path_of(url)))
def meta(s, name):
    m = re.search(r'<meta\s+name=["\']?' + name + r'["\']?\s+content=("([^"]*)"|\'([^\']*)\'|([^\s>]+))', s, re.I)
    return html.unescape(m.group(2) or m.group(3) or m.group(4) or '') if m else None
def canon(s):
    m = re.search(r'<link\s+rel=["\']?canonical["\']?\s+href=["\']?([^"\'\s>]+)', s, re.I); return m.group(1) if m else None
def title(s):
    m = re.search(r'<title>(.*?)</title>', s, re.S | re.I); return html.unescape(m.group(1)).strip() if m else ''
def strip_code(s):
    s = re.sub(r'<(script|style|noscript|template)\b.*?</\1>', ' ', s, flags=re.S | re.I)
    return re.sub(r'<!--.*?-->', ' ', s, flags=re.S)
def visible(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', strip_code(s))))

facts = json.load(open(os.path.join(SITE, 'data/facts.json')))
check('F data/facts.json is consistent (places = sum of countries, profiles = household + business)',
      facts['places'] == sum(c['official_units'] for c in facts['countries_detail'].values()) and facts['profiles'] == facts['household_profiles'] + facts['business_profiles'] and facts['countries'] == len(facts['countries_detail']))

# ---------- robots and sitemaps ----------
robots = rd('robots.txt')
check('N6 robots.txt names the sitemap index', ORIGIN + '/sitemap.xml' in robots)
star = robots.split('User-agent: *', 1)[1].split('User-agent:', 1)[0] if 'User-agent: *' in robots else ''
dis = [l.split(':', 1)[1].strip() for l in star.splitlines() if l.lower().startswith('disallow:') and l.split(':', 1)[1].strip()]
def blocked(p): return any(re.match('^' + re.escape(d).replace(r'\*', '.*'), p) for d in dis)
check('N6 robots.txt never blocks CSS, JS, assets or data', not any(blocked(p) for p in ['/assets/site.css', '/assets/top.js', '/app.js', '/data/meta.json', '/vendor/x.js']), str(dis))
subs = re.findall(r'<loc>([^<]+)</loc>', rd('sitemap.xml'))
urls = []
for sm in subs: urls += re.findall(r'<loc>([^<]+)</loc>', rd(path_of(sm)))
check('N5 sitemap index lists sitemaps that exist', bool(subs) and all(exists(s) for s in subs))
check('N16 no URL twice in the sitemaps', len(urls) == len(set(urls)), str([u for u, n in collections.Counter(urls).items() if n > 1][:5]))
odd = [u for u in urls if not (u.startswith(ORIGIN + '/') and (u.endswith('/') or u.endswith('.csv')))]
check('N16 one URL form (https, own host, trailing slash)', not odd, str(odd[:5]))
paths = [urlparse(u).path for u in urls]
check('N5 no sitemap URL is blocked by robots.txt', not [p for p in paths if blocked(p)], str([p for p in paths if blocked(p)][:5]))
missing = [u for u in urls if not exists(u)]
check('N5 every sitemap URL is a page in the build', not missing, str(missing[:5]))
KEY = ['/', '/best/', '/business/', '/rankings/', '/world/', '/method/', '/press/', '/about/', '/sources/', '/insights/', '/atlas/', '/capabilities/', '/facts/', '/places/']
check('N7 homepage and key static pages are in the sitemap', all(ORIGIN + k in set(urls) for k in KEY), str([k for k in KEY if ORIGIN + k not in set(urls)]))

# ---------- every sitemap page ----------
titles, descs, bodies = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
bad = collections.defaultdict(list)
EMPTY = [(re.compile(r'\b(?:at|in|of|on|from|by|with|to|for|and|is|was|are)\s+[.,;:](?:\s|$)'), 'dangling word before punctuation'),
         (re.compile(r'\bundefined\b|\bNaN\b|\[object Object\]|\$\{|\{\{|\}\}'), 'unresolved value'),
         (re.compile(r'(?<![\w-])null(?![\w-])'), 'null in text'),
         (re.compile(r'\(\s*\)|\s,\s*,|:\s*\.(?:\s|$)'), 'empty brackets or list slot')]
PLACEHOLDER = re.compile(r'\b(lorem ipsum|TODO|TBD|FIXME|placeholder text)\b', re.I)
DEV = re.compile(r'internal:|source-code|debug panel|test lab|relay setup|data-debug|\bbuild/[a-z_0-9]+\.(?:py|mjs|js)\b', re.I)   # r38 IP audit: no build-script paths on pages
NUM = lambda x: int(x.replace(',', ''))
CN = {x['name']: x['official_units'] for x in facts['countries_detail'].values()}
CNRX = re.compile(r'(?<!mapped )\b([\d,]{2,}) (places|municipalities)(?: and city districts)? (?:in|of) (' + '|'.join(sorted(map(re.escape, CN), key=len, reverse=True)) + r')\b(?! (?:pass|qualify|that qualify|are eligible|meet|ranked for the|ranked for this))')   # subsets that pass a profile's minimums are a different scope
random.seed(7)
sample_links = set(random.sample(range(len(urls)), min(1500, len(urls))))
link_missing, img_bad = collections.Counter(), []
for i, u in enumerate(urls):
    if u.endswith('.csv'): continue
    s = rd(path_of(u)); v = visible(s); pth = urlparse(u).path; code_free = strip_code(s)
    t, d = title(s), meta(s, 'description'); rb = meta(s, 'robots') or ''
    if canon(s) != u: bad['N5 canonical is the URL itself'].append(u + ' -> ' + str(canon(s)))
    if 'noindex' in rb: bad['N5 no noindex page in the sitemap'].append(u)
    if not re.search(r'<html[^>]*\blang=["\']?en', s): bad['G lang="en" on every page'].append(u)
    if not t: bad['N8 every page has a title'].append(u)
    if not d: bad['N8 every page has a meta description'].append(u)
    titles[t].append(u); descs[d].append(u)
    h1 = len(re.findall(r'<h1[\s>]', code_free, re.I))
    if h1 != 1: bad['N9 exactly one H1'].append(f'{u} ({h1})')
    main = re.search(r'<main\b.*?</main>', s, re.S | re.I)
    if not main or len(visible(main.group(0)).split()) < 40: bad['N9 server-rendered main content'].append(u)
    if main: bodies[hash(re.sub(r'\d', '0', visible(main.group(0))))].append(u)
    for rx, why in EMPTY:
        m = rx.search(v)
        if m: bad['N13 no empty or unresolved template values'].append(f'{u}: {why}: …{v[max(0, m.start() - 50):m.end() + 20]}…'); break
    m = PLACEHOLDER.search(v)
    if m: bad['N14 no placeholder text'].append(f'{u}: {m.group(0)}')
    if re.search(r'<a\b[^>]*\bhref=["\']?(#["\'\s>]|["\']{2}|javascript:)', code_free, re.I): bad['N14 no placeholder links'].append(u)
    m = DEV.search(code_free)
    if m: bad['N15 no developer panels or internal identifiers'].append(f'{u}: {m.group(0)}')
    for b in re.findall(r'<script type="?application/ld\+json"?>(.*?)</script>', s, re.S):
        try:
            js = json.dumps(json.loads(b))
            if re.search(r'"(undefined|NaN)"|: null|"name": ""|"url": ""', js): bad['N11 JSON-LD has no empty or null values'].append(u)
        except Exception as e: bad['N11 JSON-LD parses'].append(f'{u}: {e}')
    # N12: public counts, in the visible text and in the title, description and structured data
    v = ' '.join([t, d or ''] + [html.unescape(x) for x in re.findall(r'"description":"([^"]*)"', s)] + [v])
    for m in re.finditer(r'([\d,]{3,}) (?:places|locations|municipalities and city districts) in (\d+) countries', v):
        if NUM(m.group(1)) != facts['places'] or int(m.group(2)) != facts['countries']: bad['N12 places and countries match data/facts.json'].append(f'{u}: {m.group(0)}')
    for m in re.finditer(r'\b(\d+) household (?:profiles|and (\d+) business)', v):
        if int(m.group(1)) != facts['household_profiles'] or (m.group(2) and int(m.group(2)) != facts['business_profiles']): bad['N12 profile counts match data/facts.json'].append(f'{u}: {m.group(0)}')
    for m in re.finditer(r'\b(\d+) (?:business (?:site )?profiles|profiles for business)', v):
        if int(m.group(1)) != facts['business_profiles']: bad['N12 profile counts match data/facts.json'].append(f'{u}: {m.group(0)}')
    if not pth.startswith('/rankings/regions/'):
        for m in re.finditer(r'\b(\d+) (?:household and business )?profiles\b', v):
            n = int(m.group(1))
            if n > 20 and n not in (facts['household_profiles'], facts['business_profiles'], facts['profiles']): bad['N12 profile counts match data/facts.json'].append(f'{u}: {m.group(0)}')
    for m in CNRX.finditer(v):
        if NUM(m.group(1)) != CN[m.group(3)]: bad['N12 country place counts match data/facts.json'].append(f'{u}: {m.group(0)}')
    if pth.startswith('/switzerland/') or pth == '/':
        for m in re.finditer(r'([\d,]+) (?:Swiss )?municipalities(?!(?: and city districts)? in \d+ countries)', v):
            if NUM(m.group(1)) > 1000 and NUM(m.group(1)) != facts['countries_detail']['CH']['official_units']: bad['N12 Swiss municipality count matches data/facts.json'].append(f'{u}: {m.group(0)}')
    if re.match(r'^/(world|rankings)/', pth) and re.search(r'<li[^>]*>\s*(?:<span class="?wx-rk"?[^>]*>[^<]*</span>)?\s*<a(?![^>]*rk-app)[^>]*href="?/#/explore', s): bad['A3 ranking lists link static place pages, not the app'].append(u)
    if i in sample_links:
        for h in re.findall(r'(?:href|src)=["\']?(/[^"\'\s>#?]*)', code_free):
            if h.startswith('//') or h == '/': continue
            q = h + ('index.html' if h.endswith('/') else '')
            if not os.path.isfile(os.path.join(SITE, unquote(q).lstrip('/'))): link_missing[h] += 1
        for im in re.findall(r'<img\b[^>]*>', code_free, re.I):
            src = re.search(r'\bsrc=["\']?([^"\'\s>]+)', im)
            if not re.search(r'\balt=', im) or (src and src.group(1).startswith('/') and not os.path.isfile(os.path.join(SITE, unquote(src.group(1).split('?')[0]).lstrip('/')))): img_bad.append(u + ' ' + im[:80])
for k in ['N5 canonical is the URL itself', 'N5 no noindex page in the sitemap', 'G lang="en" on every page', 'N8 every page has a title', 'N8 every page has a meta description', 'N9 exactly one H1', 'N9 server-rendered main content',
          'N11 JSON-LD parses', 'N11 JSON-LD has no empty or null values', 'N12 places and countries match data/facts.json', 'N12 profile counts match data/facts.json', 'N12 country place counts match data/facts.json', 'N12 Swiss municipality count matches data/facts.json',
          'N13 no empty or unresolved template values', 'N14 no placeholder text', 'N14 no placeholder links', 'N15 no developer panels or internal identifiers', 'A3 ranking lists link static place pages, not the app']:
    check(k, not bad[k], f'{len(bad[k])} pages, e.g. ' + ' | '.join(bad[k][:4]))
dt = {t: us for t, us in titles.items() if len(us) > 1}; dd = {d: us for d, us in descs.items() if len(us) > 1}; db = {k: us for k, us in bodies.items() if len(us) > 1}
check('N8 titles unique', not dt, f'{len(dt)} shared, e.g. ' + ' | '.join(f'{t!r} x{len(us)}' for t, us in list(dt.items())[:3]))
check('N8 descriptions unique', not dd, f'{len(dd)} shared, e.g. ' + ' | '.join(f'{d[:60]!r} x{len(us)}' for d, us in list(dd.items())[:3]))
check('A8 no two indexable pages with the same main text (numbers aside)', not db, f'{len(db)} groups, e.g. ' + ' | '.join(' = '.join(us[:2]) for us in list(db.values())[:3]))
check('N4 internal links and assets resolve (1,500 sampled pages)', not link_missing, str(link_missing.most_common(6)))
check('N17 images exist and carry alt text', not img_bad, str(img_bad[:4]))

# ---------- published data ----------
M = json.load(open(os.path.join(SITE, 'data/meta.json')))
badsrc = [k for k, x in (M.get('sources') or {}).items() if isinstance(x, dict) and x.get('url') and not re.match(r'^https?://\S+$', x['url'])]
badsrc += [f['id'] for f in M.get('factors', []) if f.get('source_url') and not re.match(r'^https?://\S+$', f['source_url'])]
check('A4 every source and measure links a real web address', not badsrc, str(badsrc[:6]))
check('A4 no retired product name in published sources', 'MunicipalityRank' not in json.dumps(M.get('sources')))
today = datetime.date.today().isoformat()
cap = json.load(open(os.path.join(SITE, 'data/capabilities.json')))
check('I no change-history date in the future', all(h['date'] <= today for h in cap.get('history', [])), str([h['date'] for h in cap.get('history', []) if h['date'] > today]))
# r34 (owner 12 Dec: the private address must not appear anywhere public; info@nestlyzer.com is the public contact)
priv = []
for dp, dn, fn in os.walk(SITE):
    for f in fn:
        if f.endswith(('.html', '.json', '.txt', '.xml', '.js', '.md')):
            try: b = open(os.path.join(dp, f), 'rb').read()
            except Exception: continue
            if b'icloud.com' in b or b'torsten.sauter@' in b: priv.append(os.path.relpath(os.path.join(dp, f), SITE))
check('C no private e-mail address on public pages', not priv, str(priv))
check('C the legal page names info@nestlyzer.com with a working mailto link', 'mailto:info@nestlyzer.com' in rd('legal/index.html'))
# r31 (owner: copyright everywhere): every kind of page names the rights holder
cp_miss = [f for f in ['index.html', 'press/index.html', 'embed/index.html', 'atlas/explorer/index.html', 'rankings/households/ch/young-family/index.html', 'switzerland/zurich/meilen/index.html'] if os.path.isfile(os.path.join(SITE, f)) and not re.search(r'name="?copyright"? content="?\u00a9 2026', rd(f))]
check('IP every kind of page carries a copyright notice', not cp_miss, str(cp_miss))
# r31 widgets for other websites: every credit link in the generated code points to a published page
EI = os.path.join(SITE, 'data/embed/index.json')
if os.path.isfile(EI):
    ei = json.load(open(EI)); miss = [u for c in ei['rankPaths'].values() for u in c.values() if not exists(u)] + [u for u in ei['countryPaths'].values() if not exists(u)]
    check('W widget credit links point to published pages', not miss, str(miss[:5]))
    check('W every country has widget data', all(os.path.isfile(os.path.join(SITE, 'data/embed/' + c[0] + '.json')) for c in ei['countries']))
    check('W the widget page exists and is not indexed', exists('/embed/w/') and 'noindex' in rd('embed/w/index.html'))
print(f'SITE INTEGRITY: {"PASS" if not fails else "FAIL"} ({len(urls)} sitemap URLs, {len(fails)} failed checks)')
sys.exit(1 if fails else 0)
