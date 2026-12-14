// Checks the Free-plan split: every published file sits in exactly one Worker, the one Cloudflare's longest-prefix route
// sends its URL to; every Worker has a 404 page and the headers file and stays under the file limit; nothing is missing.
// Usage: node cloudflare/test-split.mjs [_site] [cf_split]
import fs from 'node:fs'; import path from 'node:path';
import { ownerOf } from './split.mjs';
const SRC = path.resolve(process.argv[2] || '_site'), OUT = path.resolve(process.argv[3] || 'cf_split');
const CFG = JSON.parse(fs.readFileSync(new URL('./split.json', import.meta.url), 'utf8'));
let n = 0, bad = []; const ino = (p) => { const s = fs.statSync(p); return s.dev + ':' + s.ino; };
(function walk(d) { for (const e of fs.readdirSync(path.join(SRC, d), { withFileTypes: true })) {
  const rel = d ? d + '/' + e.name : e.name; if (e.isDirectory()) { walk(rel); continue; } n++;
  const w = ownerOf(rel), p = path.join(OUT, w, rel);
  if (!fs.existsSync(p) || ino(p) !== ino(path.join(SRC, rel))) bad.push('missing or changed ' + w + '/' + rel);
  for (const o of CFG.workers) if (o.name !== w && rel !== '404.html' && fs.existsSync(path.join(OUT, o.name, rel))) bad.push('also in ' + o.name + ': ' + rel);
} })('');
for (const w of CFG.workers) {
  let c = 0; (function cnt(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? cnt(path.join(d, e.name)) : c++; })(path.join(OUT, w.name));
  if (c > CFG.max_files) bad.push(w.name + ' has ' + c + ' files (limit ' + CFG.max_files + ')');
  for (const f of ['404.html', '_headers']) if (!fs.existsSync(path.join(OUT, w.name, f))) bad.push(w.name + ' lacks ' + f);
  const conf = JSON.parse(fs.readFileSync(path.join(OUT, w.name + '.jsonc'), 'utf8'));
  if (conf.main) bad.push(w.name + ' runs a script (Free plan split must be assets-only)');
}
// route precedence samples
for (const [u, want] of [['rankings/households/de/young-family/index.html', 'nestlyzer-rankings'], ['switzerland/zurich/meilen/index.html', 'nestlyzer-places'], ['index.html', 'nestlyzer'], ['insights/index.html', 'nestlyzer'], ['assets/app.css', 'nestlyzer']])
  if (ownerOf(u) !== want) bad.push('route ' + u + ' -> ' + ownerOf(u));
console.log(bad.length ? 'CLOUDFLARE SPLIT: FAIL\n' + bad.slice(0, 20).join('\n') : 'CLOUDFLARE SPLIT: PASS (' + n + ' files in ' + CFG.workers.length + ' Workers)');
process.exit(bad.length ? 1 : 0);
