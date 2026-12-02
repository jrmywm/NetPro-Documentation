#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
checksum=1f063cd67463dd3bb5a5e06e7a1c2278db84bfc836a634fac7c9a005de66a42ac00b32f5e9bbdd22086605f73659efd4ce5bd1185196b02a743be0898daac55d
archive=.cache/kafka.tgz
if [[ -f $archive ]]; then
    printf '%s  %s\n' "$checksum" "$archive" | sha512sum -c -
    exit 0
fi

mkdir -p .cache
download=$(mktemp .cache/kafka.XXXXXX)
trap 'rm -f -- "$download"' EXIT
curl -fLSs --connect-timeout 15 --max-time 600 --retry 2 \
    https://archive.apache.org/dist/kafka/3.6.1/kafka_2.13-3.6.1.tgz -o "$download"
printf '%s  %s\n' "$checksum" "$download" | sha512sum -c -
mv -- "$download" "$archive"
