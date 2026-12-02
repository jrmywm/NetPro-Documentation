# Promoted browser QUIC source snapshot

This directory retains the local Policy Server source snapshot and the historical candidate build metadata. Several source/header hashes no longer match the adjacent historical `SOURCE-MANIFEST.json`; do not treat its candidate binary hash as a checksum for the current files or as the active reference executable. The release build kit records the hashes of the current local files in [`deployment/policy-server/SOURCE-MANIFEST.json`](../../../../deployment/policy-server/SOURCE-MANIFEST.json).

The browser Initial capture fixtures used by the sanitizer gate remain local. The gate C source is retained. Historical build commands are recorded in `../build-browser-reassembly.py` and `../build-browser-npb.py`; paths to original dependency headers/libraries are lab-specific. Executables are not included in Git. The public package has its own build recipe, environment/database-path portability edits, and no prebuilt enforcement binary.
