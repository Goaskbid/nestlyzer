# Publishing Nestlyzer (current path, 2.15.30-r19 and later)

The old 2.4.1 two-zip guide is archived in `docs/archive/DEPLOY_2.4.1_incident.md` and no longer applies.

## What is released
- Repository `Goaskbid/nestlyzer`, branch `main`, production host GitHub Pages at https://nestlyzer.com (CNAME in the repository).
- One file per release: `nestlyzer-release-2.15.30.zip` (the source tree plus `RELEASE.json`, which lists every file).
  The public website is NOT in the zip: GitHub builds it from the source into `_site/` (about 849 MB of the 850 MB
  budget; GitHub's own Pages limit is 1 GB, and no file may be 20 MB or larger).

## Before release (done by the developer, not the owner)
1. `bash tests/release_gate.sh` (about 90 minutes). It builds `_site/`, runs every suite, the audit regressions and the
   fault probes. A step passes only if its process exits 0 and its log reports no failed assertion; the gate checks
   that rule on itself first. It writes `docs/audit/release_gate_receipt.json` with the source hash, the artifact hash
   of `_site/`, the assertion counts and the steps, and `docs/audit/publication_size.json` with bytes per directory.
2. The zip is packed from the same source and replayed in a clean checkout of the live repository (fresh `npm ci`,
   `npm test`, full build, smoke test).
3. `build/release_tag.txt` holds the release tag (for example `v2.15.30-r19`); the build writes it into `VERSION.txt`.

## Release (the owner's one action)
Open `https://github.com/Goaskbid/nestlyzer/releases/new?tag=<release tag>`, attach `nestlyzer-release-2.15.30.zip`,
press **Publish release**.

GitHub then runs, without further input:
1. **nz-release-v2.yml**: downloads the zip, checks that every file in `RELEASE.json` is present and that the version
   matches, checks the GitHub limits, replaces the repository contents (except `.git` and `.github`) and commits
   "Nestlyzer 2.15.30: from release <tag>"; then starts the site build for exactly that commit.
2. **site.yml**: builds `_site/`, tests it and publishes it to GitHub Pages (about 15 minutes after the release).
3. **nz-collect-once.yml**: only if the release carries a new `build/collect/acquisition_plan.json`, downloads the listed
   official files once to a separate `data-intake-<hash>` branch (not part of the website).

## Check that it is live
`https://nestlyzer.com/VERSION.txt` shows `Nestlyzer 2.15.30`, `release <tag>` and the build time. The service worker
cache name (`nz-2.15.30-<hash>` in `/sw.js`) changes with every build, so returning visitors get the new version.

## Rollback
The cleanup workflow keeps the zips of the newest three releases. To roll back, publish a new release with the tag
`<previous tag>-rollback` and attach the previous release's zip (download it from that release's page). The same
workflows rebuild and publish it; `VERSION.txt` then names the previous tag.

## Cloudflare (prepared, not live)
`cloudflare/` holds everything for the move; the host stays GitHub Pages until the owner approves the switch. Nothing in
this guide changes DNS by itself, and GitHub Pages keeps publishing every release whatever happens on Cloudflare.

**Plan: Cloudflare Free (r38, owner: free where it suffices).** A Worker version on the Free plan holds at most 20,000
static files; the site has about 33,000. `cloudflare/split.mjs` splits the published site by URL path into three
assets-only Workers (`cloudflare/split.json`): `nestlyzer-rankings` (/rankings/), `nestlyzer-places` (/places/ and the
five largest country trees) and `nestlyzer` (everything else), each kept under 18,000 files. No Worker script runs, so
there is no request quota, no CPU limit and no bill; Cloudflare serves the files directly. Every file keeps its URL and its
bytes. `cloudflare/test-split.mjs` proves that each file sits in the Worker its route sends it to, and
`tests/cloudflare_deploy_check.sh` (a step of the release gate) runs all three on Cloudflare's own runtime: identical
pages, slash redirects, 404s and security headers. If the site outgrows the split, add a prefix to `split.json`; the
paid single-Worker variant (`pack.mjs`, `worker.js`) stays ready behind the repository variable `NZ_CLOUDFLARE_PLAN = paid`.

**The switch, when approved (in this order):**
1. Cloudflare: create a free account, "Add a domain" nestlyzer.com, Free plan, keep the imported DNS records.
2. At the domain registrar: replace the two nameservers with the two Cloudflare shows (the only DNS change).
3. Cloudflare: create an API token from the template "Edit Cloudflare Workers"; note the account ID.
4. GitHub (repository settings, Secrets and variables, Actions): secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`; add `cloudflare/nz-cloudflare.yml` as `.github/workflows/nz-cloudflare.yml`.
   The next release then also deploys to the three workers.dev addresses for checking.
5. When the workers.dev copies check out: set the nestlyzer.com DNS records to Proxied (orange cloud) and the repository
   variable `NZ_CLOUDFLARE_DOMAIN = on`. The next release adds the nestlyzer.com routes (the Workers answer in front of the
   GitHub Pages records); GitHub Pages stays as the fallback until the owner retires it.

**Protection after the switch (Cloudflare dashboard, all free; r38 IP audit, 14 Dec 2026).** Nestlyzer has no origin
server: the files sit in the Workers, so there is no server address to hide. The only ways around Cloudflare are the
workers.dev copies and the GitHub Pages copy; the first is closed by the live build, the second by the last step here.
1. SSL/TLS: Full (strict); Edge Certificates: Always Use HTTPS on; DNS: DNSSEC on (then add the DS record at the registrar).
2. `www.nestlyzer.com`: a proxied record plus one Redirect Rule `www.nestlyzer.com/*` to `https://nestlyzer.com/${1}` (301).
3. Security: Block AI training bots (matches the TDM reservation the site already declares); leave Bot Fight Mode off
   (it can challenge partner embeds and uptime checks). Search engine crawlers stay allowed.
4. Rate limiting (the Free plan's one rule): path starts with `/data/`, more than 300 requests in 10 seconds from one IP,
   block for 10 seconds. A visitor's browser needs far fewer; scrapers that pull every data file are slowed down.
5. Leave off anything that rewrites pages (Email Obfuscation, Rocket Loader, HTML minification): the files are already
   minified, and rewriting would break the service worker's checks and the embeds.
6. API token: the "Edit Cloudflare Workers" template, this account only, stored only as the GitHub secret.
7. After a week without problems on Cloudflare: remove the custom domain under GitHub, Settings, Pages (or make the
   repository private, which switches Pages off on GitHub Free). Until then GitHub Pages is the fallback, and its copy
   (on GitHub's shared addresses) shows exactly the same public files.

What stays public by design: every page, the data files the app reads (place measures, rankings, embeds, CSV downloads)
and the browser scoring engine with its weights (live re-ranking and custom weights run in the visitor's browser; it is
minified and carries the copyright notice, but browser code can always be read). Build scripts, collection files,
audit worksheets, tests and docs never reach the published site (`build/public.mjs` copies an allowlist).
