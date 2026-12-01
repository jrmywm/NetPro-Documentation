import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import usePacketTimeline from "../hooks/usePacketTimeline";
import TelemetryChart from "../components/TelemetryChart";

const number = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const formatCount = (value) => value == null ? "—" : number.format(value);
const deviceHref = (kind, device) => `/dashboard/${kind}?id=${encodeURIComponent(device.id)}`;
const list = (response) => {
  if (!Array.isArray(response.data)) throw new Error("Expected a list");
  return response.data;
};

const overviewSeries = [
  { name: "TLS packets", field: "https_count", color: "#f97316" },
  { name: "HTTP packets", field: "http_count", color: "#2563eb" },
];

export default function Overview() {
  const [snapshot, setSnapshot] = useState({});
  const [unavailable, setUnavailable] = useState([]);
  const [selected, setSelected] = useState("");
  const brokers = snapshot.brokers;
  const servers = snapshot.servers;
  const policies = snapshot.policies;
  const broker = brokers?.find((device) => String(device.id) === selected) ?? brokers?.[0];
  const timeline = usePacketTimeline({ id: broker?.id, kind: "npb" });

  useEffect(() => {
    const controller = new AbortController();
    const endpoints = [
      ["brokers", "/npb/npbs"], ["servers", "/ps/pss"], ["policies", "/ps/blocked-list"],
    ];
    async function refresh() {
      const results = await Promise.allSettled(endpoints.map(async ([key, path]) => {
        const response = await axios.get(`${process.env.REACT_APP_BASE_URL}${path}`, {
          signal: controller.signal, timeout: 10000,
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        return [key, list(response)];
      }));
      if (controller.signal.aborted) return;
      const entries = results.flatMap((r) => r.status === "fulfilled" ? [r.value] : []);
      setSnapshot(Object.fromEntries(entries));
      setUnavailable(results.flatMap((r, i) => r.status === "rejected" ? [endpoints[i][0]] : []));
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);

  const devices = [...(brokers ?? []), ...(servers ?? [])];
  const active = devices.filter((device) => device.status === "Active").length;
  const reporting = brokers && servers;
  const matches = policies?.reduce((sum, row) => sum + (Number(row.hit_count) || 0), 0);
  const newest = [...(policies ?? [])].filter((row) => Number.isFinite(Date.parse(row.updatedAt)))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 5);
  const observed = timeline.samples.length ? timeline.samples.reduce((sum, row) => {
    return row._time >= timeline.windowStart && row._time <= timeline.windowEnd ? sum + (Number(row.rx_i_count) || 0) : sum;
  }, 0) : null;
  const cards = [
    ["Observed traffic", formatCount(observed), "RX packets in the selected samples"],
    ["Policy matches", formatCount(matches), "Hits recorded on active rules"],
    ["Active policies", formatCount(policies?.length), "Entries in the blocklist"],
    ["Service health", reporting ? `${active} / ${devices.length}` : "—", "Packet brokers and policy servers"],
  ];

  return (
    <section className="netpro-overview">
      <div className="netpro-page-lead">
        <div>
          <div className="netpro-kicker">Network operations</div>
          <h1 className="netpro-title">Network overview</h1>
          <p>Monitor live traffic telemetry, service health, and blocklist activity.</p>
        </div>
        <Link className="netpro-action" to="/dashboard/blocklist">Manage policies →</Link>
      </div>

      {unavailable.length > 0 && <p role="status" className="netpro-muted mb-3">Could not load {unavailable.join(", ")}.</p>}

      <div className="netpro-summary">
        {cards.map(([label, value, detail]) => (
          <article key={label}>
            <div className="netpro-summary-label">{label}</div>
            <strong>{value}</strong>
            <span>{detail}</span>
          </article>
        ))}
      </div>

      <div className="netpro-overview-columns">
        <section className="netpro-panel">
          <div className="netpro-panel-heading">
            <div className="flex items-center gap-3 flex-wrap">
              <h2>Traffic activity</h2>
              {broker && (
                <label className="netpro-source">
                  Source
                  <select value={broker.id} onChange={(event) => setSelected(event.target.value)}>
                    {brokers.map((device) => <option key={device.id} value={device.id}>{device.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="netpro-segmented" aria-label="Traffic range">
              {[["5m", "5 min"], ["15m", "15 min"], ["1h", "1 hour"]].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={timeline.selection.preset === value}
                  onClick={() => timeline.choosePreset(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {timeline.error && <p role="alert" className="text-sm text-red-700 mb-2">{timeline.error}</p>}
          {timeline.partial && <p role="status" className="text-xs text-amber-800 mb-2">The full time range could not be loaded.</p>}

          {broker ? (
            <TelemetryChart
              samples={timeline.samples}
              series={overviewSeries}
              loading={timeline.loading}
              windowStart={timeline.windowStart}
              windowEnd={timeline.windowEnd}
              height={235}
              idleAction={
                timeline.selection.preset === "5m"
                  ? { label: "Switch to 1 hour", onClick: () => timeline.choosePreset("1h") }
                  : null
              }
            />
          ) : (
            <p className="netpro-muted netpro-no-chart">No packet broker available.</p>
          )}
        </section>

        <section className="netpro-panel">
          <div className="netpro-panel-heading">
            <h2>Service health</h2>
            <Link to="/dashboard/devices">Manage devices →</Link>
          </div>
          {[["npb", "Packet Broker", brokers], ["ps", "Policy Server", servers]].map(([kind, label, group]) => (
            <React.Fragment key={kind}>
              {group?.length ? group.map((device) => (
                <div className="netpro-service" key={device.id}>
                  <div>
                    <Link to={deviceHref(kind, device)}>{device.name}</Link>
                    <small>{label}</small>
                  </div>
                  <span className={device.status === "Active" ? "netpro-badge healthy" : "netpro-badge"}>
                    {device.status ?? "Unknown"}
                  </span>
                </div>
              )) : (
                <div className="netpro-service">
                  <strong>{label}</strong>
                  <span className="netpro-badge">{group ? "No devices" : "Status unavailable"}</span>
                </div>
              )}
            </React.Fragment>
          ))}
        </section>
      </div>

      <section className="netpro-panel netpro-recent">
        <div className="netpro-panel-heading">
          <h2>Recent policy activity</h2>
          <Link to="/dashboard/blocklist">View blocklist →</Link>
        </div>
        {newest.length ? (
          <div className="netpro-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Entry</th>
                  <th>Type</th>
                  <th>Activity</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {newest.map((row) => (
                  <tr key={row.id}>
                    <td className="netpro-mono font-medium">{row.domain || row.ip_add}</td>
                    <td>
                      <span className={`netpro-badge ${row.domain && row.ip_add ? "blue" : "orange"}`}>
                        {row.domain && row.ip_add ? "Domain + IPv4" : row.ip_add ? "IPv4" : "Domain"}
                      </span>
                    </td>
                    <td><span className="netpro-badge">Policy updated</span></td>
                    <td className="tabular-nums text-slate-600">{date.format(new Date(row.updatedAt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="netpro-muted">{policies ? "No recent policy updates." : "Policy activity unavailable."}</p>
        )}
      </section>
    </section>
  );
}
