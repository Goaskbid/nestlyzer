// Nestlyzer -> Cloudflare on the FREE plan (r38, owner: "make ready for cloudflare migration"; prefers the free plan).
// Splits the published site (_site) by URL path into assets-only Workers, each under the Free plan's 20,000-file limit
// (cloudflare/split.json). No page is changed, packed or moved: every file keeps its URL and its bytes. No Worker script
// runs, so there is no request quota, no CPU limit and no cost; Cloudflare serves the files directly.
// Usage: node cloudflare/split.mjs [_site] [cf_split] [live]   ("live" adds the nestlyzer.com routes)
import fs from 'node:fs'; import path from 'node:path';
const SRC = path.resolve(process.argv[2] || '_site'), OUT = path.resolve(process.argv[3] || 'cf_split'), LIVE = process.argv[4] === 'live';
const CFG = JSON.parse(fs.readFileSync(new URL('./split.json', import.meta.url), 'utf8'));
export function ownerOf(rel, workers = CFG.workers) {   // longest matching prefix wins, like Cloudflare's route matching
  let best = null, len = -1;
  for (const w of workers) for (const p of w.prefixes) if (rel.startsWith(p) && p.length > len) { best = w.name; len = p.length; }
  return best || workers.find((w) => !w.prefixes.length).name;
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  fs.rmSync(OUT, { recursive: true, force: true });
  const count = {}, big = [];
  for (const w of CFG.workers) { fs.mkdirSync(path.join(OUT, w.name), { recursive: true }); count[w.name] = 0; }
  (function walk(d) { for (const e of fs.readdirSync(path.join(SRC, d), { withFileTypes: true })) {
    const rel = d ? d + '/' + e.name : e.name;
    if (e.isDirectory()) { walk(rel); continue; }
    const w = ownerOf(rel), dst = path.join(OUT, w, rel);
    if (fs.statSync(path.join(SRC, rel)).size >= 25 * 1048576) big.push(rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.linkSync(path.join(SRC, rel), dst); count[w]++;
  } })('');
  for (const w of CFG.workers) {
    // every Worker answers its own 404s with the site's 404 page and sends the site's security and cache headers
    for (const f of ['404.html']) if (!fs.existsSync(path.join(OUT, w.name, f))) { fs.linkSync(path.join(SRC, f), path.join(OUT, w.name, f)); count[w.name]++; }
    // r38 (IP audit): the preview copy on workers.dev says noindex, so search engines never list a second copy of the site;
    // the live build has no workers.dev or preview address at all, so nothing bypasses nestlyzer.com
    fs.writeFileSync(path.join(OUT, w.name, '_headers'), (h => LIVE ? h : h.replace(/^\/\*\n/, '/*\n  X-Robots-Tag: noindex\n'))(fs.readFileSync(new URL('./_headers', import.meta.url), 'utf8'))); count[w.name]++;
    const routes = !LIVE ? [] : w.prefixes.length ? w.prefixes.map((p) => ({ pattern: CFG.zone + '/' + p + '*', zone_name: CFG.zone })) : [{ pattern: CFG.zone + '/*', zone_name: CFG.zone }];
    fs.writeFileSync(path.join(OUT, w.name + '.jsonc'), JSON.stringify({ name: w.name, compatibility_date: '2026-10-20', workers_dev: !LIVE, preview_urls: false,
      assets: { directory: './' + w.name, html_handling: 'auto-trailing-slash', not_found_handling: '404-page' }, routes }, null, 2));
  }
  const ok = Object.values(count).every((n) => n <= CFG.max_files) && !big.length;
  console.log(JSON.stringify({ workers: count, max_files: CFG.max_files, over_25MiB: big, live_routes: LIVE, limit_ok: ok }));
  if (!ok) process.exit(1);
}
