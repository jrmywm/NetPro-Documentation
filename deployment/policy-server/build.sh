#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
source_dir=${NETPRO_POLICY_SOURCE_DIR:-"$script_dir/source"}
if [[ ! -d $source_dir ]]; then
  source_dir=$(cd -- "$script_dir/../../lab/Implementation/thesis-stack/browser-deployed-source/policy" && pwd)
fi
manifest_path="$script_dir/SOURCE-MANIFEST.json"
output=${1:-"$script_dir/out/netpro-policy-server"}
if [[ $output != /* ]]; then output="$PWD/$output"; fi

if [[ -e $output ]]; then
  echo "Refusing to overwrite existing output: $output" >&2
  exit 1
fi
for command_name in gcc pkg-config python3 ldd; do
  command -v "$command_name" >/dev/null 2>&1 || {
    echo "Missing build tool: $command_name" >&2
    exit 2
  }
done

python3 - "$source_dir" "$manifest_path" <<'PY'
import hashlib, json, pathlib, sys
source = pathlib.Path(sys.argv[1])
manifest = json.loads(pathlib.Path(sys.argv[2]).read_text())
for name, expected in manifest["sources"].items():
    actual = hashlib.sha256((source / name).read_bytes()).hexdigest()
    if actual != expected:
        raise SystemExit(f"Source checksum mismatch: {name}: {actual} != {expected}")
print(f"Source manifest verified: {len(manifest['sources'])} files")
PY

dpdk_version=$(pkg-config --modversion libdpdk 2>/dev/null || true)
if [[ $dpdk_version != 22.11.2 ]]; then
  echo "Expected DPDK 22.11.2; found ${dpdk_version:-not installed}. See docs/executable-packages.md." >&2
  exit 1
fi
for package in libdpdk libcurl jansson sqlite3 rdkafka; do
  pkg-config --exists "$package" || {
    echo "Missing pkg-config dependency: $package" >&2
    exit 1
  }
done

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/source"
cp -a "$source_dir/." "$work/source/"
cp "$manifest_path" "$work/source/SOURCE-MANIFEST.json"
python3 "$script_dir/prepare-portable-source.py" "$work/source"

cd "$work/source"
packages=(libdpdk libcurl jansson sqlite3 rdkafka)
cflags=$(pkg-config --cflags "${packages[@]}")
libs=$(pkg-config --libs "${packages[@]}")
# The flags returned by pkg-config are intentionally split into compiler arguments.
# shellcheck disable=SC2086
gcc -O1 -g -pthread $cflags -Dmain=archived_main -c packet-processor.c -o processor.o
# shellcheck disable=SC2086
gcc -O1 -g -pthread -DALLOW_EXPERIMENTAL_API $cflags \
  policyServer.c rafie_lookup.c snmp_reporter.c thesis_monitoring.c \
  thesis_dataplane.c quicFunctions.c processor.o \
  -o netpro-policy-server $libs -lcrypto

if ldd netpro-policy-server | grep -q 'not found'; then
  ldd netpro-policy-server >&2
  echo 'Build has unresolved shared-library dependencies.' >&2
  exit 1
fi
mkdir -p "$(dirname -- "$output")"
install -m 0755 netpro-policy-server "$output"
sha256sum "$output"
echo "Built from the source snapshot with the package portability patch: $output"
