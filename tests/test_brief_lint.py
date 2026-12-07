#!/usr/bin/env python3
"""Master brief 2026-11-29, QA gate: scans every published page for the defect classes the brief names.
1 empty values in sentences ("with sunset at ."), 2 leftover placeholders, undefined, NaN, null, 3 social titles that differ from
the page title, 4 counts of profiles that disagree with the model, 5 links to sites Nestlyzer must not link.
    python3 tests/test_brief_lint.py [site-dir]"""
import os, re, sys, json, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '_site')
meta = json.load(open(os.path.join(ROOT, 'data/meta.json')))
ks = [k for k in meta['config']['profiles'] if k not in ('self_fit', 'biz_custom_fit')]
# r30 (owner audit A1): the public profile count is the profiles a visitor can pick (config.order / config.bizOrder), as in data/facts.json
_cfg = json.load(open(os.path.join(ROOT, 'data/meta.json')))['config']; NH = len([k for k in _cfg.get('order', []) if k in ks]); NB = len([k for k in _cfg.get('bizOrder', []) if k in ks]); NALL = NH + NB
EMPTY = re.compile(r"\b(?:at|with|of|in|by|from|to|is|was|are|and|than|until|after)\s+[.,;:!?)](?!\w)")
JUNK = re.compile(r"\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b")
FORBID = re.compile(r'href="?https?://(?:www\.)?(goaskbid\.com|parleymap\.com|ticketfomo\.com|starppl\.com|captainleague\.ch|solce\.ch)', re.I)
def text(s):
    s = re.sub(r'(?is)<(script|style|svg)\b.*?</\1>', ' ', s); s = re.sub(r'<[^>]+>', ' ', s); return html.unescape(s)
bad = {}; n = 0
def add(k, f): bad.setdefault(k, []).append(os.path.relpath(f, SITE))
for d, _, fs in os.walk(SITE):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(d, f); s = open(p, encoding='utf-8', errors='replace').read(); n += 1; t = text(s)
        if EMPTY.search(t): add('empty value in a sentence', p)
        if JUNK.search(t): add('placeholder, undefined, NaN or null in text', p)
        tt = re.search(r'<title>(.*?)</title>', s, re.S); tw = re.search(r'name="?twitter:title"? content="([^"]*)"', s); og = re.search(r'property="?og:title"? content="([^"]*)"', s)
        if tt:
            T = html.unescape(tt.group(1)).strip()
            for m in (tw, og):
                if m and html.unescape(m.group(1)).strip() not in (T, re.sub(r' \| Nestlyzer$', '', T)): add('social title differs from the page title', p); break
        for m in re.finditer(r'\b(\d+) (?:standard )?profiles\b', t):
            if int(m.group(1)) not in (NALL, NH, NB): add('profile count %s (model: %d = %d + %d)' % (m.group(1), NALL, NH, NB), p)
        if FORBID.search(s): add('link to a site Nestlyzer must not link', p)
fails = {k: v for k, v in bad.items()}
for k, v in fails.items(): print('FAIL %s: %d pages, e.g. %s' % (k, len(v), ', '.join(v[:3])))
print('BRIEF LINT: %s (%d pages scanned)' % ('PASS' if not fails else 'FAIL', n))
sys.exit(1 if fails else 0)
