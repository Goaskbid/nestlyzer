# Changelog

Dated record of every release from 2.15.30-r30 on (required by AGENTS.md). Earlier history: `docs/CHANGELOG.md` and the
release reports in `docs/`.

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
