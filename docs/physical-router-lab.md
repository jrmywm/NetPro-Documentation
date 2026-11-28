# Test NetPro with a physical router

Use a router and switch you administer on a dedicated bench. This test verifies physical forwarding, an isolated mirror port, and optional enforcement using the router's own firewall. The router, client, and origins remain inside the lab.

## 1. Wire the bench

```text
Client (client VLAN) -----+---- managed switch ---- router (VLAN routing)
                          |          |
                          |          +---- receive-only SPAN destination ---- NPB monitor NIC
                          |
Origins (server VLAN) ----+
```

| Role | Example configuration |
| --- | --- |
| Client VLAN 110 | Router 10.77.10.1/24, Client 10.77.10.10/24 |
| Server VLAN 120 | Router 10.77.20.1/24, origin VM 10.77.20.20/24 and 10.77.20.21/24 |
| Router uplink to switch | Tagged VLANs 110 and 120 |
| Client port | Untagged access port in VLAN 110 |
| Origin port | Untagged access port in VLAN 120 |
| NPB monitor feed | SPAN destination, no IP and no ordinary forwarding |
| Management | Existing isolated management network or a dedicated management port |

Keep a separate router management connection or console. Back up its configuration before changing VLANs or firewall rules. Block both lab VLANs from the production LAN and WAN. Allow **only** the bench client to reach TCP port 443 on the two test origin addresses. Avoid broad inter-VLAN forwarding. Configure the switch to mirror traffic in both directions on the Client access port into the dedicated SPAN destination. If the router lacks mirroring, use the managed switch for SPAN. A switch with no mirror feature needs a suitable hardware TAP or a replacement lab switch to test the copy path.

A virtual NPB needs a dedicated physical NIC passed into the VM or explicitly bridged to its monitor interface. Verify that the host/virtual switch passes mirror frames addressed to other MAC addresses. Keep NPB management on a different NIC. A Linux monitor NIC can confirm the feed before connecting the released NPB build.

## 2. Configure the two test endpoints

On Client, add this example under the existing Netplan `ethernets` key, replacing `ens37` with the real lab NIC name:

```yaml
    ens37:
      dhcp4: false
      dhcp6: false
      addresses: [10.77.10.10/24]
      routes:
        - to: 10.77.20.0/24
          via: 10.77.10.1
```

On the origin VM, use the actual origin-facing interface:

```yaml
    ens37:
      dhcp4: false
      dhcp6: false
      addresses: [10.77.20.20/24, 10.77.20.21/24]
      routes:
        - to: 10.77.10.0/24
          via: 10.77.20.1
```

Run on both consoles and confirm the change:

```bash
sudo netplan generate
sudo netplan try
ip -4 -br address
ip route
```

On Origin, install and configure Caddy. This routed IP-filter test puts the target and control on **different IPs** so the firewall can distinguish them.

```bash
sudo apt update
sudo apt install -y caddy
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
{
    auto_https disable_redirects
    servers {
        protocols h1 h2
    }
}
https://target.netpro.test {
    bind 10.77.20.20
    tls internal
    respond "NetPro target" 200
}
https://control.netpro.test {
    bind 10.77.20.21
    tls internal
    respond "NetPro control" 200
}
EOF
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
sudo ss -ltnp '( sport = :443 )'
```

Transfer the public Caddy CA certificate to Client as `~/netpro-lab-ca.crt` through the authenticated management connection. Compare SHA-256 fingerprints on both ends before trusting it. Never transfer the CA private key. See [Caddy internal TLS](https://caddyserver.com/docs/caddyfile/directives/tls) and [interface binding](https://caddyserver.com/docs/caddyfile/directives/bind).

## 3. Check routing and mirror visibility

Run on Client. Keep this shell open so the function is available in each phase:

```bash
ip route get 10.77.20.20
ip route get 10.77.20.21
probe() {
  local host="$1" address="$2" rc
  curl --http1.1 --noproxy '*' --max-time 8 \
    --cacert "$HOME/netpro-lab-ca.crt" \
    --resolve "$host:443:$address" \
    -sS -o /dev/null -w "$host status=%{http_code}\n" "https://$host/"
  rc=$?
  printf 'curl_exit=%s\n' "$rc"
}
probe target.netpro.test 10.77.20.20
probe control.netpro.test 10.77.20.21
```

Both should return HTTP 200 before any deny rule is active. In a second session run on the Linux monitor, using the actual monitor NIC in place of `enp3s0`:

```bash
ip -s link show dev enp3s0
sudo timeout 20 tcpdump -n -i enp3s0 -s 96 -c 8 \
  'host 10.77.10.10 and (host 10.77.20.20 or host 10.77.20.21) and tcp port 443'
```

Run new Client probes while the capture is waiting. Packet headings and rising RX counters establish the mirror feed. If the installed NPB and dashboard are connected, record corresponding HTTPS samples. In the bench, disable the SPAN session briefly and repeat the HTTPS checks. Restore SPAN and verify that capture returns while client requests continue to work. Record failures before proceeding to enforcement.

## 4. Optional router firewall check

On a router with a GUI, create a disabled rule named `NetPro HTTPS target demo` for **forwarded IPv4 TCP** from `10.77.10.10` to `10.77.20.20:443`, action **Reject**. Place it ahead of any broader rule that permits the target. Leave the control address outside the rule. Save the rule, then follow the acceptance sequence below.

On a firewall4 OpenWrt router with existing, isolated zones named `netpro_client` and `netpro_server`, the equivalent named UCI rule is below. Check the actual zone names first. This adds only the test deny rule. The baseline allow rules and VLAN interfaces must already pass section 3.

```sh
(
  set -eu
  test -z "$(uci changes firewall)" || { echo 'Resolve pending firewall edits first'; exit 1; }
  ! uci -q get firewall.netpro_https_demo >/dev/null || { echo 'Test rule already exists'; exit 1; }
  uci set firewall.netpro_https_demo='rule'
  uci set firewall.netpro_https_demo.name='NetPro HTTPS target demo'
  uci set firewall.netpro_https_demo.family='ipv4'
  uci set firewall.netpro_https_demo.src='netpro_client'
  uci set firewall.netpro_https_demo.src_ip='10.77.10.10'
  uci set firewall.netpro_https_demo.dest='netpro_server'
  uci set firewall.netpro_https_demo.dest_ip='10.77.20.20'
  uci set firewall.netpro_https_demo.dest_port='443'
  uci set firewall.netpro_https_demo.proto='tcp'
  uci set firewall.netpro_https_demo.target='REJECT'
  if ! fw4 check; then
    uci revert firewall.netpro_https_demo
    exit 1
  fi
  uci commit firewall
  if ! /etc/init.d/firewall reload; then
    uci delete firewall.netpro_https_demo
    uci commit firewall
    /etc/init.d/firewall reload
    exit 1
  fi
)
```

Verify generated rule order from the router. If an earlier explicit Accept rule covers the same flow, move the test rule above it using LuCI before taking results. Consult the [OpenWrt firewall configuration reference](https://openwrt.org/docs/guide-user/firewall/firewall_configuration).

Run the two Client probes again using fresh connections. Expected results:

| Phase | Target | Control |
| --- | --- | --- |
| Baseline | HTTP 200 | HTTP 200 |
| Router rule active | Connection rejected or no HTTP response | HTTP 200 |
| Test rule removed | HTTP 200 | HTTP 200 |

Remove the rule in the GUI, or use this rollback on OpenWrt:

```sh
(
  set -eu
  test -z "$(uci changes firewall)" || { echo 'Resolve pending firewall edits first'; exit 1; }
  uci delete firewall.netpro_https_demo
  if ! fw4 check; then
    uci revert firewall.netpro_https_demo
    exit 1
  fi
  uci commit firewall
  /etc/init.d/firewall reload
)
```

Repeat both probes and save the result. Keep router-native enforcement, SPAN visibility, and the separate NetPro same-IP domain demo as distinct results. This procedure does not measure comparative ISP latency or validate the dedicated NetPro response path on physical hardware.
