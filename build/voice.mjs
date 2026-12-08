/* r15: Nestlyzer's house voice. Short, varied, human paragraphs built only from the figures on the page.
   Each place picks its phrasings by a stable hash of its id, so neighbouring pages do not read alike and a page
   does not change wording between builds unless its numbers change. No claim goes beyond the data shown:
   jokes are about the numbers, never about the people. Banned: the usual machine words (nestled, vibrant,
   boasts, hidden gem, tapestry, bustling, whether you are, in conclusion). */
const h = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
const pick = (seed, slot, arr) => arr[h(seed + '|' + slot) % arr.length];
// r30 (owner audit A5): a sentence with any missing, empty or non-finite value is dropped whole, never printed half-filled
const OPTIONAL = new Set(['seaOf', 'seaOfComma']);   // fragments that are meant to be empty when there is no sea
const fill = (t, v) => { let miss = false; const o = t.replace(/\{(\w+)\}/g, (m, k) => { const x = v[k]; if (OPTIONAL.has(k) && x === '') return ''; if (x == null || String(x).trim() === '' || (typeof x === 'number' && !Number.isFinite(x))) { miss = true; return ''; } return String(x); }); return miss ? '' : o; };
const n0 = (x) => Math.round(x).toLocaleString('en-US');
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString('en-US');
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const BANNED = /\b(nestled|vibrant|boasts?|hidden gem|tapestry|bustling|whether you'?re|in conclusion|delve|testament to|a must-see)\b/i;

function sizeLine(s, v) {
  const p = v.pop;
  if (p < 1500) return pick(s, 'size', [
    'With {pop} residents, {name} is smaller than many city schools.',
    '{name} counts {pop} residents, fewer than a mid-sized concert crowd.',
    'Only {pop} people live in {name}.',
    '{pop} residents: {name} is village-sized.']);
  if (p < 10000) return pick(s, 'size', [
    '{name} has {pop} residents: past village size, still well short of a town that loses track of its people.',
    'At {pop} people, {name} sits in the comfortable middle: not a village any more, not quite a town that forgets your name.',
    '{pop} people call {name} home, about the crowd at a full provincial football ground.',
    '{name} is home to {pop} people, the size at which faces start to repeat at the weekend.']);
  if (p < 100000) return pick(s, 'size', [
    '{name} is a proper town of {pop}.',
    'With {pop} residents, {name} has outgrown small-town scale without reaching city size.',
    '{pop} people live in {name}: a town by any measure, still short of a city.',
    '{name} counts {pop} residents, in the band between market town and regional city.']);
  if (p < 1000000) return pick(s, 'size', [
    '{name} is a city of {pop}. The question here is less whether there is something to do and more which neighbourhood you can live with.',
    'With {pop} people, {name} plays in the city league; how that feels depends a lot on the district.',
    '{pop} residents make {name} a real city by any count.']);
  return pick(s, 'size', [
    '{name} is a giant: {pop} people. Rankings here say more about the average than about any one district, so read them that way.',
    'At {pop} residents, {name} is a country-sized city. Somewhere in it is exactly what you want; the trick is finding which part.',
    '{pop} people. {name} is less a place than a collection of places sharing a name.']);
}

function densityLine(s, v) {
  /* r19 (NZ9-01): only a real measured density, from a population and an area of the same place, gives a sentence. Missing, empty, NaN or infinite values say nothing. */
  const d = v.density; if (typeof d !== 'number' || !Number.isFinite(d) || d <= 0 || !(v.densityOk)) return '';
  if (d > 5000) return pick(s, 'dens', ['Space is the scarce thing: about {dens} people share each square kilometre.', 'At {dens} people per square kilometre, a balcony counts as a garden.']);
  if (d > 1500) return pick(s, 'dens', ['It is built up, about {dens} people per square kilometre, so the neighbours are close.', 'Density runs at {dens} per square kilometre: urban, but not stacked.']);
  if (d < 30) return pick(s, 'dens', ['Neighbours are spread thin: about {dens} people per square kilometre.', 'With {dens} people per square kilometre, there is more landscape than streetscape.', 'At {dens} people per square kilometre, open land outweighs built-up land by a wide margin.']);
  if (d < 120) return pick(s, 'dens', ['Room to breathe: about {dens} people per square kilometre.', 'It is roomy, around {dens} people per square kilometre: more ground than buildings.']);
  return '';
}

function settingLine(s, v) {
  const out = [];
  if (v.lake && v.lakeKm != null && v.lakeKm < 1) out.push(pick(s, 'lake', ['It sits right on {lake}, less than a kilometre from the centre.', '{lake} is on the doorstep, under a kilometre away.', 'The town reaches the shore of {lake}.']));
  else if (v.lake && v.lakeKm != null && v.lakeKm < 8) out.push(pick(s, 'lake', ['{lake} is {lakeKm} km away in a straight line.', 'The shore of {lake} is {lakeKm} km off as the crow flies.']));
  if (v.seaKm != null && v.seaKm < 2) out.push(pick(s, 'sea', ['It is on the coast{seaOf}, under 2 km from the shore.', 'The sea{seaOf} starts where the town stops.', 'Salt air is part of the address here{seaOfComma}.']));
  else if (v.seaKm != null && v.seaKm < 15) out.push(pick(s, 'sea', ['The {sea} is {seaKm} km away in a straight line: near enough to shape the weather, far enough not to shape the town.', 'It is {seaKm} km to the {sea} as the crow flies.']));
  if (v.alt != null && v.alt > 1200) out.push(pick(s, 'alt', ['The land around it averages about {alt} m above sea level.', 'Average terrain height around it: about {alt} m.']));
  else if (v.relief != null && v.relief > 700) out.push(pick(s, 'rel', ['The ground rises {relief} m within the area, so bring calves, not a cargo bike.', 'With {relief} m between the lowest and highest ground, every errand comes with a view and a climb.']));
  else if (v.relief != null && v.relief < 25 && v.alt != null && v.alt < 200) out.push(pick(s, 'flat', ['The land is flat as a ruler, which cyclists love and skiers forgive nobody for.', 'Flat country: the horizon is a long way off and the bike does most of the work.']));
  if (v.river && v.riverKm != null && v.riverKm < 1 && out.length < 2) out.push(pick(s, 'riv', ['The {river} runs through or right past it.', 'The {river} goes past, as rivers do, and the town has arranged itself around it.']));
  return out.slice(0, 2).join(' ');
}

function growthLine(s, v) {
  const g = v.growth; if (g == null || !isFinite(g)) return '';
  const G = { g: (g > 0 ? '+' : '') + n1(g), a: n1(Math.abs(g)) };
  /* r19 (NZ9-03/-06): a very large five-year jump is often a boundary change, which a headcount alone cannot rule out */
  if (g > 25 || g < -25) return fill(pick(s, 'gr', ['The headcount changed by {g}% in five years. A jump that large often reflects a boundary change rather than people arriving or leaving; the figure alone cannot tell which.']), G);
  if (g > 10) return fill(pick(s, 'gr', ['It is growing fast: {g}% more residents in five years.', 'The headcount is up {a}% in five years, a pace few places keep up.', '{a}% more residents in five years. Births, arrivals or new boundaries; the figure alone does not say which.']), G);
  if (g > 3) return fill(pick(s, 'gr', ['Growth is steady, {g}% over five years: the slow, unspectacular kind.', 'The population is up {a}% in five years, the healthy kind of growth that rarely makes the news.']), G);
  if (g > -1) return fill(pick(s, 'gr', ['The headcount has barely moved in five years ({g}%). Some call that stagnation; others call it stability.', 'Five years, {g}%: a population holding its ground.']), G);
  if (g > -5) return fill(pick(s, 'gr', ['It is shrinking slowly, down {a}% in five years. Gentle, but worth noticing.', 'A slight decline: {a}% fewer residents over five years.']), G);
  return fill(pick(s, 'gr', ['It has lost {a}% of its residents in five years. The figure alone does not say why: fewer births, people leaving or a boundary change.', 'Five years, {g}%. The decline is real, and so is the room it leaves.']), G);
}

function metroLine(s, v) {
  if (!v.metro || v.metroKm == null) return '';
  if (v.metroKm <= 3) return pick(s, 'met', ['It is the heart of Greater {metro}, not a suburb of it.', 'This is the core of Greater {metro}; everything else is measured from here.']);
  if (v.metroKm < 25) return pick(s, 'met', ['Greater {metro} starts to matter here: its centre is {metroKm} km away in a straight line.', 'It is {metroKm} km, straight line, from the centre of Greater {metro}; travel time depends on the route, which we do not estimate.', 'Part of Greater {metro}, {metroKm} km out from its centre.']);
  return pick(s, 'met', ['Greater {metro} is {metroKm} km away: near enough to matter, far enough that this is its own place.', 'The pull of Greater {metro} is felt here, {metroKm} km out, but only just.']);
}

function lightLine(s, v) {
  if (v.winterH == null) return '';
  const short = v.winterH < 7, late = v.summerSet && /^2[2-3]:/.test(v.summerSet);
  if (short && late) return pick(s, 'sun', ['In December the sun works {winterLen} and clocks off at {winterSet}; in June it hangs around until {summerSet}. The year is a deal, paid in advance.', 'Winter days run {winterLen}, summer evenings stay light until {summerSet}. You pay in December and collect in June.']);
  if (short) return pick(s, 'sun', ['On the shortest day the sun manages {winterLen} and leaves at {winterSet}. Plan the lamps accordingly.', 'December light: {winterLen}, sunset {winterSet}. Hobbies that work indoors are an asset.']);
  if (late) return pick(s, 'sun', ['In late June the sun does not set until {summerSet}.', 'Summer evenings stay bright until {summerSet}.']);
  if (v.winterH > 10) return pick(s, 'sun', ['Even on the shortest day the sun is up for {winterLen}, so winter is mostly a matter of opinion.', 'Winter daylight still runs {winterLen}; the dark season barely shows up.']);
  return '';
}

function rankLine(s, v) {
  const b = v.best || [], w = v.worst || [];
  if (!b.length) return pick(s, 'rk0', ['It does not yet pass the minimums of any household profile in {cname}, usually because of its size or missing local data. A ranking that is honest about gaps beats one that guesses.', 'No household profile ranks it yet in {cname}: the data or the size does not reach our minimums, and we would rather say so than guess.']);
  const strong = b.map((x) => x.aud + ' (top ' + x.pct + '%)');
  const sList = strong.length > 1 ? strong.slice(0, -1).join(', ') + ' and ' + strong[strong.length - 1] : strong[0];
  let out = fill(pick(s, 'rk1', ['Where it shines: {list}.', 'On the numbers it suits {list} best.', 'Its best results go to {list}.', 'The rankings like it most for {list}.']), { list: sList });
  const W = w.find((x) => x.pct >= 70 && !b.some((y) => y.aud === x.aud));
  if (W) out += ' ' + fill(pick(s, 'rk2', ['It struggles for {aud}, landing in the bottom {bot}%.', 'For {aud} it is a harder sell: bottom {bot}% in {cname}.', 'Less so for {aud}, where it sits in the bottom {bot}%.']), { aud: W.aud, bot: Math.max(1, 100 - W.pct + 1), cname: v.cname });
  out += ' ' + pick(s, 'rk3', ['No place wins everything; this one picks its battles.', 'Every place is a trade-off. The table below shows exactly which one.', 'The full table below has the rest, profile by profile.', 'Which of these matters to you is the whole question.']);
  return out;
}

/* A place story: two short paragraphs, 450 to 900 characters, only from figures on the page. */
export function placeStory(v) {
  const s = String(v.id || v.name);
  const V = { ...v, pop: n0(v.pop), dens: typeof v.density === 'number' && Number.isFinite(v.density) && v.density > 0 ? n0(v.density) : '', alt: v.alt != null ? n0(Math.round(v.alt / 10) * 10) : '', relief: v.relief != null ? n0(Math.round(v.relief / 10) * 10) : '',
    lakeKm: v.lakeKm != null ? n1(v.lakeKm) : '', seaKm: v.seaKm != null ? n0(v.seaKm) : '', metroKm: v.metroKm != null ? n0(v.metroKm) : '',
    seaOf: v.sea ? ' of the ' + String(v.sea).replace(/^The /, '') : '', seaOfComma: v.sea ? ', on the ' + String(v.sea).replace(/^The /, '') : '', sea: v.sea ? String(v.sea).replace(/^The /, '') : 'sea' };
  const p1 = [sizeLine(s, v), densityLine(s, v), settingLine(s, v)].filter(Boolean).map((t) => fill(t, V)).filter(Boolean).join(' ');
  const p2 = [growthLine(s, v), metroLine(s, v), lightLine(s, v)].filter(Boolean).map((t) => fill(t, V)).filter(Boolean).join(' ');
  const p3 = fill(rankLine(s, v), V);
  const title = pick(s, 'h', ['The short version', 'In a nutshell', 'What the numbers say', 'First impressions, by the numbers', 'The quick read']);
  const paras = [p1, p2, p3].filter((t) => t && t.trim());
  return '<section class="card nz-story"><h2>' + esc(fill(title, V)) + '</h2>' + paras.map((t) => '<p>' + esc(t) + '</p>').join('') + '</section>';
}

/* Ranking commentary: who leads, how close it is, and whether one region runs away with it. */
export function rankingTake(v) {
  const s = v.key, top = v.top || []; if (top.length < 3) return '';
  const [a, b, c] = top, gap = a.score - b.score, spread = top.length >= 10 ? top[0].score - top[9].score : null;
  const V = { a: a.name, b: b.name, c: c.name, as: n1(a.score), gap: n1(gap), spread: spread != null ? n1(spread) : '', cname: v.cname, prof: v.prof, n: n0(v.n) };
  const lines = [];
  lines.push(gap < 0.5 ? pick(s, 'g', ['{a} edges out {b} by {gap} points, which is a photo finish in anyone’s book, with {c} right behind.', '{a} and {b} are separated by {gap} points. Call it a tie with a tiebreaker; {c} completes the podium.'])
    : gap < 3 ? pick(s, 'g', ['{a} leads on {as} points, with {b} and {c} close enough to make it interesting.', '{a} takes first place ({as}), {b} second, {c} third, and the margins are slim.', 'Top spot goes to {a} with {as} points; {b} and {c} are breathing down its neck.'])
    : pick(s, 'g', ['{a} runs away with it: {as} points and a {gap}-point lead over {b}. {c} is third.', 'This one is not close. {a} scores {as}, a clear {gap} points ahead of {b}, with {c} in third.']));
  if (spread != null) lines.push(spread < 4 ? pick(s, 's', ['Only {spread} points separate first from tenth, so the top ten are really one group; read the details, not just the order.', 'The top ten sit within {spread} points of each other. Rank matters less here than fit.'])
    : spread > 15 ? pick(s, 's', ['The field spreads out fast: tenth place is already {spread} points behind.', 'By tenth place the gap is {spread} points. The leaders really are different.']) : '');
  if (v.regionTop && v.regionTop.count >= 5) lines.push(fill(pick(s, 'r', ['{count} of the top ten are in {region}. If this profile is you, start looking there.', '{region} owns this list: {count} of the top ten.', 'Geography is not shy here: {count} of the top ten sit in {region}.']), { region: v.regionTop.region, count: WORDS[v.regionTop.count] || v.regionTop.count }).replace(/^([a-z])/, (m) => m.toUpperCase()));
  lines.push(pick(s, 'e', ['{n} places in {cname} pass the minimums for this profile.', 'In total {n} places in {cname} qualify.', '{n} places made the cut in {cname}.']));
  if (v.lead) lines.unshift(v.lead);
  return '<div class="nz-take"><p>' + esc(lines.filter(Boolean).map((t) => fill(t, V)).filter(Boolean).join(' ')) + '</p></div>';
}

/* A country in three or four sentences: its biggest place, how lopsided it is, who grows, who sits highest. */
export function countryStory(v) {
  const s = 'c|' + v.cc, out = [];
  const V = { c: v.name, n: n0(v.n), big: v.big && v.big.name, bigPop: v.big && n0(v.big.pop), share: v.share != null ? n0(v.share) : '', med: v.median != null ? n0(v.median) : '',
    gName: v.grow && v.grow.name, g: v.grow && ('+' + n1(v.grow.g)), hName: v.high && v.high.name, alt: v.high && n0(Math.round(v.high.alt / 10) * 10) };
  if (v.big) out.push(v.share >= 25 ? pick(s, 'b', ['{big} dominates: {share}% of everyone we count in {c} lives there, so the rest of the map is a very different country.', 'All roads lead to {big}, home to {share}% of the residents we count. Life outside it runs at another tempo.'])
    : v.share >= 10 ? pick(s, 'b', ['{big} is the largest place ({bigPop}), but with {share}% of the residents it leads without owning the country.', 'The biggest name is {big}, {bigPop} people, a capital of attention rather than of everything.'])
    : pick(s, 'b', ['Even {big}, the largest place, holds only {share}% of the residents: this is a country of many centres.', '{c} spreads itself around. The largest place, {big}, has just {share}% of the residents we count.']));
  if (v.median != null) out.push(pick(s, 'm', ['The typical place here has about {med} residents, so most of the {n} on the map are far smaller than the names you know.', v.median < 5000 ? 'Half of the {n} places have fewer than {med} residents. Most of the map is villages and small towns, not cities.' : 'Half of the {n} places have more than {med} residents: the local units here are big, so a place on this map is often a whole town with its suburbs.', v.median < 3000 ? 'Median size: {med} residents. In other words, the typical place is a village, not a town.' : v.median < 20000 ? 'Median size: {med} residents. In other words, the typical place is a small town with one high street.' : 'Median size: {med} residents. Here even the typical place is a sizeable town, because the local units are large.']));
  if (v.grow) out.push(pick(s, 'g', ['The fastest grower among the larger places is {gName}, {g}% in five years.', '{gName} added the most residents among the larger places: {g}% in five years.']));
  if (v.high && v.high.alt > 600) out.push(pick(s, 'h', ['The highest setting belongs to {hName}, where the land around averages about {alt} m.', 'For altitude, look at {hName}: the terrain around it averages some {alt} m.']));
  return out.length ? '<section class="card nz-story"><h2>' + esc(pick(s, 't', ['The country in a few lines', 'A quick portrait', 'Before the rankings'])) + '</h2><p>' + esc(out.map((t) => fill(t, V)).join(' ')) + '</p></section>' : '';
}

/* r32 (owner: "more and better written content anywhere. non ai but varied human like language"): a region in three
   short paragraphs, from the region's own figures: how big it is and how its people are spread, how it is changing and
   what the land is like, and who comes out on top for which household. Wording picked by a stable hash of the region. */
export function regionStory(v) {
  const s = 'r|' + v.cc + '|' + v.code, P = [[], [], []];
  const the = (c) => /^(United States|United Kingdom|Netherlands|Philippines|United Arab Emirates|Czech Republic)$/.test(c) ? 'the ' + c : c;
  const V = { r: v.name, c: the(v.cname), n: n0(v.n), pop: n0(v.pop), share: v.share != null ? n1(v.share) : '', big: v.big && v.big.name, bigPop: v.big && n0(v.big.pop), bigShare: v.big ? n0(100 * v.big.pop / v.pop) : '',
    med: v.median != null ? n0(v.median) : '', small: v.small && v.small.name, smallPop: v.small && n0(v.small.pop),
    gName: v.grow && v.grow.name, g: v.grow && n1(v.grow.g), sName: v.shrink && v.shrink.name, sg: v.shrink && n1(Math.abs(v.shrink.g)), up: v.upShare != null ? n0(v.upShare) : '',
    lo: v.alt && n0(Math.round(v.alt.lo / 10) * 10), hi: v.alt && n0(Math.round(v.alt.hi / 10) * 10), hiName: v.alt && v.alt.hiName, lake: v.lake && v.lake.name, lakeN: v.lake && WORDS[v.lake.n] || (v.lake && n0(v.lake.n)),
    fam: v.lead.young_family, ret: v.lead.pensioner, rem: v.lead.remote, com: v.lead.commuter, top: v.top100 != null ? n0(v.top100) : '', fair: v.fair != null ? (v.fair >= 3 ? n0(v.fair) : n1(v.fair)) : '' };
  if (v.share != null) P[0].push(v.share >= 20 ? pick(s, 'a', ['{r} is a heavyweight: {pop} people, {share}% of everyone we count in {c}, spread over {n} places.', 'One in five or more of the residents we count in {c} lives in {r}: {pop} people in {n} places.'])
    : v.share >= 5 ? pick(s, 'a', ['{r} holds {pop} people in {n} places, {share}% of the residents we count in {c}.', '{n} places and {pop} residents: that is {r}, about {share}% of {c} by headcount.', 'With {pop} residents across {n} places, {r} carries {share}% of {c}.'])
    : pick(s, 'a', ['{r} is one of the smaller parts of {c}: {pop} people in {n} places, {share}% of the total.', 'Small on the national scale, {r} has {pop} residents in {n} places ({share}% of {c}).']));
  if (v.big) P[0].push(+V.bigShare >= 40 ? pick(s, 'b', ['{big} alone holds {bigShare}% of them, so the region leans heavily on one town.', 'Everything turns around {big}: {bigShare}% of the region lives there.'])
    : +V.bigShare >= 15 ? pick(s, 'b', ['The largest place is {big} with {bigPop} residents, about {bigShare}% of the region.', '{big} is the biggest name here ({bigPop}), but most people live elsewhere.'])
    : pick(s, 'b', ['No single town dominates: even {big}, the largest, has only {bigShare}% of the residents.', 'It is a region of many small centres; the largest, {big}, has {bigPop} people.']));
  if (v.median != null) P[0].push(v.median < 2000 ? pick(s, 'm', ['Half the places have fewer than {med} residents, and the smallest, {small}, counts just {smallPop}.', 'The typical place is a village of about {med} people. {small} is the smallest at {smallPop}.'])
    : pick(s, 'm', ['The typical place has about {med} residents.', 'Half the places are larger than {med} residents, half smaller.']));
  if (v.grow) P[1].push(pick(s, 'g', ['{gName} added {g}% in five years, more than any other place of its size here.', 'The fastest grower of the larger places is {gName}, up {g}% in five years.', 'If you want momentum, {gName} has it: {g}% more residents in five years.']));
  if (v.shrink) P[1].push(pick(s, 'k', ['{sName} went the other way and lost {sg}%.', 'At the other end, {sName} shrank by {sg}%.']));
  if (v.upShare != null) P[1].push(v.upShare >= 70 ? pick(s, 'u', ['Overall {up}% of the places grew, so this is a region people are moving into.', 'Most places are gaining people: {up}% grew over five years.'])
    : v.upShare <= 35 ? pick(s, 'u', ['Only {up}% of the places grew; for most of the region the trend is flat or down.', 'Growth is the exception here: just {up}% of places added residents.'])
    : pick(s, 'u', ['About {up}% of the places grew, the rest held steady or lost people.', 'Roughly {up}% of places are growing, which is a mixed picture rather than a boom.']));
  if (v.alt && v.alt.hi - v.alt.lo >= 400) P[1].push(pick(s, 't', ['The land climbs from about {lo} m to {hi} m around {hiName}, so winters differ a lot from one end to the other.', 'Height matters here: from about {lo} m in the lowest places to {hi} m around {hiName}.']));
  else if (v.alt) P[1].push(pick(s, 't', ['The terrain is fairly even, between about {lo} and {hi} m.', 'Most of it lies between {lo} and {hi} m, so the climate is much the same throughout.']));
  if (v.lake && v.lake.n >= 2) P[1].push(pick(s, 'l', ['{lakeN} places sit on the shore of {lake}.', 'Water is part of the picture: {lakeN} places lie on {lake}.']).replace(/^([a-z])/, (m) => m.toUpperCase()));
  const leads = [['fam', 'young families'], ['ret', 'retired couples'], ['rem', 'remote workers'], ['com', 'commuters']].filter(([k]) => V[k]);
  const and = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  if (leads.length >= 2) { const G = []; for (const [k, w] of leads) { const g = G.find((x) => x.x === V[k]); if (g) g.w.push(w); else G.push({ x: V[k], w: [w] }); }
    if (G.length === 1) P[2].push(fill(pick(s, 'w', ['{x} comes first for {who}. One place doing that well for such different households is rare.', 'Remarkably, {x} leads for {who} alike.']), { x: G[0].x, who: and(G[0].w) }));
    else { const T = ['{W} do best in {x}.', 'For {w} it is {x}.', '{x} tops the list for {w}.'], o = h(s + '|wr') % T.length;
      P[2].push(G.map((g, i) => fill(i === 0 ? pick(s, 'w0', ['For {w}, {x} is the best place in {r}.', '{x} leads the region for {w}.']) : T[(o + i) % T.length], { w: and(g.w), W: and(g.w).replace(/^([a-z])/, (m) => m.toUpperCase()), x: g.x, r: v.name })).join(' ')); }
  }
  if (v.top100 === 0 && v.fair >= 2) P[2].push(pick(s, 'f', ['None of the country\u2019s top 100 places for young families is here, although its size would suggest about {fair}.', 'For young families it lags: not one place in the national top 100, where its size would suggest about {fair}.']));
  else if (v.top100 != null && v.fair != null && v.top100 > 0) P[2].push(v.top100 > v.fair * 1.5 && v.top100 >= 3 ? pick(s, 'f', ['{r} punches above its weight for families: {top} of the country’s top 100 places for young families are here, where its size alone would suggest about {fair}.', 'For young families the region does better than its size: {top} places in the national top 100, against about {fair} you would expect.'])
    : v.top100 < v.fair * 0.5 ? pick(s, 'f', ['For young families it lags: {top} places in the national top 100, where its size would suggest about {fair}.', 'Families find fewer top choices here than the region’s size suggests: {top} in the national top 100 against an expected {fair}.'])
    : pick(s, 'f', ['It holds {top} of the national top 100 for young families, about what its size would suggest.', '{top} of the country’s 100 best places for young families are in {r}, a fair share.']));
  const cap = (t) => t.replace(/^([a-z])/, (m) => m.toUpperCase());
  const paras = P.map((a) => a.map((t) => cap(fill(t, V))).filter(Boolean).join(' ')).filter(Boolean);
  return paras.length ? '<section class="card nz-story"><h2>' + esc(pick(s, 'h', ['About ' + v.name, v.name + ' at a glance', 'What ' + v.name + ' is like', v.name + ' in a few lines'])) + '</h2>' + paras.map((p) => '<p>' + esc(p) + '</p>').join('') + '</section>' : '';
}
