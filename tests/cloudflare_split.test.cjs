// r38 (owner: "make ready for cloudflare migration", free plan): the site splits by URL path into assets-only Workers under
// the Free plan's 20,000-file limit; checked here on a small synthetic site (the real site is checked in the release gate).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { execFileSync } = require('node:child_process');
const R = path.join(__dirname, '..');
test('free-plan split: every file in exactly one assets-only Worker, longest prefix wins, 404 page and headers in each', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(R, 'cloudflare/split.json'), 'utf8'));
  assert.ok(cfg.max_files <= 20000 && cfg.workers.filter((w) => !w.prefixes.length).length === 1);
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'nzsplit-')), S = path.join(T, 's'), O = path.join(T, 'o');
  for (const f of ['index.html', '404.html', 'assets/app.css', 'rankings/x/index.html', 'switzerland/zurich/meilen/index.html', 'places/de/1/index.html', 'insights/index.html']) { fs.mkdirSync(path.dirname(path.join(S, f)), { recursive: true }); fs.writeFileSync(path.join(S, f), f); }
  execFileSync('node', [path.join(R, 'cloudflare/split.mjs'), S, O, 'live']);
  const out = execFileSync('node', [path.join(R, 'cloudflare/test-split.mjs'), S, O]).toString();
  assert.match(out, /CLOUDFLARE SPLIT: PASS/);
  assert.ok(fs.existsSync(path.join(O, 'nestlyzer-rankings/rankings/x/index.html')) && !fs.existsSync(path.join(O, 'nestlyzer/rankings/x/index.html')));
  const c = JSON.parse(fs.readFileSync(path.join(O, 'nestlyzer-rankings.jsonc'), 'utf8'));
  assert.strictEqual(c.main, undefined, 'assets-only'); assert.deepStrictEqual(c.routes, [{ pattern: 'nestlyzer.com/rankings/*', zone_name: 'nestlyzer.com' }]);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(O, 'nestlyzer.jsonc'), 'utf8')).routes, [{ pattern: 'nestlyzer.com/*', zone_name: 'nestlyzer.com' }]);
  // r38 IP audit: the live build has no workers.dev or preview address (nothing bypasses nestlyzer.com) and no noindex;
  // the preview build keeps workers.dev for testing but tells search engines not to list it
  for (const n of ['nestlyzer', 'nestlyzer-rankings', 'nestlyzer-places']) { const j = JSON.parse(fs.readFileSync(path.join(O, n + '.jsonc'), 'utf8'));
    assert.strictEqual(j.workers_dev, false, n + ' live: no workers.dev'); assert.strictEqual(j.preview_urls, false, n + ' live: no preview URLs');
    assert.doesNotMatch(fs.readFileSync(path.join(O, n, '_headers'), 'utf8'), /^\/\*\n  X-Robots-Tag: noindex\n/, n + ' live: indexable'); }
  const P = path.join(T, 'p'); execFileSync('node', [path.join(R, 'cloudflare/split.mjs'), S, P]);
  const pj = JSON.parse(fs.readFileSync(path.join(P, 'nestlyzer.jsonc'), 'utf8')); assert.strictEqual(pj.workers_dev, true); assert.strictEqual(pj.preview_urls, false); assert.deepStrictEqual(pj.routes, []);
  assert.match(fs.readFileSync(path.join(P, 'nestlyzer', '_headers'), 'utf8'), /^\/\*\n  X-Robots-Tag: noindex\n  X-Content-Type-Options/, 'preview copy is noindex and keeps the security headers');
  fs.rmSync(T, { recursive: true, force: true });
  const wf = fs.readFileSync(path.join(R, 'cloudflare/nz-cloudflare.yml'), 'utf8');
  assert.match(wf, /node cloudflare\/split\.mjs _site cf_split \$L/); assert.match(wf, /for w in nestlyzer-rankings nestlyzer-places nestlyzer; do/);
  assert.match(fs.readFileSync(path.join(R, 'tests/cloudflare_deploy_check.sh'), 'utf8'), /free split/);
});
