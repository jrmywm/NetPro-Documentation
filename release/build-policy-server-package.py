#!/usr/bin/env python3
"""Assemble the Policy Server source-build candidate bundle and SHA-256 files."""
from __future__ import annotations

import hashlib
import json
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACKAGE_DIR = ROOT / "release" / "packages"
VERSION = "2026.12.02"
NAME = f"netpro-policy-server-candidate-{VERSION}"
BUNDLE = PACKAGE_DIR / f"{NAME}.tar.gz"
BINARY = ROOT / "deployment" / "policy-server" / "artifacts" / "netpro-policy-server"
POLICY = ROOT / "deployment" / "policy-server"
SOURCE = ROOT / "lab" / "Implementation" / "thesis-stack" / "browser-deployed-source" / "policy"

if not BINARY.is_file():
    raise SystemExit(f"Candidate binary has not been built: {BINARY}")

def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()

PACKAGE_DIR.mkdir(parents=True, exist_ok=True)
binary_hash = sha256(BINARY)
(POLICY / "artifacts" / "netpro-policy-server.sha256").write_text(
    f"{binary_hash}  netpro-policy-server\n", encoding="ascii"
)

paths = [
    POLICY / "build.sh",
    POLICY / "install.sh",
    POLICY / "prepare-portable-source.py",
    POLICY / "SOURCE-MANIFEST.json",
    POLICY / "config.cfg.example",
    POLICY / "policy-server.env.example",
    POLICY / "netpro-policy-server.service",
    POLICY / "artifacts" / "netpro-policy-server",
    POLICY / "artifacts" / "netpro-policy-server.sha256",
    ROOT / "deployment" / "npb" / "install-dpdk.sh",
]
paths.extend(sorted(p for p in SOURCE.iterdir() if p.is_file()))

with tarfile.open(BUNDLE, "w:gz", format=tarfile.PAX_FORMAT) as archive:
    root_name = f"{NAME}/"
    for path in paths:
        if not path.is_file():
            raise SystemExit(f"Missing package input: {path}")
        if path == BINARY:
            arcname = root_name + "deployment/policy-server/artifacts/netpro-policy-server"
        elif path.name == "install-dpdk.sh":
            arcname = root_name + "deployment/policy-server/install-dpdk.sh"
        elif POLICY in path.parents:
            arcname = root_name + "deployment/policy-server/" + path.relative_to(POLICY).as_posix()
        else:
            arcname = root_name + "deployment/policy-server/source/" + path.name
        info = archive.gettarinfo(str(path), arcname)
        if path in (BINARY, POLICY / "build.sh", POLICY / "install.sh", POLICY / "prepare-portable-source.py", ROOT / "deployment" / "npb" / "install-dpdk.sh"):
            info.mode = 0o755
        with path.open("rb") as stream:
            archive.addfile(info, stream)

bundle_hash = sha256(BUNDLE)
(PACKAGE_DIR / f"{NAME}.tar.gz.sha256").write_text(
    f"{bundle_hash}  {NAME}.tar.gz\n", encoding="ascii"
)
(PACKAGE_DIR / f"{NAME}.binary.sha256").write_text(
    f"{binary_hash}  netpro-policy-server\n", encoding="ascii"
)
metadata = {
    "package": NAME,
    "package_sha256": bundle_hash,
    "binary": "deployment/policy-server/artifacts/netpro-policy-server",
    "binary_sha256": binary_hash,
    "source_manifest": "deployment/policy-server/SOURCE-MANIFEST.json",
    "baseline_manifest_artifact": None,
    "active_reference_binary_included": False,
    "runtime_tested": False,
    "source_root": "lab/Implementation/thesis-stack/browser-deployed-source/policy",
    "build_target": "Ubuntu 20.04 x86_64, DPDK 22.11.2",
}
(ROOT / "release" / "policy-server-candidate.json").write_text(
    json.dumps(metadata, indent=2) + "\n", encoding="utf-8"
)
print(f"Created {BUNDLE.relative_to(ROOT)}")
print(f"SHA-256 {bundle_hash}  {BUNDLE.name}")
print(f"SHA-256 {binary_hash}  netpro-policy-server")
