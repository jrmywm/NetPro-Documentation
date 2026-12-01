# NetPro operator and deployment guide

> This guide describes the earlier lab profile. For the current UI, Management deployment, and .247 checks, use the [UAS replication guide](uas-replication.md).

The reference deployment is a six-VM VMware lab. Its main acceptance path is HTTP and HTTPS over TCP. The guide covers lab startup, policy management, and a controlled browser check.

For a new installation, use the [clean VM rebuild](clean-vm-rebuild.md). For a physical bench, use the [router and SPAN procedure](physical-router-lab.md).

## Topology and resource allocation

| VM | Lab RAM | Role |
| --- | ---: | --- |
| Management | 4 GiB | Dashboard, Backend API, PostgreSQL, Kafka, and Net-SNMP/Zabbix |
| Policy Server | 2 GiB | Applies published changes to local SQLite, matches policy, and reports enforcement events |
| Network Packet Broker (NPB) | 2 GiB | Classifies mirrored HTTP and TLS traffic and forwards relevant packets to Policy Server |
| Virtual TAP | 1 GiB | Bridges the client and gateway segments and sends a mirrored copy to NPB |
| Gateway | 1 GiB | Hosts the local HTTPS test origin and connects the dedicated response path |
| Client | 1 GiB | Creates test connections through the observed path |

Total guest allocation is **11 GiB**, with host and VMware memory requirements in addition. Each 2 GiB DPDK VM in this profile allocates a **1 GiB hugepage pool** (512 × 2 MiB). These are tested settings for this lab workload. Size and verify any deployment that uses different hardware or load. [RAM consolidation record](../lab/Operations/vm-consolidation-20261029/README.md)

In the conceptual topology, the main network forwards original traffic and the inspection branch receives copies. The VMware lab implements both forwarding and mirroring on a software bridge inside the Virtual TAP VM. A test that disables the monitor port checks mirror-branch independence. Evaluating physical fail-open requires a separate hardware test. [Virtual TAP validation](virtual-tap-validation.md#virtual-tap-independence-test-2026-10-03)

## Start and check the lab

1. Place each VM's management adapter on VMware NAT. Match the data adapters to the lab segments and keep the management adapter on its kernel driver.
2. Start Management and verify PostgreSQL, Kafka, Backend, and nginx. Open the dashboard using the hostname covered by its TLS certificate.
3. Start Policy Server and NPB. Check that both services are active and that Policy Server has completed its policy sync. Check the Virtual TAP bridge, mirror port, and Gateway test origin before opening connections from Client.
4. Start Client and confirm it can reach the team-owned HTTPS origin via the data path. The Packet Generator and legacy standalone Kafka and Frontend VMs are optional for this workflow.

## Activate a policy

From **Overview**, use **Manage policies** to open the Blocklist. Use **Packet Broker** or **Policy Server** to inspect a device's graphs. Choose a time window before comparing counters, and check the source device when the lab has several instances. The overview counts policy matches recorded by the Policy Server. To confirm whether a connection was blocked, use evidence from the corresponding client test.

Use the **Blocked List → New** form when you intend to specify an IPv4 address. The reference build requires a name, hostname, IPv4 address, and category in that form. For a domain-only policy, use **CSV imports**:

1. Download the template and enter the hostname in `domain`. Leave `ip_add` empty for a domain-only rule. `name` and `category` can be supplied as needed.
2. Choose **Upload and validate**. The reference build accepts up to five files, with up to 25 MB per file. Review the valid, duplicate, and invalid row counts.
3. Choose **Review activation** and **Confirm activation** to publish the reviewed entries. Upload and validation only stage the entries.
4. Check **Stored** and **Kafka published**. They report database storage and acknowledgement from Kafka. Open a new connection from the Client VM to verify enforcement.
5. At the end of a test, use **Remove this import’s rules** for the demo import. Verify access was restored and the existing policies are still present.

## Verify HTTPS from the client

Use two lab hostnames on the same controlled origin and a certificate trusted by the client. Keep the test policy domain-only so the shared origin IP does not become a second match condition. Use fresh connections and HTTPS over TCP for both hostnames. For a command-line check, `curl --http1.1` selects this transport. Compare the target and control in both phases:

| Phase | Target hostname | Control hostname |
| --- | --- | --- |
| Before activation | Page opens | Page opens |
| After activation | Chromium reports a connection reset | Page still opens |

In a separate Client VM verification with **no artificial response delay**, Chromium showed `ERR_CONNECTION_RESET` for the target while the control hostname remained accessible. Zabbix recorded an event for the target domain. The lab delay was removed temporarily for that session and the previous Gateway configuration was restored afterward. This is a functional comparison under the tested conditions.

Use Policy Server and NPB graphs to inspect packet counts over the test interval. Use the Zabbix event history to check that monitoring received the domain event. Zabbix records can include several events for a single access attempt.

## Optional enforcement

**Enforcement settings** contains **QUIC Blocking (Beta)** and **Gateway Firewall**. Changing either setting in the reference build requires the operator key. Check the reported state before a test, including after reboot.

- **QUIC Blocking (Beta)** concerns HTTP/3. The exhibition profile starts with QUIC Beta off. See [test methods and results](../lab/Testing/NETPRO-TEST-METHODS-AND-RESULTS.md) for the current verification scope.
- **Gateway Firewall** is an optional IP-based control. Other hostnames on the same destination IP can be affected by an IP policy. The HTTPS demo above uses the domain policy path.

For background on CSV integration, SQLite lookup and caching, and monitoring, see the [adapted architecture](../lab/Implementation/recovered-theses/ARCHITECTURE-ADAPTED.md).
