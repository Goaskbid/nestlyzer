# Nestlyzer: category ownership and AI resilience

Owner's mandate of 12 December 2026 ("Category Dominance and AI Resilience Framework"; "be the OSINT ontology for all
things location; build a site that still has a use case in ten years and outcompetes current competition, AI and Google
conceptually"). This file translates it for Nestlyzer only; the other four sites keep their own translation in their own
repositories. It is a standing filter for every development decision (AGENTS.md points here). It does not replace AGENTS.md.

## 1. Category and long-term thesis

Category: location intelligence for people and firms deciding where to live or to locate.

What an AI assistant or a search engine will do well in ten years: describe a town, summarise public statistics, compare two
places in prose. What it will not have unless someone builds and keeps it:

1. A complete, source-traceable model of every municipality in the covered countries, with the geographic level and status of
   every figure (docs/ONTOLOGY.md).
2. A dated history of that model, release by release. Statistics offices revise and delete series; a place's state in 2026
   cannot be reconstructed in 2036 unless it was kept. Kept history is the most durable asset Nestlyzer can own.
3. Explicit, tested decision logic for named purposes (42 profiles), fair across countries with unequal data (r34), with the
   reasons and gaps shown.
4. Feedback from real use: which recommendations fitted, which figures were wrong (not built yet).
5. Distribution through partners: widgets on town-hall, agency, estate-agent and newspaper sites that keep showing live
   figures (built in r34).

Nestlyzer's answer to AI is therefore not "more pages" but "the system of record AI should cite and call": open discovery
pages, a deeper application, and structured results that could later be licensed.

## 2. Three layers

| Layer | Contents today | Rule |
|---|---|---|
| Public discovery | Place, region, country, ranking, insight, compare, maps, method, sources, data-depth pages; llms.txt | Useful and factual on its own; every figure with source and level |
| Application intelligence | The app: build-my-own weights, filters, shortlists, side-by-side comparison, Atlas, printable report | A reason to use the product, not a paywall |
| Commercial intelligence | Widgets and partner pages (free); future: bulk data licence, API for portals and site-selection firms, reports | Only with evidence of demand and the owner's approval; rankings are never sold |

Note: everything shipped to the browser can be copied. The country data files that power the app are public by design. A
future commercial layer needs server-side services (Cloudflare Worker exists; no metered products without approval).

## 3. Crawler and AI distribution policy (current state, verified in robots.txt)

- Search engines and AI search or retrieval agents: allowed (discovery and citation).
- Model-training crawlers (GPTBot, ClaudeBot, CCBot, Google-Extended, Applebot-Extended, Bytespider and others): disallowed,
  with a text-and-data-mining reservation under Art. 4(3) EU Directive 2019/790 on the legal page.
- llms.txt describes what Nestlyzer is and which pages to cite.
- robots.txt is not access control; bulk extraction of the public data files is possible and is accepted for now.

## 4. AI substitution risk by capability

| Capability | Risk | Why | Strengthen by |
|---|---|---|---|
| Place descriptions and facts | High | Public statistics, easy to restate | Keep level, period and source on every figure; add history |
| Country comparison (/compare/) | High | World Bank data is public | Link to place-level depth no general tool has |
| Rankings per profile | Medium | Method is published, data is public, but rebuilding 145k places with level-aware fairness is costly | History of ranks, uncertainty bands |
| Data-depth and fairness logic | Medium | Documented formula | Tests, versioning, yearly recalibration against outcomes |
| Region and debt maps | Medium | Reproducible from Eurostat/IMF | Daily rotation, partner embeds, time slider |
| Build-my-own decision workflow | Low to medium | Needs the whole model at once | Constraints, explanations, saved shortlists without accounts |
| Partner widgets on third-party sites | Low | Distribution and relationships | More partners, segment presets, feedback from partners |
| Kept history (not built) | Low | Cannot be reconstructed later | Start snapshots now |
| Outcome feedback (not built) | Low | Only exists where people use the product | Anonymous "did this fit?" and corrections with sources |

## 5. Scorecard (first measurement, r34)

| Dimension | Measure | Value now |
|---|---|---|
| Coverage | Places ranked, countries, measures, sources | from data/facts.json |
| Curation | Share of measures with an embedded official source | 245 of 281 measures carry status "embedded_official" |
| Data depth | Median own-place measures per place, per country | /data-depth/ |
| Fairness | Swiss share of worldwide top-20 / top-3 places | 6% / 19% (r35), was 21% / 37% |
| Ontology | Object types documented / with gaps listed | 15 documented, 8 gaps (docs/ONTOLOGY.md) |
| Decision quality | Published-ranking agreement benchmark; outcome checks | 70.0% (r35); 69 of 79 outcome checks support the scores (Evidence Lab) |
| Operations | Phone and tablet workflow checks | 504 of 504 (r35) |
| Distribution | Widget kinds, partner pages | 6 kinds, 5 segment pages; partner installs not yet measured |
| AI resilience | Share of value reproducible from public pages alone | Not measured; method proposed in task N-S6 |
| Reliability | Release gate | 70 of 70 steps |

## 6. Backlog (P0 to P3)

Fields: ID, task, user problem, objective, ontology objects, status, effort, AI risk reduced, commercial relevance, acceptance.

| ID | Pri | Task | User problem | Ontology | Status | Effort | Acceptance |
|---|---|---|---|---|---|---|---|
| N-S1 | P1 | Place history: keep each release's place figures and ranks as a compact dated snapshot and show "how this place changed" | Movers want to know the direction, not only the level | Place, Observation, Score + time | New | M | Snapshot per release under budget; place page shows change since the first snapshot; test on 10 countries |
| N-S2 | P1 | Outcome feedback without accounts: "Did this fit what you need?" and "Report a wrong figure (with source)" | Recommendations never learn | Feedback (new), Place, Profile | New; needs a server-side store and owner approval | M | Anonymous, rate-limited, no personal data; weekly aggregate; corrections reach the source review |
| N-S3 | P1 | Uncertainty band per score from data depth and coverage | A thin-data place looks as certain as a measured one | Score | Partial (thin flag) | S | Band shown on place and ranking pages; tests for thin, normal and missing data |
| N-S4 | P1 | Non-Swiss local depth: municipal income and housing for NL (CBS), FR (INSEE Filosofi), IT (ISTAT IRPEF), ES (INE ADRH), AT | Data-rich countries still look better | Observation | Blocked from this session's network; via the approved collector branch or attached files | M per country | Own-place median rises in each country; fairness benchmark not worse |
| N-S5 | P2 | Partner network: track widget installs (referrer counts only, no cookies) and publish a partner list with consent | No evidence of adoption | Widget, Partner (new) | New | S | Weekly install count; zero personal data |
| N-S6 | P2 | AI-substitution test: a fixed set of 50 location questions answered from public pages only vs with the app; record which need the app | No measure of resilience | - | New | S | Repeatable test with dated results |
| N-S7 | P2 | Structured result endpoint for one place and one profile (JSON with sources), first for partners | AI agents and portals need reliable answers, not pages | Place, Score, Source | New; server-side; approval | M | Documented, rate-limited, cached; no bulk dump |
| N-S8 | P2 | Routed travel times to the nearest centre, airport and hospital | Straight-line distance misleads in mountains and on islands | Place-Facility link | Partial | L | Only with a free routing source at scale |
| N-S9 | P3 | Hazard layer: flood and heat risk by place | Climate risk is a decision factor | Hazard (new) | New | M | Official open sources only |
| N-S10 | P3 | Housing cost by place where official rent statistics exist | Affordability is the top question | Housing (new) | Partial | M per country | Labelled by level |

First five, in order: N-S1 (history: the asset that only grows), N-S3 (honest uncertainty), N-S4 (fairness through data, not
only through formula), N-S2 (feedback loop, after approval), N-S6 (measure resilience instead of claiming it).
