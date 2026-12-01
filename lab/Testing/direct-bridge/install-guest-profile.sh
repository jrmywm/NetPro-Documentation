#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || $EUID != 0 || ! $2 =~ ^[[:alnum:]_-]+$ ]]; then
  echo 'Usage: sudo bash install-guest-profile.sh {client|server|monitor} INTERFACE' >&2
  exit 2
fi
role=$1
nic=$2
ip link show dev "$nic" >/dev/null
ip_bin=$(command -v ip)
case "$role" in
  client) address=172.26.247.11/24 ;;
  server) address=172.26.247.12/24; caddy_bin=$(command -v caddy) ;;
  monitor) address='' ;;
  *) echo 'Unknown role' >&2; exit 2 ;;
esac
unit=netpro-direct-bridge-lab.service
destination=/etc/systemd/system/$unit
[[ ! -e $destination ]] || { echo "$destination already exists. Review the existing profile first." >&2; exit 1; }
if [[ -n $(ip -4 -o address show dev "$nic" scope global) ]]; then
  echo "$nic already has an IPv4 address. Use a dedicated adapter." >&2
  exit 1
fi
{
  printf '[Unit]\nDescription=NetPro direct bridge lab (%s)\nAfter=network.target\n\n[Service]\n' "$role"
  if [[ $role == server ]]; then
    printf 'Type=simple\n'
  else
    printf 'Type=oneshot\nRemainAfterExit=yes\n'
  fi
  printf 'ExecStartPre=%s link set dev %s up\n' "$ip_bin" "$nic"
  if [[ -n $address ]]; then
    printf 'ExecStartPre=%s address add %s dev %s\n' "$ip_bin" "$address" "$nic"
    printf 'ExecStopPost=-%s address del %s dev %s\n' "$ip_bin" "$address" "$nic"
  fi
  if [[ $role == server ]]; then
    printf 'ExecStart=%s respond --listen 172.26.247.12:18080 --body "NetPro direct bridge"\n' "$caddy_bin"
  else
    printf 'ExecStart=/usr/bin/true\n'
  fi
  printf '\n[Install]\nWantedBy=multi-user.target\n'
} > "$destination"
systemctl daemon-reload
systemctl enable --now "$unit"
systemctl is-active "$unit"
