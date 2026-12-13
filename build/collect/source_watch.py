#!/usr/bin/env python3
"""Nestlyzer source watch (r36).

Owner, 12 December 2026: "we need an annual refresh cycle for all our data with a few reliable crawls. we can also refresh
something every day. and you need to find new data sources once old ones dry up".

What it does, once a day when the workflow build/collect/workflows/nz-source-watch.yml is switched on:
  * asks every official file Nestlyzer collects (build/collect/acquisition_plan.json) and every publisher page the site
    cites (data/meta.json "sources") for its headers only: one HEAD request each (a ranged GET of one byte where HEAD is
    refused). It downloads no data, follows no links and never touches the website or the scores. About 70 requests a day.
  * compares the answer with yesterday's (the state file): a new Last-Modified, ETag or size means "new figures are probably
    out"; a failure on three runs in a row means "this source may have dried up"; a permanent redirect means "it moved".
  * for a source that dried up or moved, it lists the replacement candidates recorded in source_alternatives.json, so the
    next refresh can switch sources instead of losing the measure.
  * writes a short Markdown report and the new state. The workflow posts the report to one issue, only when something
    changed, and keeps the state on the branch source-watch (not part of the website).

GitHub rules and limits (owner, 12 December: "all crawling must be fully compliant with github rules and limits"):
  * no crawling: a fixed list of addresses, headers only, no links followed, at most MAX_REQ requests a run;
  * polite: one request at a time per publisher, PAUSE seconds apart, an honest user agent naming the site;
  * once a day (the release rules allow no schedule more often than every 6 hours), a 10-minute job limit, about one
    minute of Actions time a day;
  * the state branch holds one small commit that is replaced each day (no history growth, far below GitHub's file limits);
  * an issue comment stays under GitHub's 65,536-character limit (the report is cut at MAX_REPORT characters).
The yearly cycle: every January the quarterly reminder becomes the annual full refresh (all sources re-collected, a new
year folded in, last year kept as history). Source health is watched every day in between.

Standard library only. Usage:
  python3 build/collect/source_watch.py --state state.json --report report.md [--timeout 20] [--offline]
"""
import argparse, datetime as dt, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UA = 'Nestlyzer-source-watch/1.0 (+https://nestlyzer.com/sources/; header check only, once a day)'
FAIL_RUNS = 3          # failures in a row before a source counts as dried up
STALE_DAYS = 800
MAX_REQ = 200          # hard ceiling of addresses asked per run
PAUSE = 1.0            # seconds between two requests to the same publisher
MAX_REPORT = 60000     # characters; GitHub issue bodies and comments take at most 65,536       # a file unchanged for longer than about two years and two months is flagged for review


def targets():
    """Every URL to watch: id, name, url, kind (file or page)."""
    out, seen = [], set()
    try:
        plan = json.load(open(os.path.join(ROOT, 'build/collect/acquisition_plan.json'), encoding='utf-8'))
        for t in plan.get('tasks', []):
            for u in (t.get('urls') or [])[:1]:
                if u not in seen and u.startswith('http') and 'query.wikidata.org/sparql' not in u:
                    seen.add(u); out.append({'id': t['id'], 'name': str(t.get('source') or t['id']), 'url': u, 'kind': 'file'})
    except (OSError, ValueError):
        pass
    try:
        meta = json.load(open(os.path.join(ROOT, 'data/meta.json'), encoding='utf-8'))
        for k, s in (meta.get('sources') or {}).items():
            u = (s or {}).get('url') or ''
            if u.startswith('http') and u not in seen:
                seen.add(u); out.append({'id': k, 'name': s.get('name') or k, 'url': u, 'kind': 'page'})
    except (OSError, ValueError):
        pass
    return out


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def probe(t, timeout):
    """Headers of one URL. Returns status, final location for redirects, Last-Modified, ETag, length."""
    op = urllib.request.build_opener(NoRedirect)
    res = {'status': None, 'moved_to': None, 'last_modified': None, 'etag': None, 'length': None, 'error': None}
    for method, extra in (('HEAD', {}), ('GET', {'Range': 'bytes=0-0'})):
        req = urllib.request.Request(t['url'], method=method, headers={'User-Agent': UA, **extra})
        try:
            with op.open(req, timeout=timeout) as r:
                h = r.headers
                res.update(status=r.status, last_modified=h.get('Last-Modified'), etag=h.get('ETag'),
                           length=h.get('Content-Range', '').split('/')[-1] if h.get('Content-Range') else h.get('Content-Length'), error=None)
                return res
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                res.update(status=e.code, moved_to=e.headers.get('Location'), error=None)
                return res
            res.update(status=e.code, error='HTTP %d' % e.code)
            if e.code not in (403, 405, 501):   # HEAD refused: try the one-byte GET; other errors are final
                return res
        except Exception as e:   # timeouts, DNS, TLS
            res.update(status=None, error=type(e).__name__ + ': ' + str(e)[:120])
    return res


def classify(prev, now, today):
    """New state entry and a verdict: ok, new, moved, failing, dried, stale."""
    st = dict(prev or {})
    st['checked'] = today
    ok = now['status'] is not None and (200 <= now['status'] < 300 or now['status'] in (302, 303, 307))
    if ok:
        st['fails'] = 0
        sig = [now.get('last_modified'), now.get('etag'), now.get('length')]
        changed = bool(st.get('sig')) and sig != st.get('sig') and any(sig)
        if changed or not st.get('since'):
            st['since'] = today
        st['sig'] = sig
        verdict = 'new' if changed else 'ok'
        lm = now.get('last_modified')
        if verdict == 'ok' and lm:
            try:
                age = (dt.datetime.strptime(today, '%Y-%m-%d') - dt.datetime.strptime(lm[5:16], '%d %b %Y')).days
                if age > STALE_DAYS:
                    verdict = 'stale'
            except ValueError:
                pass
    elif now['status'] in (301, 308):
        st['fails'] = 0
        verdict = 'moved'
        st['moved_to'] = now.get('moved_to')
    else:
        st['fails'] = int(st.get('fails') or 0) + 1
        st['last_error'] = now.get('error') or ('HTTP %s' % now['status'])
        verdict = 'dried' if st['fails'] >= FAIL_RUNS else 'failing'
    st['verdict'] = verdict
    return st, verdict


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--state', default='source_watch_state.json')
    ap.add_argument('--report', default='source_watch_report.md')
    ap.add_argument('--timeout', type=float, default=20)
    ap.add_argument('--offline', action='store_true', help='list the watched sources without asking them (tests)')
    ap.add_argument('--today', default=dt.date.today().isoformat())
    a = ap.parse_args()
    T = targets()
    try:
        state = json.load(open(a.state, encoding='utf-8'))
    except (OSError, ValueError):
        state = {}
    try:
        alts = json.load(open(os.path.join(ROOT, 'build/collect/source_alternatives.json'), encoding='utf-8')).get('sources', {})
    except (OSError, ValueError):
        alts = {}
    if a.offline:
        print('%d sources watched (%d official files, %d publisher pages)' % (len(T), sum(t['kind'] == 'file' for t in T), sum(t['kind'] == 'page' for t in T)))
        return 0
    T = T[:MAX_REQ]
    hosts = {}
    for i, t in enumerate(T):
        hosts.setdefault(urllib.parse.urlsplit(t['url']).netloc, []).append(i)
    results = [None] * len(T)
    def per_host(idx):   # one publisher at a time, with a pause between its requests
        for n, i in enumerate(idx):
            if n:
                time.sleep(PAUSE)
            results[i] = probe(T[i], a.timeout)
    with ThreadPoolExecutor(max_workers=4) as ex:
        list(ex.map(per_host, hosts.values()))
    groups = {k: [] for k in ('new', 'moved', 'dried', 'failing', 'stale', 'ok')}
    for t, r in zip(T, results):
        st, v = classify(state.get(t['url']), r, a.today)
        st.update(id=t['id'], name=t['name'], kind=t['kind'])
        state[t['url']] = st
        groups[v].append((t, st))
    json.dump(state, open(a.state, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    L = ['# Nestlyzer source watch, %s' % a.today, '',
         '%d sources checked: %d unchanged, %d with new files, %d moved, %d failing, %d dried up, %d unchanged for over two years.' % (
             len(T), len(groups['ok']), len(groups['new']), len(groups['moved']), len(groups['failing']), len(groups['dried']), len(groups['stale'])), '']
    def sec(key, title, note):
        if not groups[key]:
            return
        L.extend(['## ' + title, note, ''])
        for t, st in groups[key]:
            alt = alts.get(t['id']) or []
            extra = (' Moved to: ' + str(st.get('moved_to'))) if key == 'moved' else (' Last error: ' + str(st.get('last_error'))) if key in ('failing', 'dried') else ''
            L.append('- **%s** (%s) %s.%s' % (t['name'], t['id'], t['url'], extra))
            for x in alt:
                L.append('  - replacement candidate: %s, %s (%s)' % (x.get('name'), x.get('url'), x.get('note', '')))
        L.append('')
    sec('new', 'New files published', 'The next refresh can fold these in. Send Claude: "Start the Nestlyzer data refresh".')
    sec('moved', 'Moved', 'The publisher moved the file; the download list needs the new address.')
    sec('dried', 'Dried up (failing three days in a row)', 'The measure keeps its last good data. Replacement candidates are listed where known.')
    sec('failing', 'Failing today', 'Often temporary; flagged as dried up after three failures in a row.')
    sec('stale', 'Unchanged for over two years', 'The publisher may have stopped this series; check for a successor.')
    rep = '\n'.join(L) + '\n'
    if len(rep) > MAX_REPORT:
        rep = rep[:MAX_REPORT].rsplit('\n', 1)[0] + '\n\n(Report cut to stay within GitHub\'s comment limit; the full state is on the branch source-watch.)\n'
    open(a.report, 'w', encoding='utf-8').write(rep)
    print('\n'.join(L[:3]))
    # the exit code tells the workflow whether to post: 0 nothing to report, 10 something to report
    return 10 if any(groups[k] for k in ('new', 'moved', 'dried')) else 0


if __name__ == '__main__':
    sys.exit(main())
