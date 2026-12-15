#!/bin/bash
# r16 (audit NZ-AUD-19): ONE release gate for Nestlyzer. Builds the production artifact, runs every shipped suite plus the
# audit regressions and fault probes against it, and writes a receipt tied to the source and artifact hashes.
#   bash tests/release_gate.sh            (about 90 minutes; exit code 0 only if every step passed)
# Live checks that need the deployed site (Google traffic after consent, real-browser field speed, Search Console) are
# outside this gate and listed in the receipt as external.
cd "$(dirname "$0")/.." || exit 2
export NODE_OPTIONS=--max-old-space-size=5632
LOG=${NZ_GATE_LOG:-/tmp/nz-gate}; mkdir -p "$LOG"; : > "$LOG/results.txt"
SRC_START=$(python3 tests/source_hash.py .)   # r20 (NZ10-11): the same fingerprint the packer checks on the archive
# r19 (audit NZ9-04): a step passes only if it exits 0 AND its log reports no failed assertion (tests/gate_verdict.py).
# A failed build or publication step stops the gate.
step(){ n=$1; shift; s=$(date +%s); timeout 2400 "$@" > "$LOG/$n.log" 2>&1; rc=$?; v=$(python3 tests/gate_verdict.py $rc "$LOG/$n.log"); r=${v%% *}; a=${v#* }; echo "$r $n ($(( $(date +%s)-s ))s) [assertions ${a/ / of }] :: $(tail -1 "$LOG/$n.log" | cut -c1-160)" | tee -a "$LOG/results.txt"; }
need(){ grep -q "^FAIL $1 " "$LOG/results.txt" && { echo "FAIL gate stopped: $1 failed, later steps would test a broken artifact" | tee -a "$LOG/results.txt"; GATE_STOP=1; }; }
# 0. the gate checks itself: injected failed assertions that exit 0 must be caught
step gate_selftest python3 tests/gate_verdict.py --selftest

# 1. production build
step build node build/build_site.mjs
step public node build/public.mjs _site
step standalone_split env NZ_SPLIT=1 node build/standalone.mjs
step standalone_live env NZ_SINGLE_LIVE=1 node build/standalone.mjs
for k in build public standalone_split standalone_live; do need $k; done
if [ -n "$GATE_STOP" ]; then echo 'RELEASE GATE: FAIL (build stopped)'; exit 1; fi
# 2. unit suites, audit regressions and fault probes
step npm npm test
step node_suites bash -c 'node --test tests/*.test.cjs tests/*.test.mjs tests/evidence_retry/context_labels.test.cjs tests/evidence_retry/static_assets.test.mjs build/test_seo.mjs'
step worker_faults node cloudflare/test-worker-faults.mjs
# 3. browser and artifact suites (local server on port 8787 mimics GitHub Pages)
(node tests/serve.mjs . 8787 > "$LOG/serve.log" 2>&1 &) ; sleep 2
for t in test_v28 split_test test_v27 test_v26 test_v25 test_v29 test_v210 test_v2103 test_v211 regress test_flat test_v2122 test_v2124 test_v213 test_v2133 test_mobile_journey test_world test_compare_upgrade data_use_trace world_benchmark test_arms test_evidence_ui test_everyday_prices test_politics test_map_picker test_context_2026_11_18 test_thumb_steps test_quick_wins test_r8_data test_r11_data test_rankings_layout test_ip_protection test_intermodal test_keep_published test_r13_arms test_r14_records boom_audit test_emblem_trail test_intake_r20; do step "$t" python3 "tests/$t.py"; done
step explorer_data node tests/atlas_explorer/data-contracts.cjs .
step explorer_live python3 tests/atlas_explorer/browser-live.py --base-url http://localhost:8787 --out /tmp/nz-explorer-live.json
step explorer_nzx bash -c 'NODE_PATH=$(npm root -g) node tests/atlas_explorer/nzx_behaviour.cjs http://localhost:8787'
step phones bash -c 'NODE_PATH=$(npm root -g) node tests/phones.cjs http://localhost:8787'
step smoke_repo python3 tests/smoke.py .
step smoke_site python3 tests/smoke.py _site
step voice python3 tests/test_r15_voice.py _site
step city_maps python3 tests/test_city_maps.py _site
step r19_audit python3 tests/test_r19_audit.py _site
step seovis python3 tests/test_seo_visibility.py _site
step integrity python3 tests/site_integrity.py _site   # owner master mandate 7 Dec 2026: docs/ANTI-REGRESSION.md
step release_label python3 tests/test_release_label.py "${NZ_PREVIOUS_LIVE:-}"
step atlas_published node tests/atlas_published.cjs _site   # r32: every Atlas map opens from the published files (r31 broke Benelux live)
step atlas_clicks node tests/atlas_clicks.cjs _site   # r41 (owner: "caucasus hex map cant be clicked"): every Atlas map, desktop and phone, opens a filled card on tap
step swupgrade python3 tests/test_sw_upgrade.py _site tests/fixtures/sw_2.15.30_r5.js
step profiles node tests/profile_audit.js
step sanity node tests/profile_sanity.js
step evidence node tests/evidence_audit.js
step cloudflare_pack bash -c 'node cloudflare/pack.mjs _site /tmp/nz_cf_site && node cloudflare/test-worker.mjs _site /tmp/nz_cf_site'
step cloudflare_deploy bash tests/cloudflare_deploy_check.sh
step links python3 tests/test_release_links.py
step brief_lint python3 tests/test_brief_lint.py _site
step strict_crawl python3 build/validate_seo.py --site _site --registry .cache/seo/registry.json --report "$LOG/strict-crawl.json" --max-bytes 850000000
if [ -d "${NZ_PREVIOUS_LIVE:-/nonexistent}" ]; then step livesim python3 tests/livesim.py "$NZ_PREVIOUS_LIVE" dist/site; else echo "SKIP livesim :: needs NZ_PREVIOUS_LIVE (a checkout of the live repository)" | tee -a "$LOG/results.txt"; fi
pkill -f "[s]erve.mjs . 8787"
SRC_HASH=$(python3 tests/source_hash.py .)   # after the build: this is the source tree that gets packed
ART_HASH=$(cd _site && find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -c1-16)
PASS=$(grep -c '^PASS' "$LOG/results.txt"); FAIL=$(grep -c '^FAIL' "$LOG/results.txt")
SRC_START=$SRC_START python3 - "$LOG" "$SRC_HASH" "$ART_HASH" "$PASS" "$FAIL" <<'PY'
import json, sys, os, datetime
log, src, art, p, f = sys.argv[1:6]
rows = [l.rstrip('\n') for l in open(os.path.join(log, 'results.txt'))]
rec = {'command': 'bash tests/release_gate.sh', 'when': datetime.datetime.utcnow().isoformat() + 'Z', 'source_hash': src, 'artifact_hash': art,
       'source_hash_before_build': os.environ.get('SRC_START', ''), 'source_hash_rule': 'tests/source_hash.py (same rule as the packer)',
       'passed': int(p), 'failed': int(f), 'steps': rows,
       'assertions': (lambda xs: {'passed': sum(x[0] for x in xs), 'total': sum(x[1] for x in xs), 'failed': sum(x[1] - x[0] for x in xs)})([tuple(map(int, m)) for m in __import__('re').findall(r'\[assertions (\d+) of (\d+)\]', '\n'.join(rows))]),
       'skipped': [r for r in rows if r.startswith('SKIP')],
       'external_checks': ['Google requests after consent withdrawal on the live domain', 'field Core Web Vitals', 'Search Console indexing',
                           'Cloudflare cutover responses (after the switch)']}
os.makedirs('docs/audit', exist_ok=True); json.dump(rec, open('docs/audit/release_gate_receipt.json', 'w'), indent=1)
print('RELEASE GATE:', 'PASS' if int(f) == 0 else 'FAIL', f'({p} passed, {f} failed, source {src}, artifact {art})')
PY
[ "$FAIL" = 0 ]
