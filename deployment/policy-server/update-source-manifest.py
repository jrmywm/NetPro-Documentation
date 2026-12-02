#!/usr/bin/env python3
"""Refresh hashes for the current local Policy Server source build kit."""
import hashlib
import json
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
source = repo / "lab" / "Implementation" / "thesis-stack" / "browser-deployed-source" / "policy"
historical = json.loads((source / "SOURCE-MANIFEST.json").read_text(encoding="utf-8"))
sources = {
    name: hashlib.sha256((source / name).read_bytes()).hexdigest()
    for name in sorted(historical["sources"])
}
manifest = {
    "bundle_version": "2026.12.02",
    "source_root": "lab/Implementation/thesis-stack/browser-deployed-source/policy",
    "sources": sources,
    "historical_snapshot": {
        "manifest_path": "lab/Implementation/thesis-stack/browser-deployed-source/policy/SOURCE-MANIFEST.json",
        "candidate_binary_sha256": historical["candidate_binary_sha256"],
        "note": "Historical candidate value only; its recorded source hashes do not match all current local source files.",
    },
    "active_reference_binary_sha256": "d75660aa33ebfe57b9412f384e682ccdff904fa4be32537fec4f69be4e2167a9",
    "active_binary_in_public_package": False,
}
destination = Path(__file__).with_name("SOURCE-MANIFEST.json")
destination.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(f"Wrote {destination.relative_to(repo)} with {len(sources)} current source hashes.")
