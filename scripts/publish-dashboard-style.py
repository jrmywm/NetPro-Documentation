"""Deploy a built NetPro frontend as a new lab release and retain the previous one."""
import argparse
import datetime
from getpass import getpass
import os
from pathlib import Path
import shlex
import subprocess
import tempfile

import paramiko

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / 'lab/Implementation/recovered-theses/frontend-candidate/build'
CONFIG = '/etc/nginx/conf.d/netpro-frontend.conf'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('management_host', help='Management VM SSH hostname or IP')
    args = parser.parse_args()
    password = os.environ.get('NETPRO_LAB_PASSWORD') or getpass('Lab SSH password: ')
    tag = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    release = f'/var/www/netpro-dashboard-{tag}'
    upload = f'/home/netpro/netpro-dashboard-{tag}.tgz'
    backup = f'/var/backups/netpro-dashboard-{tag}.nginx'
    if not (BUILD / 'index.html').is_file():
        raise RuntimeError('Production build is missing')
    local = Path(tempfile.gettempdir()) / f'netpro-dashboard-{tag}.tgz'
    subprocess.run(['tar.exe', '-czf', str(local), '-C', str(BUILD), '.'], check=True)

    with paramiko.SSHClient() as session:
        session.load_system_host_keys()
        session.connect(args.management_host, username='netpro', password=password,
                        look_for_keys=False, allow_agent=False, timeout=8)

        def run(command, privileged=False):
            if privileged:
                command = "sudo -S -p '' sh -c " + shlex.quote(command)
            stdin, stdout, stderr = session.exec_command(command, timeout=45)
            if privileged:
                stdin.write(password + '\n')
                stdin.flush()
            output, error = stdout.read().decode(), stderr.read().decode()
            if stdout.channel.recv_exit_status():
                raise RuntimeError(output + error)
            return output.strip()

        with session.open_sftp() as sftp:
            sftp.put(str(local), upload)
        script = fr"""set -eu
config={CONFIG}
release={release}
backup={backup}
upload={upload}
test ! -e "$release" && test ! -e "$backup"
old=$(sed -nE 's/^[[:space:]]*root (\/var\/www\/[a-zA-Z0-9_-]+);[[:space:]]*$/\1/p' "$config")
test -n "$old"
test -s "$old/index.html"
mkdir -m 0755 "$release"
tar --no-same-owner -xzf "$upload" -C "$release"
test -s "$release/index.html"
js=$(find "$release/static/js" -maxdepth 1 -name 'main.*.js' -print)
test -f "$js"
bundle=$(basename "$js")
grep -q 'Network overview' "$js"
css=$(find "$release/static/css" -maxdepth 1 -name 'main.*.css' -print)
test -f "$css"; grep -q 'netpro-shell' "$css"
css_bundle=$(basename "$css")
status() {{ curl --insecure --silent --show-error --max-time 5 --output /dev/null --write-out '%{{http_code}}' "https://127.0.0.1:3005$1"; }}
npb=$(status /api/npb/npbs)
ps=$(status /api/ps/pss)
enforcement=$(status /api/enforcement-settings)
test "$npb" = 200 && test "$ps" = 200 && test "$enforcement" = 401
cp -p "$config" "$backup"
rollback() {{
  cp -p "$backup" "$config"
  nginx -t && systemctl reload nginx
}}
trap 'rollback' EXIT
sed -i "s|root $old;|root $release;|" "$config"
nginx -t
systemctl reload nginx
attempt=0
until curl --insecure --fail --silent --max-time 4 https://127.0.0.1:3005/ | grep -Fq "$bundle"; do
  attempt=$((attempt+1))
  if test "$attempt" -ge 12; then
    printf 'The new bundle did not appear after nginx reload: %s\n' "$bundle" >&2
    exit 1
  fi
  sleep 1
done
for path in / /dashboard /dashboard/npb /dashboard/ps /dashboard/npbView /dashboard/psView /dashboard/blocklist /dashboard/imports /dashboard/enforcement; do
  if ! curl --insecure --fail --silent --show-error --max-time 6 "https://127.0.0.1:3005$path" | grep -Fq "$bundle"; then
    printf 'New bundle missing from %s\n' "$path" >&2
    exit 1
  fi
  printf '%s -> new bundle\n' "$path"
done
test "$(status "/static/js/$bundle")" = 200
test "$(status "/static/css/$css_bundle")" = 200
test "$(status /api/npb/npbs)" = "$npb"
test "$(status /api/ps/pss)" = "$ps"
test "$(status /api/enforcement-settings)" = "$enforcement"
trap - EXIT
printf 'release=%s\nprevious=%s\nbackup=%s\nNPB=%s PS=%s Enforcement unauthenticated=%s\n' "$release" "$old" "$backup" "$npb" "$ps" "$enforcement"
"""
        print(run(script, privileged=True))


if __name__ == '__main__':
    main()
