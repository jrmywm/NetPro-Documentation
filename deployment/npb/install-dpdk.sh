#!/usr/bin/env bash
set -euo pipefail

version=22.11.2
archive=dpdk-${version}.tar.xz
checksum=af64bdda15087ff8d429894b9ea6cbbbb6ee7a932bdb344f82b0dc366379a2d4

if [[ $EUID -ne 0 ]]; then
  echo 'Run as root after installing build-essential, meson, ninja-build, pkg-config, python3-pyelftools and libnuma-dev.' >&2
  exit 2
fi
if command -v pkg-config >/dev/null && [[ $(pkg-config --modversion libdpdk 2>/dev/null || true) == "$version" ]]; then
  echo "DPDK $version already installed."
  exit 0
fi
if pkg-config --exists libdpdk 2>/dev/null; then
  echo 'A different DPDK version is installed. Review its removal before installing the pinned version.' >&2
  exit 1
fi

work=$(mktemp -d)
[[ $work == /tmp/* ]] || { echo 'Unexpected temporary build path.' >&2; exit 1; }
trap 'rm -rf -- "$work"' EXIT
cd -- "$work"
curl -fLSs --connect-timeout 15 --max-time 600 --retry 2 \
  "https://fast.dpdk.org/rel/$archive" -o "$archive"
printf '%s  %s\n' "$checksum" "$archive" | sha256sum -c -
tar -xf "$archive"
cd -- "dpdk-stable-$version"
meson setup build -Dplatform=generic -Dtests=false
ninja -C build
ninja -C build install
ldconfig
[[ $(pkg-config --modversion libdpdk) == "$version" ]] || {
  echo 'Installed DPDK version did not match the pinned version.' >&2
  exit 1
}
