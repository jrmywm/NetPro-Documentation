# Current NetPro integration status â€” 14 November 2026

This checkpoint records the lab profile used for the November deployment and reboot checks. See the [operator and deployment guide](operator-and-deployment-guide.md) for the current reference workflow and separate HTTPS demo without artificial delay.

## Active six-VM architecture

| VM | Management IP | Role |
|---|---|---|
| Policy Server | 192.168.31.31 | HTTP/TLS and QUIC inspection, policy cache, monitoring events |
| NPB | 192.168.31.33 | Mirrored-packet classification and forwarding |
| Management (Backend-VM) | 192.168.31.35 | Backend, PostgreSQL, Kafka, nginx/dashboard, Net-SNMP/Zabbix |
| Gateway | 192.168.31.37 | Local Caddy server, dedicated injection return, scoped delay |
| Virtual TAP | 192.168.31.38 | Software bridge forwards originals and mirrors copies to NPB |
| Client | 192.168.31.39 | curl and Chromium probes |

Dashboard: https://192.168.31.35:3005/ . The old separate Kafka, Frontend and Packet Generator VMs are not required for this acceptance test. The software TAP does not establish physical fail-open behavior.

## Adaptations and deployment

- Luthfi: reviewed CSV upload, validation, progress, explicit activation, durable PostgreSQL jobs and policy outbox. The recovered better-queue/10,000-row baseline is retained separately. The adapted worker uses different batch sizes; this is not an identical thesis implementation.
- Rafie: preloaded policies, LRU and Counting Bloom Filter with exact SQLite confirmation, invalidation/rebuild and retained policy IDs. The SQLite domain index is installed. Filter variant/high-risk list differences are described in the fidelity audit.
- Bintang: actual Policy Server events reach Net-SNMP and Zabbix. Missing per-domain/reporting portions are reconstructed and labelled in code and output.
- Ibrahim: recovered QUIC Initial inspection and injected CONNECTION_CLOSE are combined with HTTP/TLS in the persistent prototype. Lab results rely on an explicit scoped 15 ms server-response delay; they are not delay-free deployment evidence.

Persistent services are netpro-policy, netpro-npb and netpro-quic-lab.service. Browser reassembly/zero-SCID fixes are now permanently deployed through guarded 96-browser-quic.conf overrides on Policy Server and NPB. Both builds survived the six-VM graceful reboot. See [deployment verification](browser-quic-persistent-deployment-2026-11-14.md).

## Latest verification

On 14 November all six VMs were started from powered off. All six were reachable. Management services and protected API behavior passed, policy publication had no pending events, and cache synchronization was ready with zero errors or shadow mismatches. Both TAP mirror counters increased and fresh blocked-domain monitoring events arrived.

- Live curl allowâ€“denyâ€“allow: **18/18 passed**, covering forced HTTP/3, TLS and fallback-enabled curl.
- Initial startup Chromium/curl suite: **14/15 passed**, identifying the old build's Chromium HTTP/3 gap.
- Browser candidate repeated tests: **29/30**, then **30/30**. One early curl HTTP/3 escape is retained; its exact cause was not captured.
- After persistent promotion and all six VM reboots: browser/curl suite **30/30** and separate curl HTTP/3/TLS/fallback suite **18/18**. The browser fix is deployed; injected-close timing dependence remains an explicit limitation.
- Temporary rules were removed and original API/SQLite IDs restored. Three legacy SQLite-only policies remain preserved.
- No fresh bulk CSV import, interactive dashboard workflow, or stress benchmark was run on 14 November.

See [startup evidence](../evidence/startup-2026-11-14/RESULTS.md) and the retained [browser results](../evidence/thesis-integration/browser-persistent-20261113T214346Z/browser-results.json).

## Repository contents

- [Adapted architecture](../lab/Implementation/recovered-theses/ARCHITECTURE-ADAPTED.md)
- [Thesis fidelity audit](../lab/Implementation/recovered-theses/THESIS-FIDELITY-AUDIT-2026-10-31.md)
- [Deployment and delay findings](../lab/Implementation/thesis-stack/DELAY-ASSISTED-QUIC.md)
- `lab/Implementation/recovered-theses/`: versioned backend/frontend, Luthfi, Rafie, monitoring and supporting tests (source repository commit dbca0be).
- `lab/Implementation/thesis-stack/`: combined candidates, QUIC diagnostics, persistent installer and browser candidate builders/tests.
- `lab/Testing/` and `lab/Operations/`: test methods and operations scripts.
- `reports/Pekan-10/` and `reports/Pekan-11/`: final group and individual reports. Reports describe evidence available at their own dates; this status supersedes them for live deployment readiness.
- `evidence/deployment-browser-2026-11-07/`: actual captured terminal and browser screenshots.
- [Source manifest](integration-source-manifest-2026-11-14.json): exported file hashes. Raw captures, credentials, dependencies, VM disks, browser NetLogs and generated binaries remain local.

The lab snapshot retains the original directory relationship between Implementation and Testing. Some historical scripts still reference machine-specific source paths and pinned binaries; review their guards and configure NETPRO_LAB_PASSWORD before use. Installers and older diagnostics are not safe to rerun indiscriminately over the accepted deployment. The snapshot is an archive of the tested implementation, not a new one-command installer.

## Next step

Prepare the consolidated operator guide and independent-user demonstration, then run a combined CSV-to-enforcement regression. Continue measuring injected-close reliability; retain the early escaped request and keep the 15 ms timing condition explicit.

## Separate router enforcement experiment

Temporary gateway enforcement passed 30/30 transit HTTP/3/TLS checks with zero additional origin requests during deny and no added response delay. It was cleaned up; the persistent injection-based deployment remains unchanged. This is dedicated-IP enforcement with explicit reconciliation, not an always-running selective-domain controller. See [methods and limitations](router-enforcement-experiment-2026-11-14.md).
