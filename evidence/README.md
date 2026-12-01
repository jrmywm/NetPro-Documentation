# Current NetPro evidence

| Check | Verified result |
| --- | --- |
| [Live lab and browser](live-readiness.json) | On 30 November 2026, the dashboard and NPB API returned HTTP 200, Policy Server reported sync ready, and both local HTTPS pages opened through the Client VM. The CSV endpoint returned the expected HTTP 401 without sign-in. |
| [Feature defaults after reboot](reboot-feature-defaults.json) | QUIC Beta and Gateway Firewall were both OFF after the Virtual TAP reboot. |
| [Direct VMware segment](direct-segment-capture.json) | 10/10 HTTP/3 requests succeeded. The monitor saw the same 82 Client-to-Caddy and 67 Caddy-to-Client unicast packets as Caddy. |
| [Direct-segment load test](direct-segment-http3-load.json) | All 2,833 requests got HTTP 200 over 30 seconds at 94.4 requests/s, against a target of 100 requests/s. |
| [Legacy vs. direct path comparison](direct-path-comparison.json) | Both paths returned 100/100 HTTP 200. The direct monitor saw traffic in both directions. See the [lab guide](../docs/direct-bridge-lab.md) for latency and reproduction steps. |

These checks cover readiness, local browsing, and passive observation. The live check did not change policy or sign in. See the [test methods and results](../lab/Testing/NETPRO-TEST-METHODS-AND-RESULTS.md) for the scope of prior feature tests and the remaining exhibition checks.
