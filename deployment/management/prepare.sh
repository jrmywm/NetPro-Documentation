#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
umask 077
if [[ -e .env || -e tls ]]; then
    echo "Existing .env or tls directory found; keep those files and review them before continuing." >&2
    exit 1
fi
command -v openssl >/dev/null
mkdir tls
openssl req -x509 -newkey rsa:3072 -sha256 -days 365 -nodes \
    -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' \
    -keyout tls/server.key -out tls/server.crt
{
    sed '/=$/d' .env.example
    printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'NETPRO_JWT_SECRET=%s\n' "$(openssl rand -hex 32)"
    printf 'NETPRO_BULK_IMPORT_TOKEN=%s\n' "$(openssl rand -hex 32)"
} > .env
echo "Local lab configuration and TLS certificate are ready."
