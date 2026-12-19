# Nestlyzer domain ontology (location intelligence)

Status: first documented version, 12 December 2026 (release 2.15.30-r34). It records the domain model that the code already
uses (reconstructed from `data/meta.json`, `src/data.js`, `build/*.mjs` and `data/`), marks what is missing, and is the
reference for every change that adds an object type, a link or a decision rule. Counts are not typed here: they come from
`data/facts.json` (AGENTS.md, section 3).

Principle: Nestlyzer is an open, source-traceable model of places. Objects are places and what surrounds them; links say how
they relate in space, administration and time; logic turns observations into decisions for a stated purpose (a profile);
actions let a person or a partner use the result. Every value keeps its source, period, geographic level and status.

## 1. Object types that exist today

| Object | Definition | Identifier | Key properties | Links | Source | Quality and update | Decision use | Actions today | Commercial value |
|---|---|---|---|---|---|---|---|---|---|
| Place | A current municipality, city district or settlement that is ranked | `CC:official id` (e.g. `CH:1059`) | name, latin name, population (year), area, density, lat/lon, terrain height, coast, lake, river, climate type | in Country; in Region (n1, n2, n3); near Facility; has Observation; superseded-by (for former places) | Eurostat GISCO LAU, national registers, OSM | annual; `sourceConfidence`, `availableFactorCount`, `dataReadiness` | the unit every ranking ranks | open profile, compare, shortlist, print report, embed widget | widget, partner pages, future API |
| Former place | A municipality merged into another; kept for old links only | same scheme, `sup`/`superseded` | successor | superseded-by Place | national registers | never counted or ranked | none | redirect | none |
| Country | One of the covered countries | ISO-like code (EL for Greece, UK for the United Kingdom) | name, units, national figures, compare series 1990-2025 | contains Region, Place | World Bank, IMF, OECD, national offices | annual | national context, cross-country fairness | compare countries, country page, maps | partner pages |
| Region | Administrative or statistical level above places: NUTS 1/2/3 or national equivalent | NUTS code or national code | name, level, regional figures | contains Place; part of Country | Eurostat NUTS 2021, national | annual | regional figures where no local one exists | region pages, region maps | maps widget |
| Metro or mega zone | Functional urban area spanning places | zone id | members, population | contains Place | build/megazones.mjs, Eurostat | release | commuter and city-region view | metro pages | - |
| City zone | District inside a large city (Paris, Berlin, London, Tokyo, New York and others) | zone id | name, geometry | part of Place | city open data | release | neighbourhood choice (partial) | city-zone pages | - |
| Measure | A defined indicator ("factor") | factor id (e.g. `n_poverty_region`) | name, category, unit, direction, scope, score role (scored or raw), status, confidence, methodology note, source id, period | observed for Place; used by Profile | meta.json | per source | the vocabulary of every score | explained on method and source pages | licensing basis |
| Source | A publisher and dataset | source id | publisher, URL, granularity, refresh, period | provides Measure | meta.json `sources` | per source | provenance shown on every page | sources page, place-page citations | trust |
| Observation | A value of one Measure for one Place | (place, measure, period) | raw value, level (own place, district, region, national), estimate flag | of Place; of Measure; from Source | ingest pipeline | level and estimate are shown; never invented | input to logic | shown with its level and source | API candidate |
| Profile | A standard decision purpose: a household or business type | profile id (`young_family`, `biz_semis`) | name, weights by measure, hard rules, coverage floor | weights Measure; produces Ranking | config (`config.order`, `config.bizOrder`) | versioned with the engine | the decision model | rank, filter, build my own | partner presets |
| Score and ranking | A place's fit for a profile, within its country and across countries | (profile, scope, place) | level L, percentile, rank, coverage, thin flag, depth | of Place; for Profile; in scope (country, world, continent, group) | build/build_global_rank.js, engine | every build; fairness cap and depth floor since r34 | answer to "where?" | rankings, CSV downloads, widgets | core value |
| Facility | A real-world object that changes a place's value: airport, seaport, inland port, rail line, motorway, internet exchange, data centre, power station, chemical park, finance centre, heritage site, biosphere reserve, geopark, learning city | source id | type, name, position, size or class | near Place (distance, count within radius) | OSM, Natural Earth, WRI, UNESCO, Wikidata and Wikipedia lists | per source | access and cluster measures | Atlas layers, place facts | - |
| Climate | Normals and measured climate per place | place id | monthly highs, lows, rain, Köppen class, daylight | of Place | WorldClim 2.1, measured stations | static normals | climate profiles, widget | climate widget, place page | tourism partners |
| Zone and programme | Tax regimes, special economic zones, immigration routes | id | rules, country, status | applies to Country or Place | official sources | release | business and residence decisions | tax-zone and immigration pages | - |
| Census observation (r35) | EU Census 2021 figures per municipality with one definition across Europe | place id | residents, under 15, 65 and over, in work, born abroad, moved within a year, arrived from abroad | of Place | Eurostat census grid summed per LAU | 2021 snapshot; withheld cells leave the value empty | Evidence Lab, cross-border comparison, facts | place facts, app comparisons | licensable harmonised layer |
| Settlement type (r35) | EU degree of urbanisation | place id | city, town or suburb, rural | of Place | Eurostat DEGURBA 2021 | static | evidence, filters | place facts | - |
| Service site (r35) | Hospital or school from national registers | GISCO id | type, levels, position | near Place (nearest distance, count within 25 km) | Eurostat GISCO | per release of the registers | access for families, retirees, clinics | place facts, app comparisons | - |
| Sale price (r35) | Median price per m² of homes sold | commune code | median, period | of Place | DGFiP DVF (France) | whole period since 2021 | affordability evidence | place facts | - |
| Country group (r30) and focus area (r36) | A frame drawn as one hex map: a group of whole countries (Balkans, Southeast Asia) or a focus area, the places of named countries inside a box in degrees (Greater New England, Pearl River Delta, Moscow-St Petersburg-Kazan, Rio to Buenos Aires) | `G-<id>` | name, members, box (focus only), note | contains Place; part of Country (one or more) | the places' own records | every build; a focus area under 50 places is not published | cross-border comparison, high-interest regions | atlas maps | regional partners |
| Map cell fill (r38) | Rule: a hex cell no place reaches but within 100 km (FILL_KM) of a place shows its NEAREST place by plain distance (Voronoi); further land is drawn as hatched ground without data; cells outside the country or in the sea are removed afterwards | — | FILL_KM | belongs to Place | the place's own record | every build | no empty slabs in sparse areas | atlas maps | — |
| Business profiles r38: luxury high street, retail park, capital- and labour-intensive manufacturing; competition, crowding, prime street | Luxury high-street location (r42): large cities only (catchment within 30 minutes at least 1.5 million), scored on city scale, footfall, transit, safety, financial-centre standing and luxury-house stores mapped in OpenStreetMap; the third-party prime-rent survey of r39 was removed for licence safety. Retail park: growth-weighted, with local competition (x.comp_s: gravity-model capture within 25 km, rival centres of 10,000+ within 10 km, UK outlet counts) and crowding (x.crowd_s). Manufacturing: capital-intensive (skills, cluster, freight, land) and labour-intensive (r42: led by `industryjobs`, the industrial workforce already at work: share of jobs in industry and the number of those jobs, so watchmaking towns such as Le Locle lead in Switzerland). Rule (owner): offer profiles where firms decide often and the engine fits, and only where the key needs work globally | `biz_shop`, `biz_bigbox`, `biz_manufacturing`, `biz_mfg_labour` | weights, must-haves, needs | rates Place | meta.json, data/x | every build | frequent site decisions | profile picker, rankings | business visitors |
| Bespoke business profile (r38) | A visitor-built profile on one of three hidden bases (office, production/logistics, shop/hospitality): every need of that kind weighted by the visitor, must-haves chosen from a fixed list with bounded values (validated in 26-business-priority.js); never listed or counted, shareable by link | `biz_custom_fit` on base `biz_bespoke_*` | weights, must | rates Place | the visitor | per visit | sites no standard profile fits | business editor | business visitors |
| Widget | An embeddable view of a Place, Ranking, Map or search | kind + parameters | kind, size, theme, heading | shows Place, Ranking or Map | the site's own data | updates with every build | distribution | copy code, preview on a partner page | links, partners |
| Map pins in a Europe, World or group view (r39) | The numbered pins show the ranks of that cross-country list (the list beside the map), never the home country's ranks; the home-country pins return when the view goes back to one country. |
| Industry evidence intake (r39) | One bounded collection run after the release (build/collect/acquisition_plan.json, plan 2026-12-14-r39): Wikidata factories and plants (position, operator, products, opening and closure dates, staff, state of use), companies with 200+ staff (head office, industry, staff), industry codes, OpenStreetMap works, luxury-house stores, international and foreign-curriculum schools and kindergartens, coworking spaces, hospitals, embassies and consulates, and the Eurofound restructuring monitor's export. One snapshot a year (snapshot_year), kept as small summary tables for trends. Used only after review; never typed by hand. |

## 2. Links that matter for decisions

- Place in Region in Country (administrative), Place near Facility (spatial, with distance), Place in Metro (functional).
- Observation at level: own place, district, region, national, modelled. The level decides how much a figure says about the
  place; the data-depth page and the fairness rule (r34) use it.
- Profile weights Measure; Score derives from Observations through Profile; Ranking orders Scores inside a scope.
- Former place superseded-by Place (time).

## 3. Missing ontology elements (gaps, by user value)

1. Time as a first-class axis: a stored history of each place's figures and scores by release (today: each build replaces
   the last). A versioned place history becomes impossible to reconstruct later and is the strongest long-term moat.
2. Outcome and feedback: whether a recommendation fitted the person's real needs ("did this match?", corrections with a
   source). Not modelled; needs a small server-side store (pending approval, no metered products).
3. Housing market object: rents and prices by place (partial in a few countries).
4. Travel-time links: routed time between places and to facilities (today straight-line distance).
5. Service objects: hospitals and schools now exist as sites with distances (r35); capacity and quality are still missing.
6. Commercial objects: partners, partner status, referral destinations, data-sharing permissions.
7. Hazard objects: flood, heat, wildfire and other climate risks by place.
8. Confidence per Score: an explicit uncertainty band instead of a single number with a thin flag.

## 4. Coverage model

Every Observation is already one of: own place (measured locally), district, region, national, modelled. The documented
classes for coverage reporting are: covered and verified (official source, own level), covered at a coarser level, imported
automatically (OSM and similar, unreviewed), curated (reviewed lists such as emblems and editorial facts), modelled
(estimate, labelled as such), unknown, not covered. `/data-depth/` publishes the first five per country.

## 4a. Decision rules added in r35

- Cost-first profile: a profile with at least a fifth of its weight on affordability. Its cost judgement is national up to
  0.85, and places in countries with a national cost score under 30 are knocked out of worldwide and continental top lists
  (they stay ranked in their country). Implemented in build/build_global_rank.js, tested in tests/audit_r35.test.cjs.
- Sector evidence (r37, owner: "there is no car plant in switzerland. why is geroldswil THE place globally to place an auto
  plant?"): sector profiles (cars, chips, aircraft, medicines, clean tech, heavy and port industry, food) take national sector
  statistics as the national part of their cluster (OICA vehicle production per resident for cars; high-technology exports for
  chips, aircraft and medicines). A country without car assembly at volume cannot lead the world automotive list. A cluster
  that is only "all industry jobs nearby" counts half its distance from the middle and is not evidence of the sector.
- Research university (r37): a member of a national or regional research-university association (AAU, U15, Russell Group,
  Group of Eight, LERU, C9, Japan's seven national universities) or a national flagship; a point on every map (layer
  "Research universities"); data/universities.json; placed at its ROR location or its city, never guessed.
- Country set (r37): 89 countries; added on 13 Dec 2026 from the owner's rule "brics, the extended golden billion, countries
  that attract much fdi, commercially interesting and interesting to map": UY CL PE EC CR PA DO, QA KW OM BH JO, KZ UZ GE AM,
  ET KE NG GH CI, IR (sanctioned: own ranking only), BD PK, ME BA.
- Evidence share (r36 build, owner: "nothing can score without at least some evidence it deserves its score"): the part of a
  profile's weight measured for the place (a national-only figure counts half). The cross-country score keeps
  0.5 + 0.5 x evidence share of its distance from 50; below 0.75 the place stays ranked but leaves the world top lists.
- Key criterion: a category with a fifth or more of a profile's weight. If the place's country measures it for at least a
  quarter of its places, a place without it cannot enter world or continental top lists.
- Country diversity in top lists: the first 20 places of a worldwide or continental list hold at most three places per
  country; further places of that country follow from place 21 and in the country's own ranking.
- Main frame of a map: land masses join the main frame, nearest first, until it holds 95% of residents; only remote parts
  become insets (build/atlas.mjs).
- Outcome check: profile x observed fact x expected direction, evaluated per country (build/outcome_checks.mjs).
- Working industrial site (r41): a Wikidata industrial record that is not dissolved, whose name is not a heritage
  description (former, old, mint, building, a year in brackets) and that names an operator, a workforce or a real product.
  Only these count as plants in the Evidence Lab, its clusters and the Atlas.
- Large employer (r41): a named, not dissolved Wikidata organisation with 200 or more staff, placed at its head office.
  Shown as its own kind; it counts toward industry clusters through its industry, never as a plant.
- Evidence layer (r41): each Evidence Lab kind (industrial sites, large employers, international schools, coworking,
  and hospitals, luxury stores and embassies once collected) is a switchable Atlas layer on country and group maps, with
  its source per record; the world map leaves them out.

## 5. Change rules

- A new object type or link is added here first, with its definition, identifier, source and decision use.
- Estimates are never shown as measured values; missing values are never filled silently.
- A change to a Profile or to the scoring logic is versioned in the engine and covered by fixture tests.

## r42 additions

| Object | Definition | Fields | Source | Used by |
|---|---|---|---|---|
| Category `industryjobs` | Industrial workforce already at work: half the industry share of jobs (x1.43, capped at 100), half the log of the number of industry jobs (25 per decade); falls back to the manufacturing cluster score | `out.industryjobs` (engine) | factorRaw secondary_jobs_balance, jobs_per_1000_residents, population | `biz_mfg_labour` |
| Lake stand-in for coast | For sun-and-coast retirees, a place more than 150 km from any sea counts the shore of a large lake, capped at 70 so a sea coast always ranks higher | `out.coast` | x.lake_km | `sun_retiree` |
| Coat-of-arms fallback | Where no reviewed coat of arms exists, the place's own outline in light grey with the Nestlyzer logo on top; it is a drawing, not a coat of arms, and is never credited as one | `slot.dataset.armsShown='fallback'` | municipal boundaries already shipped | place cards |
| Member-country mask | Atlas cells are drawn only on land of the countries in the view (Natural Earth admin-0, matched by ISO numeric code) | build/source/iso_numeric.json | Natural Earth (public domain) | build/atlas.mjs |
| Press article | One independent article about Nestlyzer: publication, domain, country, language, headline, English headline, URL, dates (published, discovered, last checked), tier 1-3, category, type, subject, sentiment (internal only), status, published flag, English synopsis written by Nestlyzer, access | build/source/press/nestlyzer.json | verified by hand at the original address | /press/coverage/ |
