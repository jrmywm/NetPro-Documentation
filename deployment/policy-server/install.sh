#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -ne 0 || $# -ne 1 ]]; then
  echo 'Usage: sudo bash install.sh /path/to/netpro-policy-server' >&2
  exit 2
fi
binary=$1
[[ -x $binary ]] || { echo "Executable not found: $binary" >&2; exit 1; }
if systemctl is-active --quiet netpro-policy.service 2>/dev/null; then
  echo 'netpro-policy.service is already active. This installer is for an isolated, clean VM.' >&2
  exit 1
fi
if [[ -n $(systemctl show -p FragmentPath --value netpro-policy.service 2>/dev/null || true) ]]; then
  echo 'An existing netpro-policy.service unit is installed. Preserve it and use the old-VM guide.' >&2
  exit 1
fi
for path in /etc/systemd/system/netpro-policy-server.service \
  /etc/netpro/policy-server.env /opt/netpro/policy-server/netpro-policy-server \
  /var/lib/netpro-policy-server; do
  if [[ -e $path || -L $path ]]; then
    echo "Existing Policy Server state at $path. Preserve it and use the old-VM guide." >&2
    exit 1
  fi
done

install -d -m 0755 /opt/netpro/policy-server /etc/netpro \
  /var/lib/netpro-policy-server/config /var/lib/netpro-policy-server/logs \
  /var/lib/netpro-policy-server/stats
install -m 0755 "$binary" /opt/netpro/policy-server/netpro-policy-server
install -m 0640 config.cfg.example /var/lib/netpro-policy-server/config/config.cfg
install -m 0640 policy-server.env.example /etc/netpro/policy-server.env
install -m 0644 netpro-policy-server.service /etc/systemd/system/netpro-policy-server.service
systemctl daemon-reload
echo 'Policy Server build staged. Review PCI/core, API, Kafka, database, and SNMP settings.'
echo 'The service was not enabled or started.'
