# NetPro

Paket Policy Server: [panduan paket dan executable kandidat](docs/policy-server-package.md).

NetPro is a network monitoring and policy enforcement prototype. This repository documents the VMware lab, the operator workflow, and the tests used to verify them.

## Mulai dari VM kosong

Gunakan [perintah bootstrap per VM](docs/vm-quickstart.md) untuk mengonfigurasi Management, Client, Gateway/Caddy, monitor, dan menyiapkan NPB dari checkout `main`. [Panduan replikasi UAS](docs/uas-replication.md) menjelaskan pemeriksaan dan batas bukti baseline yang dibekukan pada [tag `uas-final`](https://github.com/jrmywm/NetPro-Documentation/tree/uas-final). Executable Policy Server yang cocok dengan proses referensi masih perlu disediakan secara terpisah.

- [Setup VM Client dan jaringan .247](docs/uas-replication.md#3-nyalakan-client-caddy-dan-monitor-247)
- [Paket deployment, konfigurasi, dan pemulihan](docs/deployment-uas.md)
- [Status executable setiap VM](docs/executable-readiness.md)
- [Manual operator](docs/user-guide.md), [panduan video demo](docs/demo-video.md), dan [checklist pengujian](release/acceptance.md)
- [Unduh promo dan demo CSV](https://github.com/jrmywm/NetPro-Documentation/releases/tag/uas-final)

## Target topology

The client and server exchange original traffic through the network bridge. The bridge provides a copy to NetPro for inspection. The Virtual TAP VM is outside the forwarding path.

```text
Client <--> Network bridge <--> Server
                 |
                 +-- packet copy --> NetPro monitor
```

Use the [direct bridge lab profile](docs/direct-bridge-lab.md) to build this layout on `NetPro-PG-AUX`. The [direct segment capture](evidence/direct-segment-capture.json) records forwarding and passive capture. Policy enforcement on .247 remains unverified.

## Reference

- [System architecture](lab/Implementation/recovered-theses/ARCHITECTURE-ADAPTED.md) explains component roles, traffic paths, and thesis adaptations.
- [Test methods and results](lab/Testing/NETPRO-TEST-METHODS-AND-RESULTS.md) records the verified behavior and open checks.
- [Current evidence](evidence/README.md) contains the latest live lab check and passive capture results.
- [Physical router lab](docs/physical-router-lab.md) covers the separate router bench.
- [Earlier VM rebuild notes](docs/clean-vm-rebuild.md) preserve the previous lab setup for reference.

See the [lab setup notes](docs/lab-setup-notes.md) if you encounter a VM or service setup issue.
