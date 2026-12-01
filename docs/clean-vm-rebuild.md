# Build the NetPro lab from clean VMs

> These notes preserve the earlier six-VM profile. For fresh deployment of `uas-final` and the current direct .247 segment, start with the [UAS replication guide](uas-replication.md).

This runbook provisions a new x86-64 VMware lab with no VM disks or helper scripts copied from the old PC. It also defines the release inputs required to install the exact NetPro build. Use the [physical-router lab](physical-router-lab.md) for the separate routed test.

## 1. Prepare the host and guests

Install VMware Workstation and obtain Ubuntu Server x86-64 installation media from [Ubuntu](https://releases.ubuntu.com/). Verify each ISO against Ubuntu's signed checksum list. The tested lab used Ubuntu 24.04 for Management, TAP, Gateway and Client and Ubuntu 20.04 for NPB and Policy Server. For a new supported guest OS or a different DPDK version, validate the component build and NIC drivers before replacing the reference profile.

Set VMware Adapter 1 to **NAT / VMnet8** on all guests. Use E1000 for management and the TAP, Gateway and Client data adapters. Use VMXNET3 for NPB and Policy Server data adapters in the tested profile. Set **Connect at power on**. Create the LAN segments below by name. Adapter numbers are VMware numbers, starting at 1.

| VM hostname | vCPU / RAM | Management IP example | Adapters after Adapter 1 |
| --- | --- | --- | --- |
| backend-vm | 2 / 4 GiB | 192.168.31.35 | None |
| policy-server-vm | 4 / 2 GiB | 192.168.31.31 | 2 NetPro-HTTP, 3 NetPro-TLS, 4 NetPro-RST |
| npb-vm | 4 / 2 GiB | 192.168.31.33 | 2 NetPro-RX, 3 NetPro-HTTP, 4 NetPro-TLS |
| netpro-virtual-tap | 2 / 1 GiB | 192.168.31.38 | 2 NetPro-TAP-Client, 3 NetPro-TAP-Gateway, 4 NetPro-RX |
| netpro-test-gateway | 2 / 1 GiB | 192.168.31.37 | 2 NetPro-TAP-Gateway, 3 NetPro-RST |
| netpro-test-client | 2 / 1 GiB | 192.168.31.39 | 2 NetPro-TAP-Client |

Use 30 GiB virtual disks as a starting point and expand based on retained logs and database size. Install OpenSSH Server during Ubuntu setup. Give each guest its own account credentials and SSH host keys. The external Packet Generator VM is optional.

## 2. Configure management on every VM

The addresses below assume VMnet8 is 192.168.31.0/24, its NAT gateway is 192.168.31.2, and the static VM addresses are outside the DHCP pool. Choose a different subnet if it overlaps the physical LAN. From each VM console, map the real interface names and MAC addresses to the VMware adapters.

```bash
sudo apt update
sudo apt install -y openssh-server open-vm-tools ca-certificates curl git pciutils
sudo systemctl enable --now ssh open-vm-tools
ip -br link
ip -4 -br address
ip route
lspci -Dnn | grep -i ethernet
sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
ls -l /etc/netplan
```

Use DHCP reservations or edit the existing Netplan management stanza from the VM console. Assign one address from the table per guest. This example is for Management. Use the real management interface and avoid duplicate definitions of the same interface across YAML files.

```yaml
network:
  version: 2
  renderer: networkd
  ethernets:
    ens33:
      dhcp4: false
      dhcp6: false
      addresses: [192.168.31.35/24]
      routes:
        - to: default
          via: 192.168.31.2
      nameservers:
        addresses: [192.168.31.2]
```

```bash
sudo netplan generate
sudo netplan try
ip -4 -br address
ip route
getent hosts github.com
```

Make a second SSH connection from the host. Match the displayed fingerprint to the console value before accepting the key. Keep the management NIC mapped to its Linux driver on both DPDK guests. Use [Netplan's console validation workflow](https://netplan.readthedocs.io/en/latest/netplan-try/) when changing network definitions.

## 3. Provision Management

Install the system packages from the supported repository for the Management VM.

```bash
sudo apt update
sudo apt install -y postgresql nginx nodejs npm openjdk-17-jre-headless openssl
sudo systemctl enable --now postgresql
node --version
npm --version
psql --version
java -version
nginx -v
```

Use a separate local DB role and schema for NetPro. The names below are examples. The released Backend configuration and migration must use the same values.

```bash
sudo -u postgres createuser netpro_app
sudo -u postgres psql -c '\password netpro_app'
sudo -u postgres createdb --owner=netpro_app netpro
sudo -u postgres psql -d netpro -c '\conninfo'
```

Use the approved release to supply the schema migration for an empty DB, the Backend config contract, and an administrator bootstrap. Apply the schema as its owner. For a release that ships an SQL migration file, use the command below with its actual filename. If the release ships a migration program, run its documented entry point instead.

```bash
read -r -p 'Path to the reviewed schema.sql: ' schema
test -f "$schema"
psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -U netpro_app -d netpro -f "$schema"
psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -U netpro_app -d netpro -c '\dt'
```

The reference Kafka profile is Kafka 3.6.1 with ZooKeeper. The example below installs the verified Apache distribution and confines it to the isolated management network. Obtain its expected SHA-512 from the approved manifest or the signed Apache release metadata. Use the actual Management IP.

```bash
management_ip=192.168.31.35
archive=kafka_2.13-3.6.1.tgz
curl -fLO "https://archive.apache.org/dist/kafka/3.6.1/$archive"
read -r -p 'Verified SHA-512 digest: ' digest
printf '%s  %s\n' "$digest" "$archive" | sha512sum -c - || exit 1
getent passwd netpro-kafka >/dev/null || sudo useradd --system --no-create-home \
  --shell /usr/sbin/nologin netpro-kafka
sudo install -d /opt/kafka /etc/netpro/kafka
sudo tar -xzf "$archive" --strip-components=1 -C /opt/kafka
sudo install -d -o netpro-kafka -g netpro-kafka -m 0750 \
  /var/lib/netpro-kafka /var/lib/netpro-zookeeper
sudo tee /etc/netpro/kafka/zookeeper.properties >/dev/null <<'EOF'
dataDir=/var/lib/netpro-zookeeper
clientPort=2181
clientPortAddress=127.0.0.1
admin.enableServer=false
EOF
sudo tee /etc/netpro/kafka/server.properties >/dev/null <<EOF
broker.id=0
listeners=PLAINTEXT://${management_ip}:9092
advertised.listeners=PLAINTEXT://${management_ip}:9092
log.dirs=/var/lib/netpro-kafka
zookeeper.connect=127.0.0.1:2181
offsets.topic.replication.factor=1
transaction.state.log.replication.factor=1
transaction.state.log.min.isr=1
EOF
sudo tee /etc/systemd/system/netpro-zookeeper.service >/dev/null <<'EOF'
[Unit]
Description=NetPro lab ZooKeeper
After=network-online.target
[Service]
User=netpro-kafka
Environment="KAFKA_HEAP_OPTS=-Xms64m -Xmx128m"
ExecStart=/opt/kafka/bin/zookeeper-server-start.sh /etc/netpro/kafka/zookeeper.properties
Restart=on-failure
RestartSec=5
[Install]
WantedBy=multi-user.target
EOF
sudo tee /etc/systemd/system/netpro-kafka.service >/dev/null <<'EOF'
[Unit]
Description=NetPro lab Kafka
Requires=netpro-zookeeper.service
After=network-online.target netpro-zookeeper.service
Wants=network-online.target
[Service]
User=netpro-kafka
Environment="KAFKA_HEAP_OPTS=-Xms256m -Xmx512m"
ExecStart=/opt/kafka/bin/kafka-server-start.sh /etc/netpro/kafka/server.properties
Restart=on-failure
RestartSec=5
[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now netpro-zookeeper netpro-kafka
systemctl is-active netpro-kafka
/opt/kafka/bin/kafka-topics.sh --bootstrap-server "$management_ip:9092" \
  --create --if-not-exists --partitions 1 --replication-factor 1 --topic dpdk-blocked-list
/opt/kafka/bin/kafka-topics.sh --bootstrap-server "$management_ip:9092" \
  --describe --topic dpdk-blocked-list
```

Wait until the broker answers the topic command before starting the application. Review additional topic, retention and access settings against the release manifest. Restrict this plaintext broker to the lab network.

Fetch the two app repositories using an authorized GitHub account. Check out the revision listed for the exact release rather than building the latest default branch. On this consolidated VM nginx serves the frontend build and proxies the Backend API.

```bash
mkdir -p "$HOME/src"
cd "$HOME/src"
git clone https://github.com/Network-Laboratory-UI/NetPro-Backend.git
git clone https://github.com/Network-Laboratory-UI/NetPro-Frontend.git
read -r -p 'Backend release commit: ' backend_ref
read -r -p 'Frontend release commit: ' frontend_ref
git -C NetPro-Backend checkout --detach "$backend_ref"
git -C NetPro-Frontend checkout --detach "$frontend_ref"
(cd NetPro-Backend && npm ci)
(cd NetPro-Frontend && npm ci && REACT_APP_BASE_URL=/api npm run build)
```

Install the released Backend unit and environment-variable template. The template must identify the DB endpoint, Kafka endpoint, public URL, certificate/key and API secrets expected by that version. Put secrets into a local root-controlled environment file. Install dashboard and upstream certificates with SANs that match the names in the configuration. The example assumes the Backend listens over HTTPS at port 3000 and its certificate covers `backend-vm`.

```bash
sudo install -d /var/www/netpro /etc/netpro/tls
sudo cp -a "$HOME/src/NetPro-Frontend/build/." /var/www/netpro/
sudo tee /etc/nginx/sites-available/netpro >/dev/null <<'EOF'
map $http_upgrade $netpro_connection {
    default upgrade;
    '' close;
}
server {
    listen 3005 ssl;
    server_name backend-vm;
    ssl_certificate /etc/netpro/tls/dashboard-chain.pem;
    ssl_certificate_key /etc/netpro/tls/dashboard-key.pem;
    root /var/www/netpro;
    client_max_body_size 130m;
    location / {
        try_files $uri $uri/ /index.html;
    }
    location /api/ {
        proxy_pass https://127.0.0.1:3000/;
        proxy_ssl_server_name on;
        proxy_ssl_name backend-vm;
        proxy_ssl_verify on;
        proxy_ssl_trusted_certificate /etc/netpro/tls/backend-ca.pem;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $netpro_connection;
    }
}
EOF
sudo ln -sfn /etc/nginx/sites-available/netpro /etc/nginx/sites-enabled/netpro
```

Adjust filenames and hostname before using this template. TLS key files must remain readable only by the service identity that needs them. Run the validation before enabling the app:

```bash
sudo nginx -t
sudo systemctl daemon-reload
sudo systemctl enable --now netpro-backend nginx
systemctl is-active postgresql netpro-kafka netpro-backend nginx
sudo ss -ltnp
sudo journalctl -u netpro-backend -n 40 --no-pager
```

For monitoring, deploy the release's Net-SNMP receiver, Zabbix Server/database schema and template or import. Confirm the listener and Zabbix service, then use an actual lab event to verify the history. A listening SNMP socket only checks the receiver, while Zabbix history verifies a received event.

```bash
systemctl is-active netpro-snmptrapd zabbix-server
sudo ss -lunp | grep ':162 '
```

## 4. Provision NPB and Policy Server

On both guests, install the toolchain and inspect the PCI inventory before any driver changes. Keep management access on the Linux NIC.

```bash
sudo apt update
sudo apt install -y build-essential pkg-config meson ninja-build python3-pyelftools \
  pciutils libnuma-dev libelf-dev libcurl4-openssl-dev libjansson-dev libssl-dev \
  librdkafka-dev libsqlite3-dev sqlite3 cmake libboost-all-dev ragel xz-utils
lspci -Dnnk
ip -br link
grep -E 'HugePages|Hugepagesize' /proc/meminfo
```

Match the DPDK ABI to the released application. For the reference source build, install DPDK 22.11.2 on both guests. Obtain the expected digest from the approved build manifest. Compile before reserving hugepages so the build has more ordinary RAM.

```bash
mkdir -p "$HOME/netpro-build"
cd "$HOME/netpro-build"
archive=dpdk-22.11.2.tar.xz
curl -fLO "https://fast.dpdk.org/rel/$archive"
read -r -p 'Verified DPDK SHA-256 digest: ' digest
printf '%s  %s\n' "$digest" "$archive" | sha256sum -c - || exit 1
tar -xf "$archive"
cd dpdk-stable-22.11.2
meson setup build --prefix=/usr/local
ninja -C build -j 1
sudo ninja -C build install
sudo ldconfig
for helper in dpdk-devbind.py dpdk-hugepages.py; do
  sudo install -m 0755 "usertools/$helper" "/usr/local/bin/$helper"
done
export PKG_CONFIG_PATH="/usr/local/lib/x86_64-linux-gnu/pkgconfig:/usr/local/lib/pkgconfig${PKG_CONFIG_PATH:+:$PKG_CONFIG_PATH}"
pkg-config --modversion libdpdk
```

On NPB, build the reference Hyperscan version. Compare the checkout hash with the approved manifest before building:

```bash
cd "$HOME/netpro-build"
git clone --depth 1 --branch v5.4.2 https://github.com/intel/hyperscan.git
cd hyperscan
read -r -p 'Verified Hyperscan commit: ' expected_commit
test "$(git rev-parse HEAD)" = "$expected_commit" || exit 1
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_INSTALL_PREFIX=/usr/local -DBUILD_SHARED_LIBS=OFF -DFAT_RUNTIME=ON
cmake --build build --parallel 1
sudo cmake --install build
sudo ldconfig
pkg-config --modversion libhs
```

Configure the release's 1 GiB hugepage pool (512 × 2 MiB) on each DPDK guest. Verify the installation's data-port inventory and service ordering before starting the application.

Fetch the source baselines on their respective VMs:

```bash
# NPB
git clone https://github.com/Network-Laboratory-UI/NetPro-Network-Packet-Broker.git
# Policy Server
git clone https://github.com/Network-Laboratory-UI/NetPro-Policy-Server.git
```

The supplied release must identify source commits or packages, build dependencies, exact units, config schema, and local SQLite initialization. Configure Backend telemetry and Policy Server broker access using the release's keys. After installation:

```bash
# NPB
systemctl is-active netpro-npb
sudo journalctl -u netpro-npb -n 40 --no-pager
# Policy Server
systemctl is-active netpro-policy
sudo journalctl -u netpro-policy -n 40 --no-pager
sudo python3 -m json.tool /run/netpro-policy-cache.json
```

Check that policy synchronization is ready before enabling policy tests. Verify that NPB's RX counter moves with lab traffic. The dedicated response segment is a separate lab connection. The basic forwarding and capture test can be completed with that segment disconnected.

## 5. Build the Virtual TAP bridge

In the TAP guest console, add to the existing Netplan configuration using the actual data-interface names. Keep the management stanza. In this example, ens34 faces Client, ens35 faces Gateway, and ens36 is the isolated monitor. Give the bridge and monitor no data IP address.

```yaml
network:
  version: 2
  renderer: networkd
  ethernets:
    ens34: {dhcp4: false, dhcp6: false, link-local: []}
    ens35: {dhcp4: false, dhcp6: false, link-local: []}
    ens36: {dhcp4: false, dhcp6: false, link-local: []}
  bridges:
    br-netpro:
      interfaces: [ens34, ens35]
      dhcp4: false
      dhcp6: false
      link-local: []
      parameters: {stp: false}
```

Apply at the console and check the bridge. On a clean VM, set up a dedicated mirror filter for each direction. Leave the monitor port outside the bridge.

```bash
sudo apt install -y iproute2 tcpdump
sudo netplan generate
sudo netplan try
bridge link
sudo ip link set dev ens36 up
for port in ens34 ens35; do
  sudo tc qdisc add dev "$port" clsact
  sudo tc filter add dev "$port" ingress protocol all pref 100 matchall \
    action mirred egress mirror dev ens36
done
sudo tc -s filter show dev ens34 ingress
sudo tc -s filter show dev ens35 ingress
```

Before installing the persistent unit, remove the temporary test filters and their dedicated qdiscs. Leaving the bridge up allows the Client TLS baseline to run independently of mirroring.

```bash
for port in ens34 ens35; do
  sudo tc filter del dev "$port" ingress pref 100
  sudo tc qdisc del dev "$port" clsact
done
```

Install this unit on the fresh TAP VM. Use the real data NIC names on each line. This unit owns all three specified `clsact` qdiscs, so dedicate those NICs to this role. Ingress on the monitor port is discarded.

```bash
sudo install -d -m 0755 /etc/netpro
sudo tee /etc/netpro/tap-mirror.tc >/dev/null <<'EOF'
qdisc replace dev ens34 clsact
qdisc replace dev ens35 clsact
qdisc replace dev ens36 clsact
filter replace dev ens34 ingress protocol all pref 100 matchall action mirred egress mirror dev ens36
filter replace dev ens35 ingress protocol all pref 100 matchall action mirred egress mirror dev ens36
filter replace dev ens36 ingress protocol all pref 100 matchall action drop
EOF
sudo tee /etc/systemd/system/netpro-virtual-tap-mirror.service >/dev/null <<'EOF'
[Unit]
Description=NetPro Virtual TAP mirror for the isolated lab
Wants=network-online.target
After=network-online.target
[Service]
Type=oneshot
RemainAfterExit=yes
ExecStartPre=/usr/sbin/ip link set dev ens36 up
ExecStart=/usr/sbin/tc -batch /etc/netpro/tap-mirror.tc
ExecStop=-/usr/sbin/tc qdisc del dev ens34 clsact
ExecStop=-/usr/sbin/tc qdisc del dev ens35 clsact
ExecStop=-/usr/sbin/tc qdisc del dev ens36 clsact
[Install]
WantedBy=multi-user.target
EOF
sudo systemd-analyze verify /etc/systemd/system/netpro-virtual-tap-mirror.service
sudo systemctl daemon-reload
sudo systemctl enable --now netpro-virtual-tap-mirror
systemctl is-active netpro-virtual-tap-mirror
sudo tc -s filter show dev ens34 ingress
sudo tc -s filter show dev ens35 ingress
```

To remove persistent mirroring, run `sudo systemctl disable --now netpro-virtual-tap-mirror`. If startup failed partway, inspect `tc qdisc show` and remove only the owned qdiscs that the unit added.

## 6. Build the HTTPS test origin and Client

Add data addresses to the existing Netplan configuration. Substitute the real data NIC name on each VM. Management keeps the default route. Neither data NIC needs a default route for this same-subnet test.

| VM | Data address |
| --- | --- |
| Gateway | 192.168.80.28/24 |
| Client | 192.168.80.29/24 |

Example data stanza under the existing `ethernets` key on Gateway:

```yaml
    ens37:
      dhcp4: false
      dhcp6: false
      addresses: [192.168.80.28/24]
```

Validate both VMs with `sudo netplan generate` and `sudo netplan try` at their consoles. On Gateway install Caddy and configure a same-IP pair of lab hostnames:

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
    bind 192.168.80.28
    tls internal
    respond "NetPro target" 200
}
https://control.netpro.test {
    bind 192.168.80.28
    tls internal
    respond "NetPro control" 200
}
EOF
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
systemctl is-active caddy
```

Transfer only the Caddy lab CA's public certificate to Client using the authenticated management channel. In Ubuntu's packaged Caddy service, the default root path is shown below. Use the service's actual data directory if customized. Run on Gateway after the first TLS request generates the CA:

```bash
sudo openssl x509 -in /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt \
  -noout -fingerprint -sha256
sudo install -m 0644 -o "$(id -un)" \
  /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt "$HOME/netpro-lab-ca.crt"
```

Copy this public file to Client as `~/netpro-lab-ca.crt` over SSH. Compare fingerprints, then check the data route and probe HTTPS with certificate validation enabled:

```bash
ip route get 192.168.80.28
openssl x509 -in "$HOME/netpro-lab-ca.crt" -noout -fingerprint -sha256
for host in target.netpro.test control.netpro.test; do
  curl --http1.1 --fail --max-time 8 --noproxy '*' \
    --cacert "$HOME/netpro-lab-ca.crt" \
    --resolve "$host:443:192.168.80.28" "https://$host/"
  printf '\n'
done
```

Expected output is `NetPro target` and `NetPro control`. Check that the route uses the Client data interface and that the TAP mirror counters rise while the probes run. For Chromium, arrange matching lab DNS and trust the lab CA on that testing profile. [Caddy internal TLS documentation](https://caddyserver.com/docs/caddyfile/directives/tls)

## 7. Acceptance and release dependencies

From a clean boot, verify Management, broker and schema; then verify Policy Server policy sync and NPB counters; then verify both HTTPS hostnames. Log in to the dashboard, validate a test-only CSV, confirm publication, and verify it reaches Policy Server. Remove the imported rules and verify the original policy baseline. Use [the operator guide](operator-and-deployment-guide.md) for the observed browser and monitoring outcomes.

The public repository has operational notes and integration snapshots. Reproducing the exact deployed stack from a new installation still needs the following approved release inputs:

| Input | Required contents |
| --- | --- |
| Management build | Backend and Frontend release revisions with dependencies locked, schema from an empty DB, administrator bootstrap, service units, config templates, Kafka/ZooKeeper and monitoring setup |
| NPB and Policy Server builds | Pinned source and dependency revisions or verified packages, build recipe, runtime units, machine-specific configuration template, and compatibility record |
| Release manifest | SHA-256 checksums, installation order, permitted artifact access, and tested OS versions |

Verify the signed release and listed checksums before installing. The commands in this guide establish a fresh lab network and HTTPS baseline. Completing the application stage requires those inputs and a clean-host run that passes the acceptance checks.
## Direct bridge option

After the base services are running, see [Direct bridge lab](direct-bridge-lab.md) to reproduce the `.247` forwarding and passive monitoring profile. The [.80 and .247 comparison](../evidence/direct-path-comparison.json) records the two reference layouts separately.
