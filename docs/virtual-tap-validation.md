# Virtual TAP setup and passive validation

<a name="virtual-tap-setup-2026-10-03"></a>

## Virtual TAP setup — 3 October 2026

An isolated Ubuntu 24.04 VM, `netpro-virtual-tap`, is configured as a software mirror bridge. This is a virtual capture-path prototype, not a physical TAP or fail-open appliance: powering off the VM interrupts the bridge datapath.

| Interface | Role | Verified state |
| --- | --- | --- |
| `ens33` | NAT management | `192.168.31.38/24`, gateway/DNS `192.168.31.2`; fresh SSH connection verified |
| `ens34`, `ens35` | Bridge ports | Attached to `br-tap`; bridge up, STP enabled |
| `ens36` | Monitoring | Up, no carrier, no IP addresses; incoming monitor-port traffic is dropped, while mirrored copies egress here |

The mirror service is enabled and active; start/stop replay passed without taking `br-tap` down. Netplan generation and both helper syntax checks passed. DNS resolution and gateway ping passed. An isolated network-namespace smoke test passed with mirroring on, off, then restored: endpoint pings succeeded in all phases, with four observed mirrored ICMP packets when on and none when off. This was not real client traffic.

Rollback was canceled only after fresh SSH and service/address checks. The original Netplan backup is `/var/tmp/netpro-virtual-tap.GwWPvi`; manual rollback is available through `/usr/local/libexec/netpro-virtual-tap/setup.sh rollback`. Cloud-init network generation is disabled. A new machine-id was verified. A guest-only reboot completed on 3 October Taipei; afterward the pinned-key SSH connection, sole static default route, enabled/active mirror service, ingress mirror rules, and monitor-drop rule were restored, with no rollback timer. Bridge ports reached forwarding state and the gateway ping passed. This verifies the TAP VM's reboot persistence, not end-to-end traffic.

Historical note: the initial wiring-pending status was superseded after this installation record. The later [live monitor-branch test](virtual-tap-validation.md#virtual-tap-independence-test-2026-10-03) exercised local HTTP/TLS traffic from Client to Gateway with the monitor branch on, off, then restored: 12/12 requests returned HTTP 200, and matching NPB samples were observed before/after but not during the monitor-off interval. This verifies the bounded monitor-branch check only. It does not prove VM-power-off transparency, physical TAP fail-open behavior, or packet-level loss/latency; no PCAP was recorded. The separate active-blocking attempt failed its safety check and must not be repeated on shared `NetPro-RX`.

See the [helper README](../scripts/virtual-tap/README.md) and [install/test evidence](../evidence/virtual-tap/).

---

<a name="virtual-tap-independence-test-2026-10-03"></a>

## Virtual TAP monitor-branch independence test — 3 October 2026

A controlled local HTTP/TLS test verified that the client-to-Gateway application path continued when only the TAP VM's monitor NIC (`ens36`) was administratively down. This tests monitor-NIC failure independence; it does not establish physical TAP fail-open behavior or transparency when the TAP VM itself is powered off.

The client (`192.168.80.29`) sent two HTTP requests to Gateway `192.168.80.28:8080` and two TLS 1.2 requests to `netpro-tap.test:8443` in each phase. The on-before phase at `16:33:02–03 UTC` returned HTTP 200 for all four requests. With `ens36` down (`16:33:29–48 UTC`), all four again returned HTTP 200. After restoring `ens36` (`16:33:49 UTC`), all four returned HTTP 200. Total: 12/12 successful requests. The `ens34`/`ens35` bridge ports were not changed.

NPB telemetry baseline was packet ID `213659` at `16:32:38 UTC`. Querying at `16:34:19 UTC` showed no row with received-input counts during the monitor-down interval. Before/after rows showed the expected HTTP/TLS activity (e.g. IDs `213723` and `213769`, each with HTTP 2 and TLS 2). This supports mirror-branch independence; it is not a packet-capture proof. No PCAP was recorded. Host counters/capture timestamps do not establish packet-level loss or latency.

Cleanup stopped the named temporary HTTP/TLS services and restore timer, cleared the test state, and left the Gateway with forwarding disabled, the TAP monitor restored/up, and the mirrored bridge operational. NPB and Policy remained active. A root-private test certificate directory was retained on the Gateway and was not copied here. No policy was changed.

The host-guarded test helpers and text evidence are in [`scripts/virtual-tap-live-test`](../scripts/virtual-tap-live-test/) and [`evidence/virtual-tap-live-test`](../evidence/virtual-tap-live-test/).

---

<a name="passive-capture-independence-demo"></a>

## Mirrored capture-branch independence demo

### Scope and method

The Gateway remains the inline NAT router; NPB and Policy receive a software-mirrored branch. This tests independence from that branch, not a physical passive TAP or transparency to Gateway failure.

The test used Gateway `192.168.31.37` / `192.168.80.28`, Client `192.168.31.39` / `192.168.80.29`, and target `142.251.152.119` pinned to `www.google.com`. Policy was not restarted and its data was not changed. Gateway `ens38` ingress had a structurally installed drop-all guard to prevent RST return; it counted zero packets throughout because the target was unblocked. This was not a blocked-Policy/RST test.

The environment-specific helpers and invocation are in [`scripts/passive-demo/README.md`](../scripts/passive-demo/README.md). The Client helper pins the route/source and removes its temporary `/32` route on exit. The Gateway helper arms a 10-minute cleanup timer.

### Observed results — 1 October UTC / 2 October Taipei

| Phase | Time (UTC / Taipei) | Client HTTPS result | NPB evidence |
| --- | --- | --- | --- |
| `ens38` connected | 22:35:11 / 06:35:11 | HTTP 200, exit 0, 0.233153 s | Row `174121` at 22:35:12 UTC: HTTPS 1, RX 57, TLS TX 1 |
| `ens38` down | 22:36:11 / 06:36:11 | HTTP 200, exit 0, 0.170660 s | No row matched the request time. Fourteen nonzero rows existed above baseline `173689`; last was `174222`. |
| `ens38` reconnected | 22:36:47 / 06:36:47 | HTTP 200, exit 0, 0.159134 s | Row `174217` at 22:36:48 UTC: HTTPS 1, RX 38, TLS TX 1 |

The client request succeeded in all three phases, and NPB telemetry resumed after reconnection. `tc` mirror counters after the phases were 59 packets / 3,449 bytes / 0 overlimits; 101 / 6,117 / 42; and 141 / 8,692 / 44. The `dropped` field was zero in all samples. `overlimits` here reflects mirror failures while the target was down, not the `dropped` counter; two additional overlimits accrued while down before reconnection. These counters do not quantify lost client traffic.

### Cleanup and limits

Cleanup was verified: `ip_forward=0`, `ens38` down with promiscuous mode off, no test `tc` filters, no owned iptables rules, and no cleanup timer. The Client had no temporary host route and was back to gateway `192.168.31.2` with source `192.168.31.39`. Policy and NPB remained active; TRex remained stopped. No PCAP was generated for this test.

This demonstrates that the client request succeeded while the mirrored NPB/Policy branch was unavailable and that observation resumed after reconnection. It does not test Gateway failure, hardware TAP behavior, or blocked-policy reset delivery.
