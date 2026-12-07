# Nestlyzer SEO standard

Binding for every change (owner master mandate, 7 December 2026). Enforced by `tests/site_integrity.py`,
`build/validate_seo.py` (strict crawl) and `tests/test_seo_visibility.py` in the release gate, and by
`tests/live_verify.py` after deployment.

## URLs
- One stable URL per page: `https://nestlyzer.com/...` with a trailing slash. Established URLs are never changed; if a page
  must move, the old address keeps working (redirect or a page that leads on).
- The interactive app lives under `/#/explore?...`. App links are never the main link of an indexable list entry: a
  ranked place links its static page; where a place has no static page, its name is plain text with a separate link
  "open on the map" (`rel="nofollow"`).
- Short place records without a page of their own: no page is written, no page or list links them, and an old
  `/places/<cc>/<id>/` address opens the place in the app (404 page script).

## Indexing
- Every indexable page: HTTP 200, `<link rel="canonical">` to itself, no `noindex`, `lang="en"`, a unique `<title>`,
  a unique meta description, exactly one `<h1>`, server-rendered main content (no JavaScript needed to read it).
- The sitemap index `/sitemap.xml` lists only canonical, indexable pages, each once. The home page and the key static
  pages (`/`, `/best/`, `/business/`, `/rankings/`, `/world/`, `/method/`, `/facts/`, `/press/`, `/about/`, `/sources/`,
  `/insights/`, `/atlas/`, `/capabilities/`, `/places/`) are always in it.
- `lastmod` changes only when the page's own words change.
- `robots.txt` names the sitemap index, never blocks a sitemap URL, CSS, JavaScript, images or data files.
  Search engines and AI search crawlers (OAI-SearchBot, PerplexityBot) are allowed; AI-training crawlers are refused by
  the owner's decision. Do not claim AI crawler access beyond what `robots.txt` says.

## Content
- Household location choice (`/best/`) and business location intelligence (`/business/`) are separate landing pages,
  both in the main navigation and linked from `/rankings/`.
- `/facts/` is the factual reference page: what Nestlyzer does, whom it serves, coverage, sources, method and its
  version, last meaningful update, how to cite, validation. All figures come from `data/facts.json`.
- No word-count or link-count quotas; pages must be useful. No two indexable pages with the same main text.
- No invented facts, competitor claims or validation scores. Comparison pages only with dated, verifiable sources;
  untested features are marked "Not verified".

## Structured data
Only what the visible page states: `Organization` (one `@id`: `https://nestlyzer.com/#org`), `WebSite`, `WebApplication`
(home; free, real feature list), `BreadcrumbList`, `Dataset` (rankings and downloads with real licence and source).
Every JSON-LD block must parse and contain no empty, null or `undefined` values; `dateModified` only when true.

## Team and contact
Operator and founder: Torsten Sauter, Meilen, Switzerland (as stated in the imprint). Do not invent staff, credentials,
addresses or organisations.
