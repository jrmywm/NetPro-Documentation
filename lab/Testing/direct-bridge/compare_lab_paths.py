"""Compare the two lab paths using one temporary HTTP listener and passive captures."""
import concurrent.futures
import contextlib
import datetime
import json
import math
import os
from pathlib import Path
import re
import shlex

from probe_direct_segment import connect, remote, run

PORT = 18443
LEGACY = ('192.168.80.29', '192.168.80.28')
DIRECT = ('172.26.247.11', '172.26.247.12')
FILTER = f'tcp port {PORT} and ((host {LEGACY[0]} and host {LEGACY[1]}) or (host {DIRECT[0]} and host {DIRECT[1]}))'
SERVER = """from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Length', '2')
        self.end_headers()
        self.wfile.write(b'OK')
    def log_message(self, *args):
        pass
servers = [HTTPServer((address, 18443), Handler) for address in ('192.168.80.28', '172.26.247.12')]
Thread(target=servers[0].serve_forever, daemon=True).start()
print('ready', flush=True)
servers[1].serve_forever()
"""
SETTINGS = {
    '39': 'ip -br addr; ip -4 route get 192.168.80.28 from 192.168.80.29; ip -4 route get 172.26.247.12 from 172.26.247.11; tc qdisc show',
    '37': 'ip -br addr; tc -s qdisc show; tc filter show dev ens37 parent 3900:',
    '38': 'ip -br link; bridge link show; bridge fdb show br br-tap; tc qdisc show; for d in ens34 ens35 ens36; do tc -s filter show dev "$d" ingress; done',
    '31': 'ip -br link show ens37',
}
ENDPOINT = re.compile(r'^(\d+\.\d+) IP (\S+) > (\S+): Flags \[([^\]]+)\](.*)')


def events(report):
    for line in report.splitlines():
        found = ENDPOINT.match(line)
        if found:
            stamp, src, dst, flags, payload = found.groups()
            yield float(stamp), src, dst, flags, payload


def stats(values):
    ordered = sorted(values)
    return {'n': len(ordered), **{
        f'p{p}_ms': round(ordered[math.ceil(len(ordered)*p/100)-1], 3) if ordered else None
        for p in (50, 95, 100)
    }}


def main():
    passwd = os.environ.get('NETPRO_LAB_PASSWORD')
    if passwd is None:
        from getpass import getpass
        passwd = getpass()
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    output = Path(__file__).with_name('path-comparison-' + stamp)
    output.mkdir()
    with contextlib.ExitStack() as cleanup:
        sessions = {host: cleanup.enter_context(connect(host, passwd)) for host in SETTINGS}
        def snapshot(name):
            for host, cmd in SETTINGS.items():
                (output / f'{name}-{host}.txt').write_text(run(sessions[host], cmd), encoding='utf-8')
        snapshot('before')
        service, errors = remote(sessions['37'], 'timeout 40s python3 -u -c ' + shlex.quote(SERVER), timeout=43)
        cleanup.callback(service.channel.close)
        if service.readline().strip() != 'ready':
            raise RuntimeError(errors.read().decode())
        captures = {}
        for host, nic in [('39','ens37'), ('39','ens39'), ('38','ens34'), ('38','ens35'), ('38','ens36'), ('31','ens37')]:
            so, se = remote(sessions[host], f'timeout -s INT 14s tcpdump -nn -tt -l -S -i {nic} {shlex.quote(FILTER)}', passwd, 18)
            cleanup.callback(so.channel.close)
            for line in se:
                if 'listening on' in line:
                    break
            else:
                raise RuntimeError(f'Capture did not start on {host} {nic}')
            captures[(host,nic)] = so,se
        def request(addresses, label):
            src,addr = addresses
            return f"curl -sS --noproxy '*' --http1.1 --interface {src} -m 1 -o /dev/null -w '{label} %{{local_port}} %{{http_code}} %{{time_total}}\\n' http://{addr}:{PORT}/"
        a,b = request(LEGACY,'legacy'),request(DIRECT,'direct')
        timings = run(sessions['39'], f'for n in $(seq 1 50); do {a}; {b}; {b}; {a}; done', timeout=20)
        (output / 'requests.txt').write_text(timings, encoding='utf-8')
        logs = {}
        with concurrent.futures.ThreadPoolExecutor() as pool:
            def read(item):
                key,(so,se) = item
                report,meta = so.read().decode(),se.read().decode()
                (output / ('-'.join(key) + '.txt')).write_text(report, encoding='utf-8')
                (output / ('-'.join(key) + '-capture-stats.txt')).write_text(meta, encoding='utf-8')
                return key,list(events(report))
            logs.update(pool.map(read,captures.items()))
        snapshot('after')
    summary = {}
    for name, addresses, nic in [('legacy', LEGACY,'ens37'),('direct',DIRECT,'ens39')]:
        src,dst = addresses
        reqs = [line.split() for line in timings.splitlines() if line.startswith(name+' ')]
        wire = logs['39',nic]
        syns,acks = {},{}
        for ts,s,d,flags,_ in wire:
            if s.startswith(src+'.') and flags == 'S':
                syns.setdefault(s,[]).append(ts)
            if s.startswith(dst+'.') and flags == 'S.':
                acks.setdefault(d,ts)
        rtts = [(acks[s]-ts[0])*1000 for s,ts in syns.items() if s in acks]
        seen = logs['31','ens37']
        summary[name] = {'attempted':len(reqs),'http_200':sum(row[2]=='200' for row in reqs),
                         'http_total':stats([float(row[3])*1000 for row in reqs if row[2]=='200']),
                         'syn_rtt':stats(rtts),'syn_retransmissions':sum(len(ts)-1 for ts in syns.values()),
                         'unanswered_syns':len(syns.keys()-acks.keys()),
                         'monitor_client_to_server':sum(s.startswith(src+'.') for _,s,_,_,_ in seen),
                         'monitor_server_to_client':sum(s.startswith(dst+'.') for _,s,_,_,_ in seen)}
    def paired(first, second, src):
        def signatures(nic):
            matches = {}
            for ts,s,d,f,payload in logs['38',nic]:
                if s.startswith(src+'.') and (f in ('S','S.') or 'seq ' in payload):
                    # Ignore interface-dependent checksum and TCP option formatting.
                    fields = re.findall(r'(?:seq|ack|length) [\d:]+',payload)
                    matches.setdefault((s,d,f,tuple(fields)),[]).append(ts)
            return {key: ts[0] for key,ts in matches.items() if len(ts)==1}
        a,b = signatures(first),signatures(second)
        return stats([(b[key]-a[key])*1000 for key in a.keys() & b.keys() if b[key] >= a[key]])
    summary['tap_same_clock'] = {
        'forward_client_to_gateway':paired('ens34','ens35',LEGACY[0]),
        'forward_gateway_to_client':paired('ens35','ens34',LEGACY[1]),
        'copy_client_to_ens36':paired('ens34','ens36',LEGACY[0]),
        'copy_gateway_to_ens36':paired('ens35','ens36',LEGACY[1]),
    }
    (output / 'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary), output)


if __name__ == '__main__':
    main()
