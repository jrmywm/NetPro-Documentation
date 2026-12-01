# NetPro exhibition rehearsal

> This rehearsal covers the earlier lab. For `uas-final`, use the [current operator checks](uas-replication.md#4-uji-alur-operator) and the [private video guide](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/docs/demo-video.md).

## Before the stand opens

1. Start the six VMs using the [operator guide](operator-and-deployment-guide.md). Allow time for the Backend API and Policy Server sync. During rehearsal, the dashboard loaded before the API was ready.
2. Check dashboard and NPB API responses, Policy Server policy sync, and the two local HTTPS pages. Use Chrome through the Client VM and confirm that both pages open before the session.
3. Check **QUIC Blocking (Beta)** and **Gateway Firewall** are **OFF** for the standard HTTPS/TCP demo.
4. Keep a local recording and screenshots available on the presentation laptop. Use the [test results](../lab/Testing/NETPRO-TEST-METHODS-AND-RESULTS.md) to distinguish live checks from recorded evidence.

## Walkthrough

- Show the dashboard and two local hostnames on the same Caddy origin. Use `mysite.local` as the demo target and `allowed.netpro.test` as the control.
- In **CSV imports**, show the preview and explain how valid, duplicate, and invalid rows are counted. Upload and review stage the policies. Use the operator guide for activation and cleanup.
- For a live decision demo, rehearse from the initial accessible pages through verified policy activation and browser behavior. Confirm the control stays reachable, then restore the demo baseline before the next group.
- Use the [architecture diagram](../lab/Implementation/recovered-theses/ARCHITECTURE-ADAPTED.md) to explain original traffic and the inspection copy. The direct-segment VMware test covers passive visibility.

The latest rehearsal verified startup recovery, the two browser pages, and local CSV validation. The authenticated activation-to-browser walkthrough and a rehearsal with the presentation laptop fully disconnected from the internet are pending.
