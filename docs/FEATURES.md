# Nestlyzer feature register

Kept current with every release (owner brief of 9 December 2026, deliverable 8). Status: **working** (tested in the
release gate), **partial** (works, known limits), **planned**. "Gate" names the test that guards the feature.

| Feature | Status | Where | Data | Gate / test | Known limits |
|---|---|---|---|---|---|
| Place search and ranking app (26 household, 16 business profiles) | working | `src/js/*`, `src/engine.js` | `data/c`, `data/x`, `data/meta.json` | regress, test_mobile_journey | Scores are country-relative |
| Static place pages (16,000+ places) with story, scorecard, climate months, sources | working | `build/build_site.mjs`, `build/voice_place.mjs` | place records, WorldClim 2.1, Wikidata | site_integrity, test_seo | Smaller places only in the app |
| Country, region and metro pages with portraits and region maps | working | `build/build_site.mjs`, `build/voice.mjs`, `build/region_maps.mjs` | records, Eurostat NUTS | site_integrity, audit_r32, audit_r34 | Region maps only where NUTS districts exist (36 countries) |
| Ranking pages (country by profile, worldwide, continents, country groups) | working | `build/seo_expand.mjs`, `build/build_global_rank.js` | records, `data/national.json` | test_rankings_layout, world_benchmark | Business lists are top 10 per country |
| Fair cross-country scoring (same tail for every country, depth floor) | working (r34) | `build/build_global_rank.js` | as above | audit_r34 | Germany now leads more lists (many municipalities, deep data) |
| Data depth per country (own, district, region, national, modelled) | working (r34) | `/data-depth/`, country pages | `factorLevel`, `factorEst` of records | audit_r34 | Median over a sample of up to 600 places |
| Compare countries (side by side, moving bubbles 1990 to latest, sortable table) | working (r34) | `/compare/`, `src/compare/compare.js` | World Bank WDI (CC BY 4.0) | audit_r34 | National figures only; values carried at most four years |
| Europe in maps, world debt map, map of the day | working (r34) | `/maps/`, home page | Eurostat regional figures, IMF WEO | audit_r34 | No open district data on household over-indebtedness |
| Atlas explorer (hex maps of countries, groups, world) | working | `src/atlas-explorer/*`, `build/atlas.mjs` | records, OSM-derived, Natural Earth | atlas_published, audit_r30-r33 | Terrain from sparse data in some countries |
| Insights chapters, chart of the day | working | `build/insights*.mjs` | WDI, Eurostat, national statistics | audit_r31, audit_r32 | |
| Partner widgets: place, climate, compare, best, search, map | working (r34) | `/embed/`, `/partners/*`, `src/embed/*` | `data/embed/*.json` | audit_r34, site_integrity (W checks) | Fixed heights; no auto-resize script |
| One-click "Add this to your website" on static pages and in the app | working | `src/top/top.js`, `src/js/40-place.js` | as widgets | audit_r31, audit_r32 | |
| Validation and evidence (independent evidence, observed reality per profile) | partial | `/validation/`, Evidence Lab | evidence files, Wikidata, Wikipedia, Eurostat | audit_r34 | Observed checks are context, not calibration |
| Copyright notices, terms for widgets and data reuse | working | page head, `/legal/` | | site_integrity (IP) | |
| Public contact info@nestlyzer.com | working (r34) | legal, footer, reports, JSON-LD | | site_integrity (C) | |
