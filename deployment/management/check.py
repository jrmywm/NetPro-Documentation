"""Check a local Management installation over HTTPS without changing any policies."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import ssl
from urllib.error import HTTPError
from urllib.request import urlopen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=3443)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    context = ssl.create_default_context(cafile=str(root / "tls/server.crt"))
    assets = json.loads((root / "dashboard-checksums.json").read_text(encoding="utf-8"))
    entrypoints = {"/": assets["index.html"], "/dashboard/imports": assets["index.html"]}
    entrypoints.update({f"/{file}": checksum for file, checksum in assets.items()
                        if file.startswith("static/js/main.") and file.endswith(".js")})
    url = f"https://localhost:{args.port}"
    for path, checksum in entrypoints.items():
        with urlopen(url + path, context=context, timeout=10) as response:
            if sha256(response.read()).hexdigest() != checksum:
                parser.exit(1, f"Unexpected response body at {path}\n")
            print(f"PASS {path} HTTPS 200, frozen asset checksum")
    path = "/api/ps/csv-imports"
    try:
        with urlopen(url + path, context=context, timeout=10) as response:
            status = response.status
    except HTTPError as error:
        status = error.code
    if status != 401:
        parser.exit(1, f"Expected HTTP 401 at {path}, got {status}\n")
    print(f"PASS {path} HTTPS 401 without credentials")


if __name__ == "__main__":
    main()
