# Instructions for every coding agent and development session (Nestlyzer)

This file is binding for all work in this repository. It was set by the owner on 7 December 2026 (master mandate:
complete SEO repair, data cleanup and permanent anti-regression). Do not weaken or remove any rule here without the
owner's explicit approval. If a task seems to conflict with a rule, stop and ask.

Website: **Nestlyzer**, production domain **https://nestlyzer.com** (repository Goaskbid/nestlyzer).

## 1. Standing operating rules
- Never push to GitHub from a session; releases are published by the owner (see `docs/DEPLOY.md`). Never change the
  domain or the repository's visibility without the owner's approval. Never deploy automatically.
- No API keys and never a GitHub token in browser code.
- GitHub Actions only build, test and deploy; no crawling workflows; no schedule more often than every 6 hours.
- Site budget: 850 MB public output (GitHub limit 1 GB), publication headroom at least 40 MB, no file of 20 MiB or more.
- No metered Cloudflare products without approval.
- Place level only: no checks on private individuals.
- English only on the site. Never remove or narrow a feature without saying so in the release report.

## 2. Cleanliness (never expose)
Development panels, test interfaces, internal settings, debug output, placeholder links (`href="#"`, empty, `javascript:`),
unresolved or empty template values (`undefined`, `NaN`, `null`, `{x}`, "sunset at ."), internal source identifiers
(`internal:`, file paths, raw dataset codes as link targets), stale build labels, contradictory counts, broken images,
misleading claims, future dates, and empty or meaningless generated pages.

Fix every defect at its source (shared component, template, generator, configuration or data model), never page by page.

## 3. One source of truth for public figures
- Every public count comes from `FACTS` in `build/build_site.mjs`, published as `data/facts.json`
  (places, countries, household and business profiles, former municipalities, measures, sources, per-country units).
- Profile counts are the profiles a visitor can pick: `config.order` (households) and `config.bizOrder` (business sites).
  Merged (dormant) profiles are never counted.
- "Places" are current, ranked places. Former municipalities (`sup`/`superseded`) are kept only for old links and are
  never counted or listed as places. Other scopes (for example the atlas's mapped places) must be labelled as such.
- Never type a number into a template or content file; use a placeholder filled from `FACTS`.
- If a figure is unknown or unverified, do not publish it.

## 4. Before every release (all mandatory)
1. `bash tests/release_gate.sh` with `NZ_PREVIOUS_LIVE` set: every step must pass. It includes
   `tests/site_integrity.py` (see `docs/ANTI-REGRESSION.md`) and `tests/test_release_label.py`. `build/public.mjs` also runs
   `tests/site_integrity.py`, so the publishing workflow stops before publishing a site that fails it.
2. Investigate every failure; never mark a failing check as expected without the owner's approval.
3. Update `build/release_tag.txt` to the new release tag.
4. Add a dated entry to `CHANGELOG.md`.
5. Preserve established URLs (see `docs/SEO-STANDARD.md`).

## 5. After every deployment
Run `python3 tests/live_verify.py https://nestlyzer.com "release <tag>"` against the live site (from the release session,
or as a `verify-live` job if the owner adds it to the workflow). A release is only
"live-verified" when that job (or the same script run by hand) passes for the deployed version. Never report a local
build as proof of production success. If live verification fails: repair or roll back.

## 6. Every new defect gets a regression test
Add the check to `tests/site_integrity.py` (built output) or to a `tests/*.test.cjs` suite (source), wherever feasible.

Strategy filter (owner, 12 December 2026): every substantial change is checked against `docs/CATEGORY_STRATEGY.md`, and
every new object type, link or decision rule is recorded first in `docs/ONTOLOGY.md`.

See also: `docs/SEO-STANDARD.md`, `docs/ANTI-REGRESSION.md`, `CHANGELOG.md`, `docs/DEPLOY.md`.
