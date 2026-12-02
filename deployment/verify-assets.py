"""Check the frozen dashboard and native artifacts against the release manifest."""

import argparse
from hashlib import sha256
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent


def digest(path):
    with path.open("rb") as handle:
        checksum = sha256()
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            checksum.update(block)
        return checksum.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy-artifact", type=Path, help="Optional Policy Server binary from the component owner")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "release/frozen-baseline.json").read_text(encoding="utf-8"))
    components = manifest["components"]
    dashboard = components["dashboard"]
    dashboard_assets = json.loads((ROOT / dashboard["asset_checksums"]).read_text(encoding="utf-8"))
    expected = {ROOT / dashboard["assets"] / path: checksum for path, checksum in dashboard_assets.items()}
    npb = components["npb"]
    expected[ROOT / npb["artifact"]] = npb["observed_process_sha256"]
    expected.update({ROOT / "deployment/npb/source" / path: checksum
                     for path, checksum in npb["source_sha256"].items()})
    backend = components["management_backend"]
    expected[ROOT / "deployment/management/backend/package-lock.json"] = backend["observed_lockfile_sha256"]
    expected[ROOT / "deployment/management/schema.sql"] = backend["schema_only_sha256"]
    if args.policy_artifact:
        expected[args.policy_artifact] = components["policy_server"]["observed_process_sha256"]
    for path, checksum in expected.items():
        if not path.is_file() or digest(path) != checksum:
            parser.exit(1, f"Missing or mismatched artifact: {path}\n")
    print(f"PASS {len(expected)} file checksums against {manifest['release']}")


if __name__ == "__main__":
    main()
