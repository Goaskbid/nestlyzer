/* r32 (owner 8 Dec: "Benelux doesnt work and who knows what else is corrupted"): opens the Atlas on the PUBLISHED site
   (_site, exactly the files that go live) for the world, single countries and every country group, and fails on any
   error, any failed request or a map that does not finish. r31 passed local tests on the build folder, where an
   unpublished copy of the country files existed, and broke on the live site.
     node tests/atlas_published.cjs [_site] */
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const SITE = path.resolve(process.argv[2] || '_site'), PORT = 8793, B = 'http://127.0.0.1:' + PORT;
const groups = (() => { try { return Object.keys(JSON.parse(fs.readFileSync(path.join(SITE, 'atlas/groups/index.json'), 'utf8'))); } catch (e) { return []; } })();
const views = ['WORLD', 'CH', 'DE', 'FR', 'US', 'BE', 'NL', 'LU'].concat(groups.map((g) => 'G-' + g));
(async () => {
  const srv = spawn('node', [path.join(__dirname, 'serve.mjs'), SITE, String(PORT)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch(); let fails = 0;
  for (const v of views) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(), bad = [];
    p.on('pageerror', (e) => bad.push('error ' + e.message.slice(0, 80))); p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(B)) bad.push(r.status() + ' ' + r.url().slice(B.length)); });
    let ok = false; const t = Date.now();
    try { await p.goto(B + '/atlas/explorer/?country=' + v, { timeout: 60000 }); await p.waitForFunction(() => window.NZAtlasExplorer && NZAtlasExplorer.ready, null, { timeout: 90000 }); ok = !(await p.locator('text=This Atlas could not be opened').count()); } catch (e) { bad.push('timeout'); }
    const pass = ok && !bad.length; if (!pass) fails++;
    console.log((pass ? 'ok   ' : 'FAIL ') + v + ' ' + (Date.now() - t) + ' ms' + (bad.length ? ' :: ' + bad.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  await b.close(); srv.kill();
  console.log('ATLAS PUBLISHED TEST: ' + (fails ? 'FAIL' : 'PASS') + ' (' + views.length + ' maps)'); process.exit(fails ? 1 : 0);
})();
