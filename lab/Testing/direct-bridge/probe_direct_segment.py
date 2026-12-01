"""Check forwarding and passive unicast visibility on isolated NetPro lab NICs."""

from contextlib import ExitStack
from datetime import datetime, timezone
import json
from math import ceil
import os
from pathlib import Path
import re
import shlex
import time
from uuid import uuid4

import paramiko

USERNAME = 'netpro'
CLIENT = '172.26.247.11'
SERVER = '172.26.247.12'
PORT = 10443
HOST = 'direct-netpro.test'
DEVICES = {
    'client': ('39', '00:50:56:1f:9a:01'),
    'server': ('37', '00:50:56:1f:9a:02'),
    'monitor': ('31', '00:50:56:1f:9a:03'),
}


def remote(ssh, command, password=None, timeout=20):
    if password is not None:
        command = "sudo -S -p '' sh -c " + shlex.quote(command)
    stdin, stdout, stderr = ssh.exec_command(command, timeout=timeout)
    if password is not None:
        stdin.write(password + '\n')
        stdin.flush()
    return stdout, stderr


def run(ssh, command, password=None, timeout=20):
    stdout, stderr = remote(ssh, command, password, timeout)
    output = stdout.read().decode().strip()
    errors = stderr.read().decode().strip()
    if stdout.channel.recv_exit_status():
        raise RuntimeError(f'{command} failed: {errors}')
    return output


def connect(suffix, password):
    ssh = paramiko.SSHClient()
    ssh.load_system_host_keys()
    for attempt in range(12):
        try:
            ssh.connect('192.168.31.' + suffix, username=USERNAME, password=password,
                        allow_agent=False, look_for_keys=False, timeout=5)
            return ssh
        except (OSError, paramiko.ssh_exception.NoValidConnectionsError):
            if attempt == 11:
                raise
            time.sleep(2)


def capture_directory(transport):
    return Path(__file__).with_name('direct-segment-passive-' + transport)


def measure_tcp_latency(client, monitor, interface, password, http, metadata):
    dev = shlex.quote(interface)
    capture_filter = shlex.quote(f'host {CLIENT} and host {SERVER} and tcp port {PORT}')
    request = http.replace('%{http_version}', '%{http_version} %{time_total} %{exitcode}')
    conditions = ('baseline', 'capture', 'capture', 'baseline',
                  'capture', 'baseline', 'baseline', 'capture')
    batch_size = 100
    batches = []

    def promiscuity():
        return json.loads(run(monitor, f'ip -j -d link show dev {dev}'))[0]['promiscuity']

    for index, condition in enumerate(conditions, 1):
        print(f'Batch {index}/{len(conditions)}: {condition}', flush=True)
        with ExitStack() as batch_cleanup:
            if promiscuity() != 0:
                raise RuntimeError('The lab monitor NIC is already in promiscuous mode.')
            if condition == 'capture':
                stdout, stderr = remote(monitor, f'timeout -s INT 6s tcpdump -ni {dev} '
                                        f'-s 128 -w /dev/null {capture_filter}', password)
                batch_cleanup.callback(stdout.channel.close)
                if 'listening on' not in stderr.readline() or promiscuity() == 0:
                    raise RuntimeError('The passive capture did not start.')

            output = run(client, f'for n in $(seq 1 {batch_size}); do {request}; done; true', timeout=12)
            rows = [line.split() for line in output.splitlines()]
            if len(rows) != batch_size:
                raise RuntimeError(f'Expected {batch_size} request records, got {len(rows)}.')
            samples = [{'status': int(code), 'http_version': version,
                        'total_ms': float(elapsed) * 1000, 'curl_exit': int(result)}
                       for code, version, elapsed, result in rows]
            capture_stats = ''
            if condition == 'capture':
                if stdout.channel.exit_status_ready():
                    raise RuntimeError('The capture ended before the request batch completed.')
                stdout.read()
                capture_stats = stderr.read().decode().strip()
                packet_count = re.search(r'(\d+) packets captured', capture_stats)
                if not packet_count or int(packet_count[1]) == 0:
                    raise RuntimeError('The monitor did not capture any matching packets.')
            batches.append({'condition': condition, 'samples': samples, 'capture_stats': capture_stats})

    def summarize(samples):
        success = [r for r in samples if r['status'] == 200 and r['http_version'] == '1.1'
                   and r['curl_exit'] == 0]
        times = sorted(r['total_ms'] for r in success)
        stats = {f'p{p}_ms': round(times[ceil(p / 100 * len(times)) - 1], 3) if times else None
                 for p in (50, 95, 99)}
        return {'http_200': len(success), 'attempted': len(samples), **stats}

    summary = {condition: summarize([sample for batch in batches if batch['condition'] == condition
                                      for sample in batch['samples']])
               for condition in ('baseline', 'capture')}
    for batch in batches:
        batch['summary'] = summarize(batch['samples'])

    started = datetime.now(timezone.utc)
    evidence = Path(__file__).with_name(f'direct-segment-latency-{started:%Y%m%dT%H%M%S%fZ}.json')
    result = {**metadata, 'recorded_utc': started.isoformat(), 'transport': 'HTTP/1.1 over TLS',
              'summary': summary, 'batches': batches}
    with evidence.open('x', encoding='utf-8') as f:
        json.dump(result, f, indent=2)
        f.write('\n')
    for condition, stats in summary.items():
        print(f'{condition}: {stats}', flush=True)
    print(f'evidence: {evidence}', flush=True)


def experiment(transport, latency=False):
    password = os.environ.get('NETPRO_LAB_PASSWORD')
    if not password:
        from getpass import getpass
        password = getpass('NetPro lab SSH password: ')
    root = capture_directory(transport)
    root.mkdir(exist_ok=True)
    token = 'netpro-direct-' + uuid4().hex[:8]
    directory = '/dev/shm/' + token

    with ExitStack() as cleanup:
        management = cleanup.enter_context(connect('35', password))
        ctl = '/usr/local/libexec/netpro-enforcement-settings'
        features = {flag: run(management, f'{ctl} {flag} status') for flag in ('quic', 'firewall')}
        assert features == {'quic': 'off', 'firewall': 'off'}, features
        sessions = {}
        interfaces = {}
        for role, (suffix, mac) in DEVICES.items():
            ssh = cleanup.enter_context(connect(suffix, password))
            sessions[role] = ssh
            devices = json.loads(run(ssh, 'ip -j link show'))
            matches = [d for d in devices if d.get('address') == mac]
            if len(matches) != 1:
                raise RuntimeError(f'{role} test MAC {mac} did not map to exactly one NIC.')
            device = matches[0]
            name = shlex.quote(device['ifname'])
            interfaces[role] = name
            if 'UP' not in device['flags']:
                cleanup.callback(run, ssh, f'ip link set dev {name} down', password)
                run(ssh, f'ip link set dev {name} up', password)
            address = {'client': CLIENT, 'server': SERVER}.get(role)
            if address:
                links = json.loads(run(ssh, f'ip -j -4 address show dev {name}'))
                existing = [entry for link in links for entry in link.get('addr_info', [])
                            if entry.get('local') == address]
                if existing and not any(entry.get('prefixlen') == 24 for entry in existing):
                    raise RuntimeError(f'{role} has an unexpected prefix for {address}.')
                if not existing:
                    run(ssh, f'ip address add {address}/24 dev {name}', password)
                    cleanup.callback(run, ssh, f'ip address del {address}/24 dev {name}', password)
        client, server = sessions['client'], sessions['server']
        run(server, 'test -x /usr/bin/caddy')
        run(sessions['monitor'], 'systemctl is-active netpro-policy')
        query = "SELECT count(*) FROM policies WHERE lower(domain)='direct-netpro.test' OR ip_address='172.26.247.12';"
        assert run(sessions['monitor'], 'sqlite3 /home/ubuntu/NetPro-Policy-Server/policy.db ' +
                   shlex.quote(query), password) == '0'
        queues = {role: run(sessions[role], f"tc qdisc show dev {interfaces[role]}")
                  for role in ('client', 'server')}
        assert all('netem' not in queue for queue in queues.values()), queues

        for ssh in (client, server):
            run(ssh, f'mkdir -m 700 {directory}')
            cleanup.callback(run, ssh, f'rm -f {directory}/cert.pem {directory}/key.pem {directory}/Caddyfile; rmdir {directory}')

        run(server, f'openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN={HOST} '
                    f'-addext subjectAltName=DNS:{HOST} -keyout {directory}/key.pem -out {directory}/cert.pem')
        config = f'''{{
    admin off
    auto_https disable_redirects
}}
https://{HOST}:{PORT} {{
    bind {SERVER}
    tls {directory}/cert.pem {directory}/key.pem
    respond "NetPro isolated LAN test" 200
}}
'''
        run(server, f'printf %s {shlex.quote(config)} > {directory}/Caddyfile')
        cert = run(server, f'cat {directory}/cert.pem')
        run(client, f"printf '%s\\n' {shlex.quote(cert)} > {directory}/cert.pem")
        run(server, f'systemd-run --quiet --unit={token} --property=RuntimeMaxSec=90s '
                    f'--uid={USERNAME} /usr/bin/caddy run --config {directory}/Caddyfile --adapter caddyfile', password)
        cleanup.callback(run, server, f'systemctl stop {token}', password)
        for _ in range(16):
            if f'{SERVER}:{PORT}' in run(server, 'ss -Hlnu'):
                break
            time.sleep(.25)
        else:
            raise RuntimeError(run(server, f'journalctl -u {token} -n 16 --no-pager', password))

        route = run(client, f'ip -4 route get {SERVER} from {CLIENT}')
        if f"dev {interfaces['client']}" not in route or ' via ' in route:
            raise RuntimeError(f'Unexpected route for direct test: {route}')

        protocol_arg = '--http1.1' if transport == 'tcp' else '--http3-only'
        http = ('$HOME/netpro-thesis/http3/prefix/bin/curl ' + protocol_arg + ' --noproxy "*" '
                 f'--interface {CLIENT} --max-time 2 --cacert {directory}/cert.pem '
                 f'--resolve {HOST}:{PORT}:{SERVER} -fsS -o /dev/null '
                 f"-w '%{{http_code}} %{{http_version}}\\n' https://{HOST}:{PORT}/")
        if latency:
            run(client, http, timeout=4)
            measure_tcp_latency(client, sessions['monitor'], interfaces['monitor'], password, http,
                                {'segment': 'NetPro-PG-AUX', 'interfaces': interfaces, 'route': route,
                                 'features': features, 'qdisc': queues})
            return
        captures = {}
        for role, ssh in sessions.items():
            interface = interfaces[role]
            protocol_filter = f'arp or (host {CLIENT} and host {SERVER} and {transport} port {PORT})'
            captures[role] = remote(
                ssh, f'timeout -s INT 9 tcpdump -ni {interface} -s 128 -U -w - '
                     f'{shlex.quote(protocol_filter)}', password,
            )
            stdout, stderr = captures[role]
            cleanup.callback(stdout.channel.close)
            started = stderr.readline()
            if 'listening on' not in started:
                raise RuntimeError(f'{role} capture failed to start: {started}')

        warm_up = run(client, http, timeout=4)
        requests = run(client, f'for n in $(seq 1 10); do {http} || exit; done', timeout=10)
        successes = requests.splitlines().count('200 1.1' if transport == 'tcp' else '200 3')
        capture_stats = {}
        for role, (stdout, stderr) in captures.items():
            data = stdout.read()
            (root / f'{role}.pcap').write_bytes(data)
            capture_stats[role] = stderr.read().decode().strip()
        result = {'segment': 'NetPro-PG-AUX', 'interfaces': interfaces, 'route': route,
                  'warm_up': warm_up, 'http_200': successes, 'requests': 10,
                  'transport': transport, 'quic_client': transport == 'udp',
                  'features': features, 'qdisc': queues,
                  'capture_stats': capture_stats}
        (root / 'probe.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
        print(json.dumps(result, indent=2))
        if transport == 'udp' and (load_source := os.environ.get('LOCAL_HTTP3_LOAD_SOURCE')):
            source = Path(load_source).read_text(encoding='utf-8')
            source = (source.replace('netpro-quic.test', HOST)
                      .replace('192.168.80.28', SERVER)
                      .replace('18443', str(PORT))
                      .replace('verify_mode=ssl.CERT_NONE',
                               f'verify_mode=ssl.CERT_REQUIRED,cafile={directory + "/cert.pem"!r}'))
            runner = '/home/netpro/quic-replication.cQ6ITR/venv/bin/python'
            command = f'{runner} -c {shlex.quote(source)} --pps 50 --seconds 30'
            output = run(client, f'{command} & first=$!; {command} & second=$!; wait "$first" && wait "$second"', timeout=45)
            workers = [json.loads(line) for line in output.splitlines()]
            assert len(workers) == 2
            load = {
                'target_per_second': 100,
                'seconds_per_worker': 30,
                'aggregate_offered_starts_per_second': sum(w['achieved_request_starts_per_s'] for w in workers),
                'http_200': sum(w['http_200'] for w in workers),
                'attempts': sum(w['started_requests'] for w in workers),
                'workers': workers,
            }
            (root / 'load-100-two-workers.json').write_text(json.dumps(load, indent=2) + '\n', encoding='utf-8')
            print(json.dumps({k: v for k, v in load.items() if k != 'workers'}), flush=True)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('transport', choices=('tcp', 'udp'))
    parser.add_argument('--latency', action='store_true', help='Compare TCP without and with passive capture.')
    args = parser.parse_args()
    if args.latency and args.transport != 'tcp':
        parser.error('--latency requires tcp')
    experiment(args.transport, args.latency)
