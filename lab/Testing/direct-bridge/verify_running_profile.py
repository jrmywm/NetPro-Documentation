"""Verify the installed direct bridge profile with ordinary HTTP and passive capture."""

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
from getpass import getpass
from ipaddress import IPv4Address
import json
from math import ceil
import os
import re
from shlex import quote

import paramiko


CLIENT = "172.26.247.11"
SERVER = "172.26.247.12"
PORT = 18080
REQUESTS = 100
PROFILE = "netpro-direct-bridge-lab"


def run(ssh, command, timeout=12):
    _, stdout, stderr = ssh.exec_command(command, timeout=timeout)
    output = stdout.read().decode().strip()
    error = stderr.read().decode().strip()
    if stdout.channel.recv_exit_status() != 0:
        raise RuntimeError(error or output or f"Remote command failed: {command}")
    return output


def report(args, password):
    with ExitStack() as stack:
        hosts = {}
        for role in ("client", "server", "monitor"):
            ssh = stack.enter_context(paramiko.SSHClient())
            ssh.load_system_host_keys()
            ssh.connect(str(getattr(args, role)), username=args.user, password=password,
                        look_for_keys=False, allow_agent=False, timeout=5,
                        auth_timeout=6, banner_timeout=6)
            hosts[role] = ssh

        services = {role: run(host, f"systemctl is-enabled {PROFILE}; systemctl is-active {PROFILE}").splitlines()
                    for role, host in hosts.items()}
        if any(state != ["enabled", "active"] for state in services.values()):
            raise RuntimeError(f"Profile state is not enabled and active on all guests: {services}")

        route = run(hosts["client"], f"ip -4 route get {SERVER} from {CLIENT}").splitlines()[0]
        if f" dev {args.client_nic} " not in f"{route} " or " via " in route:
            raise RuntimeError(f"Unexpected client route: {route}")

        monitor_nic = quote(args.monitor_nic)
        if run(hosts["monitor"], f"ip -4 -o addr show dev {monitor_nic} scope global"):
            raise RuntimeError("Monitor NIC has a global IPv4 address.")
        capture_filter = quote(f"tcp and host {CLIENT} and host {SERVER} and port {PORT}")
        command = f"sudo -S -p '' timeout -s INT 15s tcpdump -l -nn -i {monitor_nic} {capture_filter}"
        stdin, capture, capture_error = hosts["monitor"].exec_command(command, timeout=20)
        stdin.write(password + "\n")
        stdin.flush()
        for line in capture_error:
            if "listening on" in line:
                break
        else:
            raise RuntimeError("tcpdump did not start on the monitor.")

        curl = f"curl -fsS --http1.1 --noproxy '*' --interface {CLIENT} --max-time 2 http://{SERVER}:{PORT}/"
        body = run(hosts["client"], curl)
        if body != "NetPro direct bridge":
            raise RuntimeError(f"Unexpected HTTP body: {body}")
        probe = curl + " -o /dev/null -w '%{http_code} %{time_total}\\n'"
        loop = f"set -e; for attempt in $(seq 1 {REQUESTS}); do {probe}; done"
        samples = [line.split() for line in run(hosts["client"], loop).splitlines()]
        packets = capture.read().decode()
        stats = capture_error.read().decode()

        request_packets = len(re.findall(rf"{re.escape(CLIENT)}\.\d+ > {re.escape(SERVER)}\.{PORT}:", packets))
        response_packets = len(re.findall(rf"{re.escape(SERVER)}\.{PORT} > {re.escape(CLIENT)}\.\d+:", packets))
        drops = re.search(r"(\d+) packets dropped by kernel", stats)
        kernel_drops = int(drops[1]) if drops else None
        if not request_packets or not response_packets or kernel_drops != 0:
            raise RuntimeError(f"Capture verification failed: {request_packets=}, {response_packets=}, {kernel_drops=}")
        if len(samples) != REQUESTS or any(status != "200" for status, _ in samples):
            raise RuntimeError(f"Expected {REQUESTS} HTTP 200 responses, got {len(samples)} samples.")
        times = sorted(float(seconds) * 1000 for _, seconds in samples)
        return {
            "recorded_utc": datetime.now(timezone.utc).isoformat(),
            "bounded_scope": "Installed direct bridge profile, HTTP forwarding and passive observation",
            "service_enabled_and_active": {role: True for role in services},
            "client_route": route,
            "monitor_nic": args.monitor_nic,
            "monitor_nic_has_global_ipv4": False,
            "http_200": REQUESTS,
            "p50_ms": round(times[ceil(0.50 * REQUESTS) - 1], 3),
            "p95_ms": round(times[ceil(0.95 * REQUESTS) - 1], 3),
            "monitor_packets": {"client_to_gateway": request_packets, "gateway_to_client": response_packets,
                                "capture_kernel_drops": kernel_drops},
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for role in ("client", "server", "monitor"):
        parser.add_argument(f"--{role}", type=IPv4Address, required=True, help="Management IPv4 address")
    parser.add_argument("--user", default="netpro")
    parser.add_argument("--client-nic", default="ens39")
    parser.add_argument("--monitor-nic", default="ens37")
    args = parser.parse_args()
    password = os.environ.get("NETPRO_LAB_PASSWORD") or getpass("Lab SSH/sudo password: ")
    print(json.dumps(report(args, password), indent=2))


if __name__ == "__main__":
    main()
