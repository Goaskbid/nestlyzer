#!/usr/bin/env bash
# 2.15.30-r11: the Cloudflare copy, tested on Cloudflare's own runtime (wrangler dev) with the real packed site.
# Needs _site built. Checks: pack within limits, Worker byte-identical, both configs pass wrangler's dry run,
# and live probes (home, sitemap, robots, TDM file, place pages, 404s, slash redirect, headers).
#   bash tests/cloudflare_deploy_check.sh
set -u; cd "$(dirname "$0")/.."; W="npx --yes wrangler@4.151.3"; P=8788; B=http://127.0.0.1:$P; fail=0
trap 'pkill -f "wrangler.* dev --config" 2>/dev/null; pkill -f workerd 2>/dev/null' EXIT
ok(){ echo "ok   $1"; }; no(){ echo "FAIL $1"; fail=1; }
node cloudflare/pack.mjs _site cf_site > /tmp/cfp.log 2>&1 && grep -q '"limit_ok":true' /tmp/cfp.log && ok "pack: $(cat /tmp/cfp.log)" || no "pack"
node cloudflare/test-worker.mjs _site cf_site > /tmp/cft.log 2>&1 && ok "worker byte-identical: $(cat /tmp/cft.log)" || no "worker: $(cat /tmp/cft.log)"
for c in wrangler.jsonc wrangler.live.jsonc; do $W deploy --dry-run --outdir /tmp/wdry --config cloudflare/$c > /tmp/cfd.log 2>&1 && ok "dry run $c" || no "dry run $c: $(tail -3 /tmp/cfd.log)"; done
grep -q '"pattern": "nestlyzer.com", "custom_domain": true' cloudflare/wrangler.live.jsonc && ! grep -q routes cloudflare/wrangler.jsonc && ok "domain only in the live config" || no "domain config"
$W dev --config cloudflare/wrangler.jsonc --port $P --ip 127.0.0.1 > /tmp/wdev.log 2>&1 & DP=$!
for i in $(seq 1 80); do curl -s -o /dev/null $B/VERSION.txt && break; sleep 3; done
s(){ curl -s -o /dev/null -w '%{http_code}' "$B$1"; }
for p in / /VERSION.txt /sitemap.xml /robots.txt /.well-known/tdmrep.json /rankings/ /insights/dutch-business-base-by-municipality/ $(cd _site && find places -mindepth 2 -maxdepth 3 -name index.html | sed 's|/index.html$||' | sort | awk 'NR % 400 == 1' | sed 's|^|/|; s|$|/|'); do [ "$(s $p)" = 200 ] && ok "200 $p" || no "$(s $p) $p"; done
for p in /places/zz/1/ /places/fr/99999x/ /.env /app.js.map /build/seo_expand.mjs; do [ "$(s $p)" = 404 ] && ok "404 $p" || no "$(s $p) $p (must be 404)"; done
[ "$(s /places/fr/50457)" = 301 ] && ok "301 place page without slash" || no "slash redirect"
# r30: short records are no longer pages; a directory page stands in for the old record page
for p in places/de/page/2 about insights/cost-of-living-malaysian-states; do curl -s $B/$p/ | cmp -s - _site/$p/index.html && ok "identical /$p/" || no "differs /$p/"; done
curl -sI $B/sw.js | grep -qi 'cache-control: no-cache' && ok "sw.js never cached (latest release loads)" || no "sw.js cache header"
curl -sI $B/ | grep -qi 'strict-transport-security' && ok "security headers" || no "security headers"
kill $DP 2>/dev/null; pkill -f "wrangler.* dev --config" 2>/dev/null; pkill -f workerd 2>/dev/null; rm -rf cf_site
# r38 (owner: "make ready for cloudflare migration", free plan): the site split into assets-only Workers under 20,000 files each
node cloudflare/split.mjs _site cf_split > /tmp/cfs.log 2>&1 && grep -q '"limit_ok":true' /tmp/cfs.log && ok "free split: $(cat /tmp/cfs.log)" || no "free split: $(cat /tmp/cfs.log)"
node cloudflare/test-split.mjs _site cf_split > /tmp/cfst.log 2>&1 && ok "$(tail -1 /tmp/cfst.log)" || no "$(cat /tmp/cfst.log | head -5)"
for w in nestlyzer nestlyzer-rankings nestlyzer-places; do $W deploy --dry-run --outdir /tmp/wdry --config cf_split/$w.jsonc > /tmp/cfd.log 2>&1 && ok "dry run free $w" || no "dry run free $w: $(tail -3 /tmp/cfd.log)"; done
Q=8791; for w in nestlyzer-rankings nestlyzer-places nestlyzer; do Q=$((Q+1)); B2=http://127.0.0.1:$Q
  $W dev --config cf_split/$w.jsonc --port $Q --ip 127.0.0.1 > /tmp/wdev_$w.log 2>&1 & DQ=$!
  for i in $(seq 1 80); do curl -s -o /dev/null $B2/404.html && break; sleep 3; done
  case $w in nestlyzer-rankings) pg=rankings/households/de/young-family;; nestlyzer-places) pg=switzerland/zurich/meilen;; *) pg=insights;; esac
  curl -s $B2/$pg/ | cmp -s - _site/$pg/index.html && ok "free $w: identical /$pg/" || no "free $w: /$pg/ differs"
  [ "$(curl -s -o /dev/null -w '%{http_code}' $B2/$pg)" = 307 -o "$(curl -s -o /dev/null -w '%{http_code}' $B2/$pg)" = 301 -o "$(curl -s -o /dev/null -w '%{http_code}' $B2/$pg)" = 308 ] && ok "free $w: redirect without slash" || no "free $w: no slash redirect ($(curl -s -o /dev/null -w '%{http_code}' $B2/$pg))"
  [ "$(curl -s -o /dev/null -w '%{http_code}' $B2/no-such-page-x/)" = 404 ] && ok "free $w: 404" || no "free $w: 404"
  curl -sI $B2/$pg/ | grep -qi 'strict-transport-security' && ok "free $w: security headers" || no "free $w: security headers"
  curl -sI $B2/$pg/ | grep -qi "x-robots-tag: noindex" && ok "free $w: preview copy noindex" || no "free $w: preview copy not noindex"
  kill $DQ 2>/dev/null; sleep 2; done
pkill -f "wrangler.* dev --config" 2>/dev/null; pkill -f workerd 2>/dev/null; sleep 2; rm -rf cf_split
echo "CLOUDFLARE DEPLOY TEST: $([ $fail = 0 ] && echo PASS || echo FAIL)"; exit $fail
