# Rafie integration record

<a name="provenance"></a>

## Rafie lookup adaptation

Original code is immutable under the thesis-review archive's `skripsi-bloom-filter-main/skripsi-bloom-filter-main/code/new/`. This working directory is a labelled NetPro adaptation of `counting-bloom-filter-domain-checker.c` and `tiered-domain-checker.c`; it is not a claim that the recovered tiered file already implemented LRU or a Counting Bloom Filter.

Retained design: three polynomial/djb2 hash families, 65,536 packed 4-bit counting cells (32 KiB), tiered domain lookup and SQLite confirmation of filter positives. Matching remains exact and case-sensitive, consistent with the running Policy Server.

Adaptations: full authoritative scan without row caps; bounded real hash-indexed LRU holding both decisions and policy IDs; prepared queries; caller serialization; complete cache invalidation after policy commits; separate-connection change detection with SQLite data_version; restart reconstruction; failure fallback without trusting incomplete filters.

Counting cells saturate rather than wrap. Deletions/updates trigger a complete lazy rebuild, never decrements of saturated cells. This trades update/rebuild time for correctness. Large imports invalidate on every committed event, but only a lookup triggers rebuilding. Concurrent import/traffic performance must be measured separately.

The small preloaded tier contains at most 100 **existing database policies**, selected by ID. It is a deterministic hot set, not a threat ranking or independent hardcoded blocklist. Without risk metadata we do not claim a high-risk classifier.

The SQLite data_version guard runs on every lookup. This adds overhead and is included in comparisons. Functional correctness takes precedence over claiming faster throughput. Microbenchmarks are separate from packet/system measurements and do not reproduce the thesis's hardware/performance results.

---

<a name="variant-alignment"></a>

## Recovered variant alignment — 6 November 2026

Verified against the preserved recovered-code-20261029 archive and extracted Rafie thesis.

### Source findings

`code/new/tiered-domain-checker.c` defines BLOOM_SIZE=65536 bits and BLOOM_BYTES=BLOOM_SIZE/8: ordinary Bloom storage is 8192 bytes. Its high-risk initializer (lines 348–377) scans SELECT domain FROM policies without ORDER BY, with an overall 10,000-row cap. It adds a domain to the high-risk tier only when the scan counter is below 100 and the domain contains the case-sensitive substring phish, malware, trojan or exploit. Therefore this is a keyword heuristic over the first 100 scanned domains, not a separate curated threat dataset, nor the first 100 qualifying domains. The checking function scans that list linearly.

`code/new/counting-bloom-filter-domain-checker.c` defines BLOOM_SIZE=65536 counters and COUNTER_MAX=15, packed two four-bit counters per byte: 32768 bytes. This is a separate recovered implementation, not the bit filter used by the recovered tiered file.

Thesis abstract/extraction lines 310/350 describes Counting Bloom, 65,536 bits and LRU 20,000; table near lines 2458–2460 gives 8 KiB. Thus a single consistent final variant cannot be inferred by treating bits and counting cells as interchangeable. Preserve both actual source variants in comparison results.

### Current adaptation

Combines a 32 KiB counting filter with real LRU, full database coverage and ID-ordered first-100 preloading. The preload does not implement the recovered keyword selection. Safe full rebuild on deletion differs from incremental counter decrement. These remain labelled adaptations. The domain index has now been added and verified separately.

### Next controlled comparison

Use the recovered tiered bit-filter implementation as its own source baseline and the recovered counting-filter implementation as a separate baseline. Give both the same indexed SQLite dataset and query trace; record filter memory units, initialization caps, correctness, cache behavior and query counts alongside latency. Test fixtures should include qualifying/nonqualifying names both before and after scan position 100 to expose the source selection rule. Synthetic names are test fixtures, not a claim to reproduce a missing curated dataset.

Keep source files unchanged. Record source defects (including scan caps and actual replacement behavior) separately from the working adaptation. Do not silently replace the active counting filter with the bit variant merely to satisfy the thesis's inconsistent prose. A subsequent integration change can reproduce the recovered keyword heuristic while preserving policy IDs and complete filter coverage, but must be explicitly identified as a corrected adaptation rather than unmodified source replication.

---

<a name="domain-index-acceptance"></a>

## Domain index and packet regression — 6 November 2026

Added idx_policies_domain on policies(domain) to the active Policy Server SQLite database after a backup. EXPLAIN QUERY PLAN confirms that the exact-domain SELECT uses this index. Integrity check passes and baseline policy rows are preserved.

Initial pre-index regression (evidence/domain-index-20261106T150533Z): four phases of 20 requests passed: allow before addition, deny after addition, deny segmented ClientHello, allow after deletion. The index was then created; the script's verification incorrectly assumed domain column ordinal 1 instead of actual ordinal 2. The check was corrected to verify the column name. This assertion error did not undo the committed index.

First repeat (150608Z): the first four phases passed with the index already present. In the next deny phase, 11 requests were denied, request 12 returned HTTP 200, and the remaining 8 were not attempted. Capture retained; no kernel capture drops reported. This is a real intermittent enforcement failure, not merely missing capture evidence. The run does not establish that indexing caused it.

Final repeat (150714Z): all eight phases, 20 trials each, passed (160/160). Both blocks labelled before-index and after-index in this repeat had the index present: they verify idempotent index installation and repeated traffic behavior, not an unindexed/indexed performance comparison. All temporary rules and test helpers were cleaned up by the existing guarded workflow.

Conclusion: the domain-index alignment step is completed and indexed traffic regression passes on the final repeat. Reliable universal 100% reset blocking is not established because the failed run remains part of the evidence. No performance improvement is claimed from the four-row live database; equivalent indexed benchmarks remain pending.

---

<a name="startup-retry-fix"></a>

## Kafka startup synchronization recovery — 6 November 2026

The initial Kafka watermark query previously ran once. If Kafka was unavailable, its failure became INT64_MAX, which prevented policySyncReady from becoming true after later successful consumption.

The active candidate now represents an unknown watermark as -1, retries the query with a bounded one-second timeout in the consumption loop, and freezes the first successful replay target. Readiness stays false until that target is known and consumed. The existing cache remains lazy-built on the first lookup.

Validation on the six-VM lab:
- Normal startup reached watermark 4194, offset 4193 and readiness true.
- Kafka was stopped and Policy Server restarted. Readiness remained false and target -1 while the broker was unavailable.
- Kafka was started again. The same Policy Server process recovered readiness automatically, without another Policy Server restart.
- All four baseline policy rows were identical before and after; shadow mismatches and lookup errors remained zero.

Active binary: policyServer-startup-20261106T150154Z. Previous binary and source retained in /home/netpro/incoming/startup-retry-20261106T150154Z on Policy VM. JSON results and build log are in evidence/startup-retry-20261106T150154Z locally. This test verifies startup/replay recovery; packet-level deny–allow regression and the domain-index change remain separate pending work.
