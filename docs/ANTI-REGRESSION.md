# Nestlyzer anti-regression suite

Binding (owner master mandate, 7 December 2026). Every item runs in `bash tests/release_gate.sh`; a release may not be
published if any step fails. The integrity gate also runs inside `build/public.mjs`, so the publishing workflow cannot publish a failing
site. LIVE = `tests/live_verify.py` against https://nestlyzer.com after every deployment. Every newly found defect gets a check here wherever technically feasible.

| # | Requirement | Where it is tested |
|---|---|---|
| 1 | Successful production build | gate `build`, `public`; workflow "Build the website" |
| 2 | All known URL patterns | gate `strict_crawl` (build/validate_seo.py), `smoke_site`, `cloudflare_deploy` (404s, slash redirect) |
| 3 | HTTP response status | gate `cloudflare_deploy` (Worker runtime), `livesim`; LIVE `tests/live_verify.py` |
| 4 | Internal link validity | gate `strict_crawl` (every internal target), `integrity` N4 (links and assets) |
| 5 | Canonical correctness | gate `integrity` N5 (every sitemap URL is its own canonical); LIVE |
| 6 | Robots directives | gate `integrity` N6 (no sitemap URL, CSS, JS or data blocked); LIVE |
| 7 | Sitemap consistency | gate `integrity` N5/N7/N16, `strict_crawl`; `build/public.mjs` (workflow); LIVE |
| 8 | Metadata uniqueness | gate `integrity` N8 (titles, descriptions), `seovis` |
| 9 | H1 and main content | gate `integrity` N9 (one H1, server-rendered main content) |
| 10 | Server-rendered content | gate `integrity` N9, `seovis` (rankings in the HTML without script) |
| 11 | Structured-data validity | gate `integrity` N11 (every JSON-LD parses, no empty/null/undefined) |
| 12 | Public count consistency | gate `integrity` N12 and F (every page against `data/facts.json`); LIVE (home page against facts.json) |
| 13 | Missing and empty template values | gate `integrity` N13; source: `build/voice.mjs`, `build/voice_place.mjs`, `src/js/45-story.js` drop a sentence with any empty value |
| 14 | Placeholder text and links | gate `integrity` N14 |
| 15 | Developer panel exposure, internal identifiers | gate `integrity` N15, A4 (every source and measure links a real web address) |
| 16 | Duplicate URL detection | gate `integrity` N16, A8 (no two pages with the same main text), `strict_crawl` |
| 17 | Image and asset integrity | gate `integrity` N17 (file exists, alt text), N4 |
| 18 | Mobile layout | gate `phones` (6 devices x 8 pages), `test_mobile_journey` |
| 19 | Existing application functionality | gate `test_v2*`, `regress`, `explorer_*`, `test_world`, `test_compare_upgrade`, `test_evidence_ui`, node suites |
| 20 | Performance on representative pages | gate `phones` timings, `explorer_live` (Atlas ready times) |
| - | No stale build label | gate `release_label` (VERSION.txt names the release; newer than live) |
| - | No future dates | gate `integrity` I (change history) |
| - | Source-level rules for this mandate | `tests/audit_r30.test.cjs`, `tests/audit_r31.test.cjs` (node suites) |

## Known defect classes and their checks
- Profile counts (30 + 35 claimed, 26 + 16 listed): N12 profile counts; source `PROFN()` reads `config.order` / `config.bizOrder`.
- Swiss municipalities 2,110 vs 2,172: N12 Swiss count; `FACTS.countries_detail.CH`; former municipalities excluded everywhere.
- 145,532 vs 145,449 vs 147,063 places: N12 places; records page excludes former municipalities; atlas says "mapped places".
- App links as ranking entries: A3.
- `internal:source-code` as a source link: A4.
- "sunset at .": N13 and the strict template fillers.
- `href="#"` flags and placeholders: N14.
- Release label stuck at r23: `release_label`.
