"""r39 (owner, 14 Dec 2026: "make this crawl break proof and try it out"): the collection run against a local stand-in for
Wikidata and Overpass that fails in every way the real services do: busy (503), a hang past the time limit, a cut-off JSON
answer, a 200 answer whose Overpass remark says the query stopped, an HTML error page, an empty result. Each task must end
with real data through a mirror or be recorded as failed, and one failure must never stop the others.
    python3 tests/test_intake_r39.py"""
import gzip, http.server, importlib.util, json, os, sys, tempfile, threading, time
from pathlib import Path
R = Path(__file__).resolve().parents[1]
os.environ['NZ_INTAKE_BUDGET_S'] = '240'
for k in ('http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY'): os.environ.pop(k, None)
os.environ['NO_PROXY'] = '127.0.0.1'
spec = importlib.util.spec_from_file_location('reduce_r20', R / 'build/collect/reduce_r20.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
SPARQL = json.dumps({'head': {'vars': ['item', 'label']}, 'results': {'bindings': [{'item': {'type': 'uri', 'value': 'http://www.wikidata.org/entity/Q%d' % i}, 'label': {'type': 'literal', 'value': 'Plant %d' % i}} for i in range(5)]}})
OVER = json.dumps({'version': 0.6, 'elements': [{'type': 'node', 'id': i, 'lat': 47 + i / 10, 'lon': 8, 'tags': {'name': 'School %d' % i}} for i in range(5)]})
hits = {}


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass   # the stand-in for a hanging service is cut off on purpose
    def do_GET(self):
        p = self.path.split('?')[0]; hits[p] = hits.get(p, 0) + 1
        send = lambda code, body, ct='application/json': (self.send_response(code), self.send_header('Content-Type', ct), self.send_header('Content-Length', str(len(body))), self.end_headers(), self.wfile.write(body))
        if p == '/busy': return send(503, b'busy')
        if p == '/busy-once': return send(503, b'busy') if hits[p] == 1 else send(200, SPARQL.encode())
        if p == '/hang': time.sleep(4); return send(200, SPARQL.encode())
        if p == '/cut': return send(200, SPARQL.encode()[:60])
        if p == '/remark': return send(200, json.dumps({'elements': [], 'remark': 'runtime error: Query timed out in "query" at line 1 after 301 seconds.'}).encode())
        if p == '/html': return send(200, b'<!DOCTYPE html><html><body>Service unavailable</body></html>', 'text/html')
        if p == '/empty': return send(200, json.dumps({'head': {'vars': ['item']}, 'results': {'bindings': []}}).encode())
        if p == '/sparql': return send(200, SPARQL.encode())
        if p == '/overpass': return send(200, OVER.encode())
        send(404, b'no')


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = 'http://127.0.0.1:%d' % srv.server_port
task = lambda id, url, mirrors, **k: dict(dict(id=id, source=id, order=-1, urls=[B + url], mirrors=[B + x for x in mirrors], reduce='compact', ext='.json', timeout=2, max_seconds=40, min_rows=1, licence={'name': 'test'}), **k)
plan = {'mode': 'download_and_reduce', 'version': 'test', 'tasks': [
    task('busy_then_mirror', '/busy', ['/sparql']),
    task('busy_once_retry', '/busy-once', []),
    task('hang_then_mirror', '/hang', ['/sparql']),
    task('cut_then_mirror', '/cut', ['/sparql']),
    task('remark_then_mirror', '/remark', ['/overpass'], fields=['name']),
    task('html_then_mirror', '/html', ['/overpass'], fields=['name']),
    task('empty_then_mirror', '/empty', ['/sparql']),
    task('all_fail', '/busy', ['/html', '/cut']),
    task('after_failure', '/sparql', [])]}
out = Path(tempfile.mkdtemp()) / 'run'
m.run(plan, R, out)
st = json.loads((out / 'RUN_STATUS.json').read_text())['tasks']
fails = []
def check(name, ok, detail=''):
    print(('ok   ' if ok else 'FAIL ') + name + (' :: ' + detail if detail and not ok else ''));
    if not ok: fails.append(name)
for tid in ['busy_then_mirror', 'busy_once_retry', 'hang_then_mirror', 'cut_then_mirror', 'remark_then_mirror', 'html_then_mirror', 'empty_then_mirror', 'after_failure']:
    s = st[tid]; f = out / (tid + '_0.csv.gz')
    check(tid + ': data through a retry or mirror', s.get('status', '').startswith('reduced') and f.exists() and len(gzip.open(f, 'rt').read().splitlines()) == 6, json.dumps(s)[:300])
check('busy_once_retry: second try on the same address', hits.get('/busy-once') == 2)
check('all_fail: recorded as failed with every try listed', st['all_fail'].get('status', '').startswith('failed') and 'every source and mirror failed' in json.dumps(st['all_fail']), json.dumps(st['all_fail'])[:300])
check('no half-written files left behind', not any(p.name.endswith('.part') for p in out.rglob('*')))
check('every kept file below GitHub\'s 50 MB warning size', all(p.stat().st_size < 50 * 1024 * 1024 for p in out.iterdir() if p.is_file()))
srv.shutdown()
print('INTAKE BREAK-PROOF TEST: ' + ('PASS' if not fails else 'FAIL (%d)' % len(fails)))
sys.exit(1 if fails else 0)
