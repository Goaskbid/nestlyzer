// r40 Evidence Lab regression checks (owner, 14 Dec 2026): real records near each place, from the yearly intake, never typed by hand.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const R = path.join(__dirname, '..'), src = (p) => fs.readFileSync(path.join(R, p), 'utf8');

test('industry codes come from the record (NACE code first, then one method table for every record alike)', () => {
  const py = `import sys;sys.path.insert(0,${JSON.stringify(path.join(R, 'build'))});import build_evidence as b
print(sorted(b.nace_of(['29.10'])),sorted(b.nace_of(['electric car'])),sorted(b.nace_of(['polyamide'])),sorted(b.nace_of(['pharmaceutical industry'])),b.pt('Point(9.45 46.83)'),b.year('+2022-03-22T00:00:00Z'),b.year(''))`;
  assert.strictEqual(execFileSync('python3', ['-I', '-c', py]).toString().trim(), "['29'] ['29'] ['20'] ['21'] (46.83, 9.45) 2022 None");
});

test('evidence criteria: measured counts only, saturating, absent without records', () => {
  const e = src('src/engine.js');
  assert.match(e, /if \(fin\(xx\.ev_sch\)\) out\.intlschool = lg\(xx\.ev_sch, 6\)/); assert.match(e, /out\.luxstores = lg\(xx\.ev_lux, 12\)/);
  const m = JSON.parse(src('data/meta.json')).config.profiles;
  assert.strictEqual(m.expat_professional.weights.intlschool, 10); assert.strictEqual(m.biz_shop.weights.luxstores, 15);
  assert.ok(!m.expat_professional.needs.some((n) => /international school/i.test(n[0]) && !n[1].length), 'the named need now has its data');
});

test('the place view shows the records with sources, and the map pins them', () => {
  const g = src('src/more/ground.js');
  assert.match(g, /https:\/\/www\.wikidata\.org\/wiki\//); assert.match(g, /https:\/\/www\.openstreetmap\.org\//); assert.match(g, /The lists show what is on record; a site can exist before it is mapped\./);
  assert.match(src('src/more/more.js'), /return fitHTML\(r\) \+ groundHTML\(r\)/); assert.match(src('src/js/20-map.js'), /if \(X\.groundPins\) X\.groundPins\(ar, tok\);/);
  assert.match(src('build/build_site.mjs'), /read\('src\/more\/ground\.js'\)/); assert.match(src('build/build_site.mjs'), /groundPins:groundPins,groundHTML:groundHTML,/);
  for (const d of fs.existsSync(path.join(R, 'data/ev')) ? fs.readdirSync(path.join(R, 'data/ev')) : []) {
    if (d === 'pts') continue;
    for (const f of fs.readdirSync(path.join(R, 'data/ev', d))) assert.ok(fs.statSync(path.join(R, 'data/ev', d, f)).size < 2 * 1024 * 1024, d + '/' + f + ' stays small');
  }
});
