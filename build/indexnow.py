#!/usr/bin/env python3
"""IndexNow (r27): tell Bing (and through it DuckDuckGo, Ecosia, Yahoo and ChatGPT search), Yandex, Seznam, Naver and
Yep which pages changed, right after a release is built. Google does not take part; it reads the sitemap.

How it works, with nothing to set up:
  * the key below is public by design; build_site.mjs publishes it as https://nestlyzer.com/<key>.txt;
  * the changed pages are the sitemap entries that are new or have a newer <lastmod> than the sitemaps still live
    on nestlyzer.com (the previous release). If the live sitemaps cannot be read, only the main pages are sent;
  * it runs only inside the publishing workflow of Goaskbid/nestlyzer on main, after every test passed (smoke.py
    calls it last). Locally and in the release gate it only prints what it would send. It never fails a build.
"""
import json, os, re, sys, urllib.request

KEY = '10d1fe31fae5454020e7e29c54922234'
HOST = 'nestlyzer.com'
SITE = 'https://' + HOST
ENDPOINT = 'https://api.indexnow.org/indexnow'
MAIN = ['/', '/capabilities/', '/rankings/', '/world/', '/atlas/explorer/', '/method/', '/insights/', '/best/', '/business/']


def entries(xml):
    return {m.group(1): (m.group(2) or '') for m in re.finditer(r'<loc>([^<]+)</loc>(?:\s*<lastmod>([^<]+)</lastmod>)?', xml)}


def local_sitemaps(site):
    out = {}
    idx = open(os.path.join(site, 'sitemap.xml'), encoding='utf-8').read()
    for loc in re.findall(r'<loc>([^<]+)</loc>', idx):
        f = os.path.join(site, loc.replace(SITE + '/', ''))
        if os.path.exists(f): out[loc] = open(f, encoding='utf-8').read()
    return out


def fetch(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': 'nestlyzer-indexnow/1 (+' + SITE + '/)'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return r.read().decode('utf-8', 'replace')


def changed(site):
    new_maps, urls = local_sitemaps(site), []
    try:
        for loc, xml in new_maps.items():
            old = entries(fetch(loc))
            for u, lm in entries(xml).items():
                if u not in old or (lm and lm != old[u]): urls.append(u)
        how = 'compared with the live sitemaps'
    except Exception as e:
        urls, how = [], f'live sitemaps not readable ({e.__class__.__name__}); main pages only'
    urls = list(dict.fromkeys([SITE + p for p in MAIN if os.path.exists(os.path.join(site, p.strip('/'), 'index.html')) or p == '/'] * (not urls) + urls))
    return urls[:20000], how


def main(site):
    live = os.environ.get('GITHUB_ACTIONS') == 'true' and os.environ.get('GITHUB_REPOSITORY') == 'Goaskbid/nestlyzer' \
        and os.environ.get('GITHUB_REF') == 'refs/heads/main' and os.environ.get('GITHUB_WORKFLOW') == 'Build and publish nestlyzer.com'
    if not live:
        print('IndexNow: not sent here; only the publishing workflow sends (key file ' + KEY + '.txt).'); return
    urls, how = changed(site)
    note = [f'IndexNow: {len(urls)} changed pages ({how}).']
    for i in range(0, len(urls), 10000):
        body = json.dumps({'host': HOST, 'key': KEY, 'keyLocation': f'{SITE}/{KEY}.txt', 'urlList': urls[i:i + 10000]}).encode()
        req = urllib.request.Request(ENDPOINT, data=body, headers={'Content-Type': 'application/json; charset=utf-8'})
        try:
            with urllib.request.urlopen(req, timeout=30) as r: note.append(f'IndexNow batch {i // 10000 + 1}: HTTP {r.status}')
        except urllib.error.HTTPError as e: note.append(f'IndexNow batch {i // 10000 + 1}: HTTP {e.code} (202 or 200 = accepted; 403 right after the first release = key file not live yet, fine from the next one)')
        except Exception as e: note.append(f'IndexNow batch {i // 10000 + 1}: not sent ({e.__class__.__name__})')
    print('\n'.join(note))
    s = os.environ.get('GITHUB_STEP_SUMMARY')
    if s:
        with open(s, 'a') as f: f.write('\n'.join(note) + '\n')


if __name__ == '__main__':
    try: main(sys.argv[1] if len(sys.argv) > 1 else '_site')
    except Exception as e: print('IndexNow skipped:', e.__class__.__name__, e)
