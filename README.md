# NetPro

NetPro is a network monitoring and policy enforcement prototype. This repository documents the six-VM VMware lab, the operator workflow, and the tests used to verify it.

## Target topology

The client and server exchange original traffic through the network bridge. The bridge provides a copy to NetPro for inspection. The Virtual TAP VM is outside the forwarding path.

```text
Client <--> Network bridge <--> Server
                 |
                 +-- packet copy --> NetPro monitor
```

Use the [direct bridge lab profile](docs/direct-bridge-lab.md) to build this layout on `NetPro-PG-AUX`. The [direct segment capture](evidence/direct-segment-capture.json) records the verified forwarding and passive capture. Policy enforcement on this topology remains unverified. The general build and exhibition guides below describe the earlier lab setup.

## Start here

1. [Build the lab](docs/clean-vm-rebuild.md) from clean VMs.
2. [Start and operate NetPro](docs/operator-and-deployment-guide.md), including dashboard access and CSV policy imports.
3. [Rehearse the exhibition demo](docs/professor-video-demo-guide.md) with the two local HTTPS pages.

To reproduce the current dashboard and direct bridge work, see [Team handoff for the UAS release](docs/uas-replication.md).

## Reference

- [System architecture](lab/Implementation/recovered-theses/ARCHITECTURE-ADAPTED.md) explains component roles, traffic paths, and thesis adaptations.
- [Test methods and results](lab/Testing/NETPRO-TEST-METHODS-AND-RESULTS.md) records the verified behavior and open checks.
- [Current evidence](evidence/README.md) contains the latest live lab check and passive capture results.
- [Physical router lab](docs/physical-router-lab.md) covers the separate router bench.

See the [lab setup notes](docs/lab-setup-notes.md) if you encounter a VM or service setup issue.
