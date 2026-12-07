"""Release label gate (owner mandate M: no stale build labels). The published VERSION.txt names the release being built,
and that release is newer than the live one (r23 had stayed on the live site through r29).
  python3 tests/test_release_label.py [previous-live-checkout]"""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..'); fails = []
def check(k, ok, d=''):
    print(('ok   ' if ok else 'FAIL ') + k + ('' if ok else ': ' + d))
    if not ok: fails.append(k)
tag = open(os.path.join(R, 'build/release_tag.txt')).read().strip()
m = re.fullmatch(r'v(\d+)\.(\d+)\.(\d+)-r(\d+)', tag)
check('build/release_tag.txt is a release tag vX.Y.Z-rN', bool(m), tag)
ver = open(os.path.join(R, '_site/VERSION.txt')).read()
check('the published VERSION.txt names this release', ('release ' + tag) in ver, ver[:80])
prev = sys.argv[1] if len(sys.argv) > 1 else ''
if prev and os.path.isfile(os.path.join(prev, 'build/release_tag.txt')) and m:
    old = open(os.path.join(prev, 'build/release_tag.txt')).read().strip(); o = re.fullmatch(r'v(\d+)\.(\d+)\.(\d+)-r(\d+)', old)
    check('the release is newer than the live one', o is None or tuple(map(int, m.groups())) > tuple(map(int, o.groups())), f'{tag} vs live {old}')
print(f'RELEASE LABEL TEST: {"PASS" if not fails else "FAIL"}'); sys.exit(1 if fails else 0)
