# Changelog

Dated record of every release from 2.15.30-r30 on (required by AGENTS.md). Earlier history: `docs/CHANGELOG.md` and the
release reports in `docs/`.

## 2026-12-19: v2.15.30-r42

Owner, 16-19 December (phone screenshots, Atlas, medals, watchmaking, Evidence Lab, press, IP review):

- IP review ("I really cannot take any risks"): the Cushman & Wakefield prime-street survey and the IMF debt table are
  removed. Their terms do not allow commercial republishing. The luxury high-street profile now rests on open data only
  (large cities, footfall, transit, safety, financial centre, luxury-house stores in OpenStreetMap). The debt map uses the
  World Bank (CC BY 4.0) and Eurostat for EU members, 56 countries instead of 63. NOTICE.md states that the OpenStreetMap records in
  /data/ev/ stay available under the ODbL. Full review: docs/audit/ip_register.md, "Review in r42".
- Retiring for sun and coast in a country far from the sea (Switzerland) now favours large lake shores, capped below a
  real sea coast: Lake Geneva towns lead instead of Basel.
- Labour-intensive manufacturing is led by a new criterion, the industrial workforce already at work (share and number of
  industry jobs): Le Locle is first in Switzerland, La Chaux-de-Fonds and Le Chenit (Vallée de Joux) are in the top 15.
- Atlas: the grey land outside the members of a view is no longer drawn; cells are clipped to the countries of the view,
  so no straight edges and no grey strips at sea; land close to the main part (western China) stays on the main map instead of a cut-off inset, while truly remote parts (Alaska, Hawaii) keep their insets; the inset strip sits above the
  controls; dark chips have readable contrast.
- Phone home: globe, teaser, country picker and at least four profiles are visible without scrolling.
- Medals return on ranking places 1 to 3 (app cards and ranking pages). Menu icons for Households, Business, Press and
  Evidence Lab. The spider chart opens a place's overview.
- A place without a reviewed coat of arms shows its own outline in light grey with the Nestlyzer logo. The one-click
  widget box is smaller and always carries the logo.
- Evidence Lab: every check now opens with a chart (the score-against-outcome scatter, or where no outcome exists yet a
  bar chart of what the check can use); tables are folded away.
- Atlas page says what it is for (seeing a whole country at once) and points to the map search and rankings for decisions.
- New page /press/coverage/: independent articles about Nestlyzer (BisceglieViva, 12 December; Bisceglie24, 10
  December), with English summaries, search and filters. Monitoring rules: docs/PRESS_MONITORING.md.

## 2026-12-14: v2.15.30-r41

Owner, 14 December ("finish this before we go to cloudflare"):

- Evidence Lab filled from the first yearly intake (collected on GitHub after r40, open records only): 1,151 working
  industrial sites and 10,114 large employers' head offices (Wikidata), 1,850 international schools (Wikidata) and 2,048
  coworking spaces (OpenStreetMap). A plant counts only if it is not dissolved, its name is not a heritage description and it
  names an operator, a workforce or a product: Wikidata's factory class also holds listed buildings (old cheese dairies,
  historic mints), which are left out. Every place shows the records in "On the ground" with source links and line icons
  (no emoji), and the nearest as map pins; the international-school and coworking criteria now count where records exist,
  and industry clusters from real sites and employers count for every country with at least five records of that
  industry, scored on the logarithm of the count against the country's own concentrations (a percentile of sparse counts
  had lifted any place near one record into the top tenth; Saint-Henri in Quebec reappeared in the world manufacturing top 5
  and the release check stopped it). Production profiles (manufacturing, port
  industry, energy-intensive and the like) count working sites only; head offices count for office profiles (the release
  check caught Neu-Isenburg and Meerbusch in Germany's port-industry top 6 from Frankfurt and Duesseldorf head offices).
  The Evidence Lab's nearest-record files are served by the website only, not packed into the upload copy, and the upload copy no
  longer asks for them. Profile audit
  passes: weak core needs in a top 10 18 (limit 20), unknown core needs fell from 540 to 341.
- Atlas (owner: "caucasus hex map cant be clicked", "the hex maps are boring", "import all the new crawled info"): the
  Caucasus and Central Asia map silently opened the world map instead (its id is longer than the link pattern allowed);
  and a tap on any country-group or focus-area map opened an empty card, because the place id carried the group code. Both
  fixed at the source. New gate step atlas_clicks opens every group and focus area, the world and a spread of countries,
  checks the map that opened is the one asked for, taps it on desktop and phone, and fails on an empty card. Each place's
  cells now carry one of a few tints of their landscape (wheat, fresh green, ochre fields; different greens of forest), so
  the map reads as a patchwork at every zoom. Tiles have eight variants per landscape class instead of four (mirrored, with hay bales, orchards, hedgerows, boulders,
  flocks, reeds or meadow flowers), still decorative only. The Evidence Lab records are switchable map layers on every
  country and group map (industrial sites, large employers, international schools, coworking), with their own icons, a new
  "On the ground" theme, and a card per record naming its operator, product or staff and its source.
- Not yet in: hospitals, luxury-house stores, embassies and OpenStreetMap works (the OpenStreetMap servers did not answer in
  this run), French staff counts (the Urssaf file exceeds the safe size) and German district counts (the service was down).
  Those criteria stay absent, never guessed; the next yearly run retries them.
- Mobile: the bottom tab icons are brand teal instead of near-black, the open tab is navy with a sun underline, and the
  Atlas tab lines up with the others.
- First-visit tour invite: sits in the ranking column above the list; it never covers the map or the place panel.
- Speed: while a visitor reads the home page, their country's data downloads quietly in the background (idle only, never on
  Save-Data), so "Show my places" opens the map without the wait.

## 2026-12-14: v2.15.30-r40

Owner phone review, 14 December ("some links crash when you want to go from Atlas to a specific municipality", "remove the header
honeycombs", "texts that exceed the pills", "boxes like public debt dont lead to a chart", widgets "too intrusive ... tell you WHY
... add our logo", "the evidence lab may deserve a special site"):

- Atlas group maps (New England, Pearl River Delta, ...): "Open in the ranking" opened "Country not found" and an empty map. The link
  now names the place's own country, and older links that still name the group open the place in its country too.
- Header: the honeycomb seam under the header is gone.
- Home: profile buttons wrap their label inside the button instead of cutting it ("Expat professional", "Not sure? Five questions"),
  and the card behind them is opaque, so the map lights no longer show through as blobs over the buttons.
- Insights: every card (A decade of change, Public debt, ...) and the daily chart card open the page at its chart.
- Widgets: the widget carries the Nestlyzer logo in a branded header; the place-page offer is a quiet line with our badge that
  opens into why to use it (free, links to the evidence, updates itself, no cookies) and a preview; the widget page says why.
- Evidence Lab: the existing Lab page gains the "On the ground" section (what is recorded, where it comes from, how it enters the
  rankings).
- Evidence Lab: linked from the footer of every page and from each place's On the ground section (kept out of the main menu so the header never wraps).
- Widget offer ("Add this to your website") on ranking, country and world pages: moved from above the content to the end of the
  page, with the Nestlyzer logo; on the world page it no longer runs past the right edge.
- Atlas group maps: the map key folds to its title and opens on hover, focus or tap, so it never covers places (Washington on the Boston to Washington map); land beyond the member areas is plain ground, not a hatched band.
- Nothing removed: the existing Evidence Lab page, its checks and every widget stay as they were.

## 2026-12-14: v2.15.30-r39

Owner, 14 December ("nothing in LA? Nothing in Rio? come on!"; "the buchs car plant is borderline ok, but european lead? no
way"; "check where the industries are really building. and where they are downsizing"; "no manual inputs"; "c&w is great";
"know where international schools and kindergartens are close for expats"):

- Luxury high-street location: every street of the Cushman & Wakefield survey counts (141 streets in 103 cities and 50
  markets), not only the most expensive street of each market. Rodeo Drive (Beverly Hills), Ipanema (Rio de Janeiro), Miami,
  Melbourne, Montreal, Düsseldorf, Geneva and the others now qualify. Scored by the street's prime rent on a log scale
  (100 = New Bond Street, US$2,231 per sq ft a year); the score detail names the street(s), rent and survey rank.
- Map: in a Europe, World or country-group view the numbered pins are that list's ranks. They used to show the home
  country's ranks, so Switzerland's #1 for car plants (Buchs AG) looked like the leader of Europe.
- Industry evidence intake: the one-off collection after this release downloads, from open sources only, every factory and
  plant in Wikidata (operator, products, opening and closure dates, staff, state of use), companies with 200+ staff, industry
  codes, OpenStreetMap works, stores of the leading luxury houses, international and foreign-curriculum schools and
  kindergartens, coworking spaces, hospitals, embassies and consulates, French staff per commune and activity (Urssaf), German
  employees per district and sector (Regionalstatistik), and the Eurofound restructuring monitor's pages to locate
  its export. Break-proof: two tries per address, then mirrors (QLever and the Wikidata service; three Overpass servers), a cut-off
  or empty answer is refused, each task has its own time cap, and one failure never stops the others (tested against stand-in
  services that are busy, hang, cut off or answer with errors). The plan records its snapshot year for yearly trends. Nothing is typed by hand; the next release builds the evidence and scoring from it.
  GitHub-compliant by construction: one run, no schedule, no crawling, a separate orphan branch that is not part of the website
  (the clean-up step removes it later), query answers stored as small gzipped CSVs and every file below GitHub's 50 MB warning
  size. Nothing of it reaches the Cloudflare or GitHub Pages copy of the site.
- Evidence Lab, built in this release and filled by the yearly intake: an "On the ground" section on every place (plants and
  large companies with opening and closing years, international schools and kindergartens, hospitals, coworking spaces,
  luxury-house stores, embassies; nearest first, each with its source link) and the nearest records as map pins. New
  criteria at modest weights where records exist: international schools (expat, high-net-worth, young families), coworking
  (remote, digital native, young professional), hospitals (retirees, healthcare-first, private clinics), luxury-house stores
  (luxury high street, high-net-worth). An industry cluster for every country from real plants and companies within 25 km
  (France from official Urssaf staff counts). Until the intake has run, these stay absent and nothing changes for visitors.
- Known gap, stated plainly: outside the US the "firms already there" part of the company-site profiles has no data yet, so
  in Switzerland the car-plant profile ranks on motorway, rail and land alone. The intake above is what closes it.

## 2026-12-13: v2.15.30-r38

Owner, 13 December ("less robotic voice here AND ADD EVIDENCE"; "not so much empty shit areas"; "explain in the startup screen in
1-2 easy lines why we are best"; "atlas maps still feel ugly and boring, add more beauty and more tile variety"; "help first time
users with a guide. it needs to be much easier"; the r37 deploy stopped on 19 missing flag images and went out as r37b):

- Insights, chart of the day: no "Why it matters." / "What the chart shows." labels; the reading names the leading and trailing
  country with their own two figures, and an evidence line names the sources with a link to the full table and method. Scatter
  readings on every chart page use the same voice. The family chart caption backs its claim with a named country and its numbers
  (Italy: childcare law 75 of 100, 41% of women in work) instead of an unsupported sentence. The decade box links are cells, not pills.
- Hex maps (owner: "never these holes again"): every land cell inside a country is drawn for its nearest place (a Voronoi
  split; enclosed gaps of any size fill outward from their rim), so sparse areas such as Nevada or central Russia have no holes,
  no empty slabs and no 300 km hexagons; only the neighbours' land outside the country is hatched ground.
- Atlas tiles: relief from each place's altitude (light from the north-west) and a faint mosaic on flat land, at most 14 %
  lighter or darker, so the colour is still the figure.
- Start screen: one "Why Nestlyzer?" line (places and countries from FACTS), and a three-step guide for first visits that hides
  after "Got it" or the first search. The start choices (who is moving, mode) are cells instead of pills.
- Business sites (owner, 13 Dec: "add a profile for a fast food chain restaurant and a shop ..."; "an assessment of crowding and
  local competition"; "keep only profiles that are well covered by what we do"; "growth matters and safety"; "it must be working
  globally or we leave it"; "high street location makes sense and you can be very selective ... more like gucci and luxury
  retail"; "retail park is also interesting but growth weighted ... we have logistics covered"; "focus on businesses and
  industries with frequent standort decision making challenges ... where the engine fits"; "differentiate labour and capital
  intensive manufacturing"):
  - Luxury high-street location (new "Retail" group): only the place holding its market's most expensive retail street
    qualifies, from one global survey (Cushman & Wakefield, Main Streets Across the World 2025, 50 markets; 49 placed, Ho Chi Minh
    City's District 1 is not in the place list; Shanghai, Toronto and São Paulo go to the district that holds the street,
    because their whole-city entries are not ranked). Places without a prime street are excluded, not "unknown". The street's
    rank counts half and is compared across countries as one survey; then city scale, prosperity, a hub airport, safety and
    the financial centre. World list: Westminster, Zurich, Hong Kong, Manhattan, Singapore (Orchard), Sydney, Milan, Paris,
    Seoul, Tokyo (Ginza), Dubai ...
  - Retail park or big-box store: growth leads (25 %; between countries the country's growth momentum), with local competition
    and crowding.
  - Manufacturing split: the former profile is now capital-intensive manufacturing (skills, the industry cluster, freight,
    flat land; national talent instead of wage cost); labour-intensive manufacturing is new (a large, growing workforce at fair
    cost, freight, land; living and land cost carries a quarter of the weight, so expensive suburbs no longer lead it).
  - New measures for every place in 89 countries: local competition (gravity model of retail trade areas plus rival centres;
    UK outlet counts where published) and crowding (residents per km² within 10 km).
  - Not offered: fast food, café, business hotel, wholesale (logistics covers it), mass-market shops (growth per place is
    published in 29 of 89 countries, crime per place in 6, footfall nowhere).
  - Bespoke site profile (office, production or shop): a visitor weights every need and chooses their own must-haves;
    shareable by link, never changes a standard profile.
  - Clinic: the need "an older population" is now "a growing population" (the category measures growth).
- Cloudflare, ready on the Free plan (owner: "make ready for cloudflare migration"): `cloudflare/split.mjs` splits the published
  site by URL path into three assets-only Workers, each under the Free plan's 20,000-file limit (rankings 8,651, places and the
  five largest country trees 12,560, the rest 11,845 files); no script, so no request quota, no CPU limit and no cost. Every
  file keeps its URL and bytes. Tested in the release gate on Cloudflare's runtime (identical pages, slash redirects, 404s,
  security headers) and by a unit test; the workflow deploys the three Workers (the paid single-Worker variant stays behind
  `NZ_CLOUDFLARE_PLAN = paid`); docs/DEPLOY.md lists the switch in five steps. GitHub Pages keeps publishing every release.
- IP and exposure audit (owner, 14 Dec 2026): no keys, tokens, private addresses or source maps in the published site (checked).
  The live Cloudflare build now has no workers.dev or preview address, so nothing bypasses nestlyzer.com; the preview copy is
  noindex. The published `meta.json` leaves out 11 build-only keys no browser code reads (old audit notes, location-match
  statistics, dormant-profile lists, prepared-not-live notes); the vendor map library no longer points to a missing source map.
  The scoring engine and its weights stay in the browser on purpose (live re-ranking and custom weights need them there).
  Pages no longer name internal build-script paths (site integrity now checks for them). The preview copy keeps every security header (checked on all three Workers).
- Text audit, second part: source references read title first with the table code in brackets; one internal research note
  in the Evidence Lab rewritten in plain words.
- Disclaimers at the end (owner): the advice notice now closes every page instead of opening it; in the app it sits under the
  results list.
- Text audit (owner: "audit the entire text and content and remove bullshit, repetition, internal messages, errors, ai slop"):
  one advice notice per page (the footer's separate "minimum disclosure" and the data line's "decision aids" sentence merged into
  it); place pages name their best profiles once (the second "where it shines" sentence is gone); "In Switzerland terms that is
  the densest tenth" reads as plain English; country names take "the" after a preposition ("in the United States", "across
  the Netherlands") on every page; ranking titles say who they are for ("for young families"); internal labels replaced
  ("Swiss input module", "Regional overview ... modelled indicators", "Model v2; data 2026.10.10", "Loading the stored audit");
  a slogan sentence removed. Scan of 2,500 random pages plus all hub pages: no AI filler phrases found beyond place names.
- Insights hub (owner: "add more text in the cards ... varied, human-like ... and more text in the insights section"): each
  card adds what its own chart found, with names and numbers, and every theme opens with a short written introduction.
- Packing: the release zip now carries every tracked flag, icon and vendor file, and packing stops if the zip alone cannot build
  and publish (r37 shipped without 19 flags).

## 2026-12-13: v2.15.30-r37

Owner, 13 December night ("add uruguay and other countries ... brics, the extended golden billion, countries that attract much
fdi"; "why this dull shit? at least add flags and icons"; "harward and yale are not in the hex map ... deep audit"; "some hex
maps have big strangely shaped grey areas and strange data areas"; "there is no car plant in switzerland. why is geroldswil THE
place globally to place an auto plant?"; "it still looks very much made by claude ... i cannot see standard pills anymore";
"work down all open items"):
- 26 countries added (89 in all): Uruguay, Chile, Peru, Ecuador, Costa Rica, Panama, Dominican Republic, Qatar, Kuwait, Oman,
  Bahrain, Jordan, Kazakhstan, Uzbekistan, Georgia, Armenia, Ethiopia, Kenya, Nigeria, Ghana, Côte d'Ivoire, Iran (sanctioned:
  own ranking only, notice on every page), Bangladesh, Pakistan, Montenegro, Bosnia and Herzegovina. Same pipeline as the 2.12
  and 2.14 countries (GeoNames places, Natural Earth regions, airports, ports, reach, climate zone, national level, politics,
  flags). National level: Transparency International CPI 2025 for every country without a CPI record; tax take for Nigeria,
  Pakistan, Montenegro and Oman from OECD and finance ministries (Qatar has no figure: left empty). WorldClim values for the
  new places arrive with the next collection after publishing. Kazakhstan's capital is Astana.
- Groups: Balkans with Montenegro and Bosnia; Latin America with all eleven countries; new Gulf states, Caucasus and Central
  Asia, South Asia and Africa groups (rankings and atlas maps).
- Sector evidence for business sites: a country without car assembly at volume (Switzerland, the Netherlands, the Nordics
  without car plants, Israel, Singapore ...) cannot lead the world automotive list; car production per resident (OICA 2025)
  and high-technology exports (World Bank) are the national part of the cluster for cars, chips, aircraft and medicines; "all
  industry jobs nearby" counts half and is no longer taken as evidence of a sector; large plants (cars, chips, aircraft, port
  industry; medicines up to 4,000 residents per km2) need land outside dense city cores. Geroldswil, Nakano (Tokyo) and Dusit
  (Bangkok) are out of the automotive list; it now starts with Kanie (Aichi), Ostricourt, Moers, Higashi-Matsuyama and Rudná.
- Research universities on every map (227, from the AAU, U15, Russell Group, Group of Eight, LERU, C9 and Japan's seven
  national universities, plus national flagships): Harvard, Yale, MIT, Oxford, Tsinghua, ETH ... (data/universities.json).
- Maps: a place reaches at most 60 km (was 150 km), so one town no longer paints a 300 km hexagon; larger gaps no place reaches
  stay plain land instead of being filled with streaks of one town's figures.
- Directory pages (rankings, places, sources): flag cards grouped by continent, with places and data depth.
- Brand: Nestlyzer cells. Choices are cut cells (no rounded pills), flags and icons sit in hexagons, page titles end in a sun
  cell, the header sits on a seam of cells, cards carry a corner of honeycomb, the paper is a cool tint of the logo navy.
- Titles of country ranking pages for long country names no longer cut the profile off (four pages shared one title).
- Sun and coast (retiring abroad): in a country with coast, places more than 80 km from the sea are no longer ranked for it
  (Jordan's top places were Amman suburbs 100 km inland); landlocked countries are unchanged.
- Maps: landmarks and facilities on land without places (the Jungfrau-Aletsch World Heritage site in the high Alps) stay on the
  map now that such land is no longer filled with a neighbour's figures.
- Tests: tests/audit_r37.test.cjs; counts in older tests read from data/meta.json instead of a typed 63.

## 2026-12-12: v2.15.30-r36

Owner, 12 December afternoon ("this place ticks 3 boxes and is the best place for a manufacturing location in the world?";
"nothing can score without at least some evidence it deserves its score"; "no north american place in the places to live
top 20"; "i tried clicking balkans in atlas but nothing happened"; "this is philippines plus but not a good portrait of se
asia"; focus areas; "an annual refresh cycle ... refresh something every day ... find new data sources once old ones dry
up"; "the site is ready, auto update and fully futureproof"):
- Evidence before score (all 42 profiles, worldwide and continental lists): the cross-country score keeps
  0.5 + 0.5 x evidence share of its distance from 50 (a criterion known only nationally counts half); a place measured on
  under three quarters of what the profile weighs, or missing a key criterion (a fifth or more of the weight) that its
  country measures for most places, stays ranked in its country but leaves the world top lists. Saint-Henri (Quebec) is no
  longer the world's best manufacturing site. Place pages show the score basis ("Score basis: figures for 80% of what counts ...; no figure yet for ...").
- Country diversity: the first 20 places of every worldwide and continental list hold at most three places per country;
  the others follow from place 21. Profile pages (/best/...) now open with the worldwide top 20 and the best places per
  continent instead of Switzerland's top 20 ("where the data runs deepest"); Switzerland's list stays on its country page
  and in the app. Explained on /world/ and /data-depth/ (six fixes).
- Atlas: a map switch shows at once which map is opening (the Balkans click did work but showed nothing for several
  seconds); pointing at a country, group or focus area preloads its map file. Multi-country and island maps are framed
  whole: land masses join the main frame, nearest first, until 95% of residents are inside, so Southeast Asia, Indonesia,
  the Philippines, Japan and Latin America are drawn as one picture and only remote parts (Alaska, Hawaii, the Canaries)
  are insets.
- Atlas focus areas (new): Greater New England, Boston to Washington, Great Lakes, Cascadia, California coast, Greater
  Mexico City, Rio to Buenos Aires (Uruguay not covered yet), Pearl River Delta, Yangtze River Delta, Tokyo to Osaka,
  Moscow, St Petersburg and Kazan, Randstad and Flanders, Greater London and the Thames, Upper Rhine, Lake Constance,
  Lake Geneva, Øresund, Delhi capital region, Dubai and Abu Dhabi. Listed in the atlas picker under "Focus areas".
- Refresh cycle: build/collect/source_watch.py checks every official file and publisher page once a day (headers only, no
  downloads, no crawling), reports new, moved, failing and dried-up sources with replacement candidates
  (build/collect/source_alternatives.json) and opens the annual full-refresh issue each January. The workflow is shipped as
  build/collect/workflows/nz-source-watch.yml; it runs only once the owner adds it to .github/workflows.
- GitHub rules and limits (owner: "all crawling must be fully compliant with github rules and limits"): the source watch
  asks a fixed list of at most 200 addresses for headers only, one request at a time per publisher with a one-second pause,
  once a day, within a 10-minute job; its state branch is one small commit replaced daily; reports stay under GitHub's
  65,536-character comment limit. The one-time collector keeps its limits (no schedule, files over 95 MB dropped, old
  data branches removed monthly by the clean-up workflow).
- Tests: tests/audit_r36.test.cjs.

## 2026-12-12: v2.15.30-r35

Owner, 12 December ("finish all open items; harmonise across country and data borders like this [IWP chart]; be a Datenkrake;
a much bigger Evidence Lab with relevance for all profiles and especially B2B; beauty and harmony; we need to go live"):
- Harmonised European data for about 98,000 places, folded in from the official files the intake workflow collected:
  EU Census 2021 per municipality (age mix, new arrivals within a year, arrivals from abroad, people born abroad, people in
  work), EU degree of urbanisation, distance to the nearest hospital and hospitals within 25 km (GISCO; every covered European country except Germany and Liechtenstein),
  nearest primary and secondary school (GISCO, 27 countries), median sale prices per m² in 31,000 French communes (DVF).
  Shown on place pages with their sources and available in the app's comparisons. Never scored.
- New page /across-borders/: Swiss cantons next to German and Austrian Länder, Italian regions next to Spanish ones, and six
  more groups, on one scale for output and income in purchasing power, unemployment, life expectancy, degrees, poverty and
  the Census 2021 mix; national averages in grey.
- Evidence Lab: "Do the scores match the real world?" checks every household and business profile in every European country
  against facts no score uses (census, urbanisation, hospitals, schools, prices, data centres, internet exchanges), with
  the expected direction, rank correlation, countries agreeing, top tenth against the rest, and failures shown.
- Fixed: the r34 observed-reality table read an empty data-centre list (wrong key), so data-centre checks showed 0.
- Widgets: optional "grows to fit" height with a small script for sites that allow it; fixed height stays the default.
- Fair comparison across countries and continents (owner: "Switzerland wins everything ... knock-out criteria for exclusions
  and discounts"): (1) the national cost-of-living score now rests on the price level (inflation and interest rates only
  nudge it; Switzerland moves from 50 to 29 of 100); (2) the more a profile weighs cost, the more its cost judgement is
  national (0.5 up to 0.85); (3) cost-first profiles (low income, budget, first home, single parent, rural value) knock the
  costliest countries (national cost score under 30) out of the worldwide and continental top lists; (4) thin local data
  pulls a place's in-country standing towards the middle by at most a fifth (was two fifths). Swiss share of worldwide
  top-3 places 37% -> 19%, of top-20 places 11% -> 6%; agreement with published rankings 70.4% -> 70.0%.
- Evidence Lab: plain-language summary with tiles, an example, "how the test works in four sentences", correlation bars,
  filters, and a fairness monitor (who fills the worldwide top lists against each country's share of places).
- Data-depth page rewritten in plain words: the problem in one sentence, four fixes, the measured result.
- Rankings hubs: profile cards with icons and each country's three leading places instead of a list of links.
- Atlas picker: before typing only the world, country groups and countries; results in labelled sections (no airports
  such as Quito among the countries).
- Atlas: a measure is offered as a map layer only when it differs between places inside at least one country of the view
  and covers at least one place in eight; country-wide figures stay on place pages and in Compare countries.
- Widgets: a dot map of the country with the place lit up (place and comparison widgets).
- Regions across borders: every chart also as a map of the regions; Swiss cantons' output estimated from BFS GDP per
  resident and labelled as an estimate.
- llms.txt lists the new reference pages and their JSON; Dataset markup on Regions across borders.
- Tests: tests/audit_r35.test.cjs.

## 2026-12-12: v2.15.30-r34

Owner requests of 8 to 12 December (country comparison, partner programme, feature audit, layout audit, data fairness,
evidence, debt maps, public e-mail address):
- Public contact address: every public occurrence of the private address now reads info@nestlyzer.com (legal notice,
  privacy policy, report link, advertising enquiries, press kit, booklet, printable report, Organization record,
  NOTICE.md). New integrity check scans every published file for the private address. AdSense, ads.txt, design,
  routing and data sources unchanged.
- Fair cross-country scores: every country's in-country percentile is capped at the same tail (top 1 in 400) and thin
  local data pulls a score to the middle by at most 40%. Swiss share of the worldwide top-20 slots falls from 21% to 11%.
  New page /data-depth/ and a data-depth line on every country page explain it.
- New page /compare/: two countries side by side on 21 World Bank measures, a moving bubble chart of 213 countries from
  1990 to 2025, and a sortable table that works without script.
- New page /maps/ with eight district maps of Europe and a world map of government debt (IMF); "Map of the day" on the
  home page; three maps on every European country page; map widget.
- Partner programme: /partners/ hub and five segment pages, installation steps for WordPress, Wix, Squarespace and
  HTML. Widgets rebuilt with six kinds (place, climate, compare, best places, search, map), a real place preselected,
  compact size, custom heading, light and dark, credit link. Footer link "Partners and widgets" replaces "Embed".
- Key facts and method (/facts/): "Observed reality, profile by profile" for household and business profiles, including
  independent checks (data centres, internet exchanges).
- Layout audit fixes: wide tables scroll inside their box on phones (/data-depth/, /facts/); partner hub cards no longer
  overlap; the home Map of the day carries its map styles; tall countries' maps capped in height; empty map classes
  removed; the world map no longer draws stripes across the date line; maps are a third to a tenth of their former
  size; the compare page shows no figure older than ten years (Germany's debt showed 1990); bubble labels no longer
  overlap; widgets with a fixed height drop rows instead of hiding the credit line; the generic place-search band no
  longer appears on the new reference pages (/maps/ offers its map instead). Phone matrix extended to the new pages.
- Partner widgets are previewed inside a sketch of the partner's own page ("On your website" / "Widget only"), with copy
  written for each kind of partner; the "Add this to your website" band shows a thumbnail that opens the live preview.
- Strategy: docs/ONTOLOGY.md (documented domain model and its gaps) and docs/CATEGORY_STRATEGY.md (owner's category and
  AI-resilience mandate translated for Nestlyzer, scorecard and backlog); AGENTS.md points to both.
- Feature register in docs/FEATURES.md. Regression tests: tests/audit_r34.test.cjs; integrity checks for the address.

## 2026-12-08: v2.15.30-r33

Repair of a live defect from r31 (owner, 8 December, screenshot of the Insights hub):
- The chart of the day on /insights/ printed its explanation with every letter "s" missing ("Stati tic Netherland count
  every bu ine e tabli hment"). The script that shortens the text sat inside a template string, which swallowed the
  backslash of the whitespace pattern, so it replaced the letter s instead of spaces. Backslashes kept; a regression test
  checks both the source and the published page. The home page's chart of the day was not affected (built on the server).
- The "New: how things connect" panel beside it no longer stretches into a tall empty block.

## 2026-12-08: v2.15.30-r32

Repair of a live defect from r31 (owner, 8 December: "Benelux doesnt work"):
- r31 made the Atlas ask for the uncompressed country files (/data/c/CC.json), which the site does not publish (only the
  gzipped copies are published). Every country and group map in the Atlas explorer failed on the live site ("This Atlas
  could not be opened"). The Atlas reads the published gzipped files again. The local tests had passed because the build
  folder still held unpublished copies. New gate step `atlas_published` opens the world, eight countries and all twelve
  groups from the published files and fails on any error or failed request.

Owner requests of 8 December on the Atlas ("boring", "the hex are all the same", "start with all of them overlapping",
"Western Europe only has roads and eastern europe only rail", "add objects and info and things on every fucking map layer"):
- Every Atlas visit opens with "Everything": illustrated terrain with all objects (heritage, airports, ports, railways,
  industry, power stations, internet exchanges, data centres, biosphere reserves, geoparks, learning cities) and roads.
  This replaces r30's "a different theme on every visit".
- Every theme keeps heritage sites, airports, seaports and railways on the map, plus its own symbols.
- Roads and railways of every class are drawn everywhere (the source ranks lines differently by country: Germany has no
  top-class railway, Poland few top-class roads, which is why one half of Europe showed only roads and the other only rail).
- Every view keeps the relief: hill-shading, bevelled tiles, the sandy coast, lakes, rivers and fainter terrain symbols
  also over a measure, so the cells no longer look all the same.
- The app's place card has the "Add this place to your website" box with one-click code (owner: "no embed button?").

Owner requests of 8 December ("work down open items and make the site faster and better"; "more and better written
content anywhere. non ai but varied human like language"):
- Faster first visit on every page: the display font (Bricolage Grotesque) keeps only the weights and widths the site
  uses, at a fixed optical size; the Latin file drops from 132 KB to 76 KB, the extended file from 53 KB to 31 KB.
  `tools/make_fonts.py` rebuilds them from the originals in `build/source/fonts/` (OFL 1.1 allows modified versions).
- The app fetched the 216 KB map outline file twice (map and postcards); it is now fetched once.
- Every region page (cantons, states, provinces) opens with its own portrait in three short paragraphs, from its own
  figures: size and how people are spread, growth and the lie of the land, and which place leads for families,
  retirees, remote workers and commuters, plus whether the region does better or worse for families than its size
  suggests. Wording varies by region and avoids the usual machine phrases.
- Ranking pages no longer say the number of qualifying places twice; place pages say "road and rail are equally close"
  instead of repeating one distance.
- Open item closed: internet exchange points in the Atlas (Economy theme), 134 cities in 48 countries, each point naming
  every exchange in that city (from Wikipedia's list of exchange points by size, CC BY-SA 4.0), at the town position.

## 2026-12-07: v2.15.30-r31

Closes the r30 open items that could be closed from the data at hand:
- Country groups (Benelux, DACH, Nordics, Baltics, Iberia, British Isles, Visegrád, Balkans, North America, Latin America,
  East Asia, Southeast Asia) open as one detailed hexagon map, built by the country pipeline from the members' own places;
  search, place cards, profiles and filters work across the group; scores stay compared within each country.
- Place pages: climate month by month (WorldClim 2.1 normals 1970-2000, CC BY 4.0), drawn on the page with a table.
- Place pages link their Wikidata item (sameAs, CC0) where the official LAU code matches one item (6,915 places).
- Atlas: 123 data centres from Wikidata (CC0) in the Economy theme.
- Press kit screenshots retaken with the current menu.

Owner requests of 7 December (speed, background loading, chart texts):
- Atlas world map: switching to the population view took about 19 s (one fill path of about 100,000 hexagons, which Chrome
  closes very slowly); hexagons are now filled in paths of 160, and every world view switches in under half a second.
  The world map opens in about 2 s, Switzerland 1.6 s, France 4 s, Benelux 0.9 s, DACH 2.7 s (local preview).
- Atlas: country files are requested once; the browser no longer asks first for a compressed copy that is not
  published (two 404 responses per country map, four to twelve per group map).
- Every page now loads the Atlas program and world data in the background when the browser is idle after loading
  (skipped on data saver and 2G); pointing at an Atlas link still starts it at once.
- Insights: every bar chart, before-and-after chart and set of small charts carries a short plain reading from its own
  numbers ("What it shows"): who is highest and lowest and by how much, how many moved the right way, which change was
  largest. A sentence the caption already makes is not repeated. Two captions joined with dashes rewritten.
- Chart of the day (Insights and home page): the card now explains the chart, why it matters (the chapter's opening)
  and what it shows (the chart's reading and caption), not only its title.
- Press screenshots are now made by `tools/make_press_shots.cjs`, so they can be retaken after any design change.

Owner requests of 7 December evening (widgets, backlinks, copyright):
- New free widgets for other websites (`/embed/`): one place and its strengths, the best places for a household or
  business profile (whole country or one region) and a place search for a country or region. A builder with presets for
  town halls, relocation and service agencies, estate agents, schools and clubs, the press and location offices shows
  the live widget and the code. The code is the widget plus one plain, visible link to the matching Nestlyzer page, so
  every use is a credit and a backlink. Widgets set no cookies, load nothing from other hosts and are not indexed.
- Place, ranking, country and region pages carry a prominent "Add this to your website, free" band with an explainer:
  one click copies the right code for that page. It replaces r30's smaller "Link to this page from your website" box
  (the link is part of the new code, so nothing is lost). The footer, the press kit and the terms point to the widgets.
- Copyright on every page: a `copyright` meta tag on all page types and a WebPage record naming the rights holder, the
  year and the terms; the widget shows "© 2026 Nestlyzer"; widget data files carry the notice. The terms now allow the
  widgets explicitly (unchanged, with the credit link) and keep every other framing and bulk reuse reserved.
- Cloudflare: `_headers` lets only `/embed/w/` be framed by other sites; everything else stays same-origin.

## 2026-12-07: v2.15.30-r30

Owner master mandate (complete SEO repair, data cleanup, permanent anti-regression):
- One source of truth for public figures: `FACTS` in `build/build_site.mjs`, published as `/data/facts.json`.
- Profile counts corrected everywhere to the profiles a visitor can pick: 26 household and 16 business-site profiles
  (the site had said 30 + 35, 65, 27 or 30 in different places, counting merged profiles).
- Places: one definition (current ranked places). The records page no longer counts former municipalities; the atlas
  labels its figure as mapped places; the about page uses the exact figure.
- Ranking lists (world, continents, countries): a place links its static page; places without one are plain text with a
  separate "open on the map" link (no app links as list entries).
- `robots.txt` no longer blocks `/places/*/*/` (it had blocked 1,097 Brazilian place pages that are in the sitemap).
- Source "Auditable geodesic access gate": `internal:source-code` and the retired name "MunicipalityRank" replaced by the
  Method page and "Nestlyzer (own calculation)".
- Template fillers drop any sentence with an empty value (no more "sunset at .").
- Placeholder links removed (flag buttons on the incentives and immigration pages, a hidden empty link on the home page,
  a `#` fallback in the Swiss feature list).
- New `/facts/` page (key facts and method); "Households" and "Business" in the main navigation; the rankings hub links
  both landing pages.
- Change-history dates in the future corrected; release label `build/release_tag.txt` updated (it had said r23 since r23).
- New permanent controls: `AGENTS.md`, `CLAUDE.md`, `docs/SEO-STANDARD.md`, `docs/ANTI-REGRESSION.md`,
  `tests/site_integrity.py` (run by `build/public.mjs`, so the publishing workflow cannot publish a failing site, and by
  the release gate), `tests/test_release_label.py`, and `tests/live_verify.py` for the live check after deployment.

Also in this release: Atlas fixes (the far north drawn as land again, towns on land and inside their own country, twice
as many hexagons on country maps, no pins that lead nowhere, the deep-sea look with navy and gold banners, red-to-green
colours with worse and better marked, roads and railways only when zoomed in, themes with their own symbols and a
different theme per visit), SEO (128,000 thin record pages removed, honest lastmod, numbered pagination, richer ranking
hubs, thin source pages out of the index), a ready-made website link on place and ranking pages, a calmer page design
and a full press kit at `/press/`.
