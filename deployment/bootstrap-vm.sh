#!/usr/bin/env bash
# Run from a checkout of this repository on each Ubuntu guest.
set -euo pipefail

repo_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)

usage() {
  cat <<'EOF'
Usage: sudo bash deployment/bootstrap-vm.sh ROLE [DATA_NIC]
       bash deployment/bootstrap-vm.sh ROLE [DATA_NIC] --plan

Roles:
  management       Dashboard, backend, PostgreSQL and Kafka on Ubuntu 24.04
  client NIC       Direct .247 client on Ubuntu 24.04
  gateway NIC      Direct .247 Caddy endpoint on Ubuntu 24.04
  monitor NIC      Passive .247 monitor adapter on Ubuntu 20.04/24.04
  npb              Stage pinned NPB binary and config on Ubuntu 20.04

Use the VM's dedicated data NIC, identified by its VMware MAC address.
The NPB service is staged but not started until its local IDs and adapters
are configured. Installer is for fresh VMs and refuses existing NetPro state.
This package does not include the Policy Server executable.
EOF
}

if [[ ${1:-} == --help || ${1:-} == -h ]]; then usage; exit 0; fi
role=${1:-}
nic=${2:-}
plan=false
if [[ $nic == --plan ]]; then nic=; plan=true; fi
if [[ ${3:-} == --plan ]]; then plan=true; fi
if [[ $# -gt 3 || ( $# -eq 3 && ${3:-} != --plan ) ]]; then usage >&2; exit 2; fi
case $role in
  management|npb) [[ -z $nic ]] || { usage >&2; exit 2; } ;;
  client|gateway|monitor)
    [[ $nic =~ ^[[:alnum:]_-]+$ ]] || { usage >&2; exit 2; }
    ;;
  *) usage >&2; exit 2 ;;
esac

if [[ $plan == true ]]; then
  printf 'Role: %s\nRepository: %s\n' "$role" "$repo_root"
  if [[ -n $nic ]]; then printf 'Dedicated data NIC: %s\n' "$nic"; fi
  case $role in
    management) echo 'Install Docker/Compose, verify assets, prepare local secrets, start stack, run HTTPS check.' ;;
    client) echo 'Install SSH/curl, set 172.26.247.11/24 on the data NIC, enable persistent lab profile.' ;;
    gateway) echo 'Install SSH/Caddy, set 172.26.247.12/24 on the data NIC, enable local HTTP endpoint.' ;;
    monitor) echo 'Install SSH/tcpdump, enable data NIC without IPv4 for passive capture.' ;;
    npb) echo 'Install DPDK 22.11.2 and NPB binary; leave service disabled pending local configuration.' ;;
  esac
  exit 0
fi

if [[ $EUID -ne 0 || ! -f /etc/os-release ]]; then
  echo 'Run as root on an Ubuntu VM: sudo bash deployment/bootstrap-vm.sh ...' >&2
  exit 2
fi
. /etc/os-release
if [[ ${ID:-} != ubuntu ]]; then echo 'This installer expects Ubuntu.' >&2; exit 1; fi
case $role in
  management|client|gateway) expected=24.04 ;;
  npb) expected=20.04 ;;
  monitor) expected=any ;;
esac
if [[ $expected != any && ${VERSION_ID:-} != "$expected" ]]; then
  printf 'Expected Ubuntu %s for %s; found %s. Review the guide before installing.\n' \
    "$expected" "$role" "${VERSION_ID:-unknown}" >&2
  exit 1
fi
if [[ $role == npb && $(uname -m) != x86_64 ]]; then
  echo 'The pinned NPB binary requires x86_64.' >&2
  exit 1
fi

# Check existing installations before apt or systemd changes. An older VM
# needs a reviewed migration, not an automatic fresh-install bootstrap.
case $role in
  management)
    if [[ -e $repo_root/deployment/management/.env || \
          -e $repo_root/deployment/management/tls || \
          -e /var/lib/docker/volumes/netpro-management_database || \
          -e /etc/systemd/system/netpro-backend.service || \
          -e /etc/systemd/system/netpro-kafka.service ]] || \
       systemctl is-active --quiet netpro-backend.service 2>/dev/null || \
       systemctl is-active --quiet netpro-kafka.service 2>/dev/null; then
      echo 'Existing Management state found. Stop: back up and review the old VM before migration.' >&2
      exit 1
    fi
    ;;
  client|gateway|monitor)
    if [[ -e /etc/systemd/system/netpro-direct-bridge-lab.service ]]; then
      echo 'Existing NetPro lab unit found. Stop: inspect the old NIC and service before migration.' >&2
      exit 1
    fi
    if command -v ip >/dev/null; then
      ip link show dev "$nic" >/dev/null || {
        echo "NIC $nic does not exist. Match the VMware MAC address first." >&2
        exit 1
      }
    fi
    if command -v ip >/dev/null && [[ -n $(ip -4 -o address show dev "$nic" scope global) ]]; then
      echo "NIC $nic already has an IPv4 address. Stop: use a dedicated data NIC." >&2
      exit 1
    fi
    ;;
  npb)
    if systemctl is-active --quiet netpro-npb.service 2>/dev/null; then
      echo 'An NPB service is already running. Stop: review it before migration.' >&2
      exit 1
    fi
    for path in /etc/systemd/system/netpro-npb.service /etc/netpro/npb.env \
      /opt/netpro/npb/netpro-npb /var/lib/netpro/npb/config/config.cfg; do
      if [[ -e $path || -L $path ]]; then
        echo "Existing NPB installation at $path. Stop: review it before migration." >&2
        exit 1
      fi
    done
    if command -v pkg-config >/dev/null && pkg-config --exists libdpdk 2>/dev/null && \
       [[ $(pkg-config --modversion libdpdk) != 22.11.2 ]]; then
      echo 'A different DPDK version is installed. Review it before migration.' >&2
      exit 1
    fi
    ;;
esac

export DEBIAN_FRONTEND=noninteractive
apt-get update
if [[ $role == management || $role == gateway ]]; then
  package=docker-compose-v2
  [[ $role == gateway ]] && package=caddy
  if ! apt-cache show "$package" >/dev/null 2>&1; then
    apt-get install -y software-properties-common
    add-apt-repository -y universe
    apt-get update
  fi
fi
case $role in
  management)
    apt-get install -y git openssh-server curl openssl python3 ca-certificates docker.io docker-compose-v2
    systemctl enable --now ssh docker
    python3 "$repo_root/deployment/verify-assets.py"
    cd -- "$repo_root/deployment/management"
    if [[ ! -e .env && ! -e tls ]]; then
      bash prepare.sh
    elif [[ ! -f .env || ! -s tls/server.crt || ! -s tls/server.key ]]; then
      echo 'Incomplete local Management configuration. Inspect .env and tls/; nothing was replaced.' >&2
      exit 1
    fi
    bash fetch-kafka.sh
    docker compose up -d --build --wait --wait-timeout 180
    python3 check.py
    ;;
  client|gateway|monitor)
    packages=(openssh-server iproute2)
    case $role in
      client) packages+=(curl) ; profile=client ;;
      gateway) packages+=(caddy) ; profile=server ;;
      monitor) packages+=(tcpdump) ; profile=monitor ;;
    esac
    apt-get install -y "${packages[@]}"
    systemctl enable --now ssh
    bash "$repo_root/lab/Testing/direct-bridge/install-guest-profile.sh" "$profile" "$nic"
    systemctl is-active netpro-direct-bridge-lab.service
    ;;
  npb)
    apt-get install -y git openssh-server curl ca-certificates build-essential meson ninja-build \
      pkg-config python3-pyelftools libnuma-dev libcurl4 libjansson4
    systemctl enable --now ssh
    bash "$repo_root/deployment/npb/install-dpdk.sh"
    bash "$repo_root/deployment/npb/install.sh"
    echo 'Next: edit /var/lib/netpro/npb/config/config.cfg and /etc/netpro/npb.env.'
    echo 'Check mirror adapter order and device IDs before enabling netpro-npb.'
    ;;
esac
