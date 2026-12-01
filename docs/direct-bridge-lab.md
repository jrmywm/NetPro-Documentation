# Direct bridge lab

The VMware LAN segment carries the original traffic between the Client VM and Caddy. A dedicated monitor NIC on the Policy Server observes unicast traffic on the same segment. This is the lab equivalent of a switch with a monitor port. The Virtual TAP is outside this data path. Caddy runs on the Gateway VM as a local test endpoint.

| VM | Role | Verified Linux NIC | Lab IPv4 |
| --- | --- | --- | --- |
| Client VM | Test client | `ens39` | `172.26.247.11/24` |
| Gateway VM | Caddy endpoint | `ens39` | `172.26.247.12/24` |
| Policy Server VM | Passive monitor | `ens37` | No IPv4 address |

## Set up the segment

1. In VMware Workstation, attach one dedicated network adapter on each of the three VMs to the same LAN segment, `NetPro-PG-AUX`. Keep those adapters connected. Use `ip -br link` in each guest to confirm the device names before running the commands below. A fresh VM can assign different names.
2. Use the existing management adapters for SSH and dashboard access. Leave the extra Packet Generator adapter disconnected from the test segment while running this profile.
3. Run the live commands below on the indicated VMs. They use addresses and a port reserved for this lab. No default route is needed on the test adapters.

### Client VM

```sh
sudo ip link set dev ens39 up
sudo ip address replace 172.26.247.11/24 dev ens39
ip -4 route get 172.26.247.12 from 172.26.247.11
```

The route should show `dev ens39` and a direct destination without a `via` gateway.

### Gateway VM

With Caddy installed, run the temporary HTTP endpoint in a dedicated terminal:

```sh
sudo ip link set dev ens39 up
sudo ip address replace 172.26.247.12/24 dev ens39
caddy respond --listen 172.26.247.12:18080 --body 'NetPro direct bridge'
```

### Policy Server VM

Start capture in a dedicated terminal. The monitor interface needs to be up and has no test IP.

```sh
sudo ip link set dev ens37 up
sudo tcpdump -nn -e -i ens37 'tcp and host 172.26.247.11 and host 172.26.247.12 and port 18080'
```

### Confirm the path from the Client VM

```sh
curl --noproxy '*' --interface 172.26.247.11 --max-time 5 \
  --write-out '\nHTTP %{http_code}\n' http://172.26.247.12:18080/
```

Expect the response body `NetPro direct bridge` and `HTTP 200`. The monitor should show matching client-to-server and server-to-client traffic with the endpoint MACs. Record the client route and both directions of the monitor capture together. Stop Caddy and tcpdump with Ctrl+C when the check is finished.

## Evidence and scope

The [saved direct segment test](../evidence/direct-segment-capture.json) verified unicast visibility with Caddy using HTTPS. The earlier run also measured TCP/HTTPS latency with capture off and on. This profile demonstrates direct forwarding and passive visibility. The Policy Server NIC in this profile is a capture point. Integration with NPB and enforcement through the direct path require separate verification.

## Keep the lab profile after reboot

After attaching the dedicated adapters, copy [install-guest-profile.sh](../lab/Testing/direct-bridge/install-guest-profile.sh) to each guest. Use the commands below **instead of** the temporary address and listener commands above. Confirm the adapter name and ensure it has no existing IPv4 configuration. This script refuses to overwrite an existing unit.

| VM | Command |
| --- | --- |
| Client | `sudo bash install-guest-profile.sh client ens39` |
| Gateway / Caddy | `sudo bash install-guest-profile.sh server ens39` |
| Policy monitor | `sudo bash install-guest-profile.sh monitor ens37` |

`systemctl is-enabled netpro-direct-bridge-lab` and `systemctl is-active netpro-direct-bridge-lab` should report enabled and active. Use the curl and passive capture checks above. Stop the installed profile with `sudo systemctl disable --now netpro-direct-bridge-lab`. The dedicated NIC stays up and the profile releases the IPv4 address it added.

## Reproduce the path comparison

On the Windows workstation with trusted SSH host keys for the lab VMs, install Python and Paramiko and run [compare_lab_paths.py](../lab/Testing/direct-bridge/compare_lab_paths.py). Enter the lab SSH password at the prompt. The script expects the reference lab management addresses and device names. Review its settings before running on a different lab. It opens a temporary HTTP listener on port 18443 on each lab address of the same Gateway VM, interleaves 100 requests per path, and saves results, interface captures, and before/after settings in a new directory. It leaves the routes and policy database unchanged.

In the [saved comparison](../evidence/direct-path-comparison.json), both paths served 100/100 requests. HTTP total p50/p95 was 5.59/7.74 ms on .80 and 3.57/6.36 ms on .247. The client-side SYN-to-SYN/ACK p50/p95 was 1.93/2.56 ms versus 1.00/2.42 ms. The direct Policy monitor saw 501 packets in each direction. These measurements describe the two VMware paths under the recorded test load.
