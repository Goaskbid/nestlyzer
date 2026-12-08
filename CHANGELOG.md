# Changelog

Dated record of every release from 2.15.30-r30 on (required by AGENTS.md). Earlier history: `docs/CHANGELOG.md` and the
release reports in `docs/`.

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
