#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

binary=artifacts/netpro-npb
printf '%s  %s\n' '977736f0989f396a9401c8fe3e487271bf1f978dc778c10b1d88e590b9bae46f' "$binary" | sha256sum --check -
if [[ ${1:-} == --verify ]]; then
    exit 0
fi
if [[ $# -ne 0 || $EUID -ne 0 ]]; then
    echo "Usage: bash install.sh --verify, or sudo bash install.sh on a fresh NPB VM." >&2
    exit 2
fi

for path in /etc/systemd/system/netpro-npb.service /etc/netpro/npb.env \
    /opt/netpro/npb/netpro-npb /var/lib/netpro/npb/config/config.cfg; do
    if [[ -e $path || -L $path ]]; then
        echo "Existing NetPro file at $path. Preserve the installation and use the release rollback procedure." >&2
        exit 1
    fi
done

if [[ $(uname -m) != x86_64 ]]; then
    echo "The pinned NPB artifact requires x86_64." >&2
    exit 1
fi
export LC_ALL=C
dependencies=$(ldd "$binary")
if [[ $dependencies == *"not found"* ]]; then
    printf '%s\n' "$dependencies" >&2
    exit 1
fi

install -d -m 0755 /opt/netpro/npb /etc/netpro /var/lib/netpro/npb/{config,logs,stats}
install -m 0755 "$binary" /opt/netpro/npb/netpro-npb
install -m 0640 npb.cfg.example /var/lib/netpro/npb/config/config.cfg
install -m 0640 npb.env.example /etc/netpro/npb.env
install -m 0644 netpro-npb.service /etc/systemd/system/netpro-npb.service
systemctl daemon-reload
echo "NPB staged. Complete config.cfg and npb.env before enabling the service."
