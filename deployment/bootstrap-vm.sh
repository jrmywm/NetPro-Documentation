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
are configured. This package does not include the Policy Server executable.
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
    unit=/etc/systemd/system/netpro-direct-bridge-lab.service
    if [[ -e $unit ]]; then
      if ! grep -Fq "link set dev $nic up" "$unit" || \
         ! grep -Fq "Description=NetPro direct bridge lab ($profile)" "$unit"; then
        echo "Existing lab unit uses a different NIC or role. Inspect $unit before continuing." >&2
        exit 1
      fi
      systemctl enable --now netpro-direct-bridge-lab.service
    else
      bash "$repo_root/lab/Testing/direct-bridge/install-guest-profile.sh" "$profile" "$nic"
    fi
    systemctl is-active netpro-direct-bridge-lab.service
    ;;
  npb)
    apt-get install -y git openssh-server curl ca-certificates build-essential meson ninja-build \
      pkg-config python3-pyelftools libnuma-dev libcurl4 libjansson4
    systemctl enable --now ssh
    bash "$repo_root/deployment/npb/install-dpdk.sh"
    if [[ -e /opt/netpro/npb/netpro-npb ]]; then
      printf '%s  %s\n' \
        '977736f0989f396a9401c8fe3e487271bf1f978dc778c10b1d88e590b9bae46f' \
        /opt/netpro/npb/netpro-npb | sha256sum -c -
      echo 'Pinned NPB executable already staged; existing configuration was preserved.'
    else
      bash "$repo_root/deployment/npb/install.sh"
    fi
    echo 'Next: edit /var/lib/netpro/npb/config/config.cfg and /etc/netpro/npb.env.'
    echo 'Check mirror adapter order and device IDs before enabling netpro-npb.'
    ;;
esac
