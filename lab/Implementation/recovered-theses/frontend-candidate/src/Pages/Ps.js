import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Cards from "../components/Card";
import TelemetryChart from "../components/TelemetryChart";
import TimeRangeControls from "../components/TimeRangeControls";
import ChartLayout from "../components/ChartLayout";
import usePacketTimeline from "../hooks/usePacketTimeline";
import axios from "axios";
import generateConfigFileContent from "../components/GenerateConfigFileContent";
import ProgressSpinner from "../components/ProgressSpinner";
import BlockedListTable from "../components/BlockedListTable";

const resetSeries = [
  { name: "Reset Client", field: "rstClient", color: "#f97316" },
  { name: "Reset Server", field: "rstServer", color: "#1d4ed8" },
];

const inspectedSeries = [
  { name: "RX TLS", field: "rx_i_tls_count", color: "#f97316" },
  { name: "RX HTTP", field: "rx_i_http_count", color: "#2563eb" },
];

function Ps() {
  const location = useLocation();
  const navigateTo = useNavigate();
  const id = decodeURIComponent(new URLSearchParams(location.search).get("id"));
  const [initialLoading, setInitialLoading] = useState(true);
  const [metadataError, setMetadataError] = useState("");
  const [totalsError, setTotalsError] = useState("");
  const [policyServer, setPolicyServer] = useState({ id: "", name: "", location: "" });
  const [totalPacket, setTotalPacket] = useState(null);
  const timeline = usePacketTimeline({ id, kind: "ps" });
  const token = localStorage.getItem("token");
  useEffect(() => { if (!token) navigateTo("/"); }, [navigateTo, token]);

  useEffect(() => {
    let active = true;
    let busy = false;
    let metaController;
    let totalController;
    setInitialLoading(true);
    setPolicyServer({ id: "", name: "", location: "" });
    setTotalPacket(null);
    setMetadataError("");
    setTotalsError("");
    const loadIdentity = async () => {
      metaController = new AbortController();
      try {
        const response = await axios.get(`${process.env.REACT_APP_BASE_URL}/ps/psid/${id}`, { signal: metaController.signal, timeout: 10000 });
        if (active) setPolicyServer({ id: response.data.id, name: response.data.name, location: response.data.location });
      } catch (error) {
        if (active && !metaController.signal.aborted) setMetadataError(error.message || "Unable to load policy server details");
      } finally { if (active) setInitialLoading(false); }
    };
    const loadTotals = async () => {
      if (busy) return;
      busy = true;
      totalController = new AbortController();
      try {
        const response = await axios.get(`${process.env.REACT_APP_BASE_URL}/ps/ps-packet-total/${id}`, { signal: totalController.signal, timeout: 10000 });
        if (!active) return;
        const data = response.data.psPackets;
        const safe = (value) => value != null && value !== "" && Number.isFinite(Number(value)) ? formatNumber(Number(value)) : "—";
        setTotalPacket({ rstClient: safe(data.rstClient), rstServer: safe(data.rstServer), rxHTTPCount: safe(data.rx_i_http_count), rxTLSCount: safe(data.rx_i_tls_count) });
        setTotalsError("");
      } catch (error) {
        if (active && !totalController.signal.aborted) setTotalsError(error.message || "Unable to load lifetime totals");
      } finally { busy = false; }
    };
    loadIdentity();
    loadTotals();
    const interval = setInterval(loadTotals, 5000);
    return () => { active = false; clearInterval(interval); metaController?.abort(); totalController?.abort(); };
  }, [id]);

  const formatNumber = (num) => {
    if (num >= 1e18) return (num / 1e18).toFixed(2).replace(/\.0$/, "") + " Qi";
    if (num >= 1e15) return (num / 1e15).toFixed(2).replace(/\.0$/, "") + " Qa";
    if (num >= 1e12) return (num / 1e12).toFixed(2).replace(/\.0$/, "") + " T";
    if (num >= 1e9) return (num / 1e9).toFixed(2).replace(/\.0$/, "") + " B";
    if (num >= 1e6) return (num / 1e6).toFixed(2).replace(/\.0$/, "") + " M";
    if (num >= 1e3) return (num / 1e3).toFixed(2).replace(/\.0$/, "") + " K";
    return num;
  };

  const handleDownloadConfig = async () => {
    try {
      const response = await axios.get(`${process.env.REACT_APP_BASE_URL}/config/${id}`);
      const { npbId, psId, hostname, timerPeriodStats, timerPeriodSend } = response.data;
      const content = generateConfigFileContent(npbId, psId, hostname, timerPeriodStats, timerPeriodSend);
      const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "config.cfg";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) { console.error("Error downloading config: ", error); }
  };

  const cards = [
    ["HTTP Count", "rxHTTPCount"],
    ["TLS Count", "rxTLSCount"],
    ["Reset Client TLS", "rstClient"],
    ["Reset Server TLS", "rstServer"],
  ];

  const idleAction = timeline.selection.preset === "5m"
    ? { label: "Switch to 1 hour", onClick: () => timeline.choosePreset("1h") }
    : null;

  return (
    <div className="relative">
      {initialLoading && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/10 backdrop-blur-[1px] z-30">
          <ProgressSpinner />
        </div>
      )}
      {!initialLoading && (
        <>
          <header className="netpro-device-head">
            <div>
              <div className="netpro-kicker">Network operations</div>
              <h1 className="netpro-title">Policy Server</h1>
              <div className="netpro-meta-pills">
                {policyServer.name && <span className="netpro-meta-pill font-semibold text-slate-800">{policyServer.name}</span>}
                {policyServer.location && <span className="netpro-meta-pill">{policyServer.location}</span>}
                {policyServer.id && <span className="netpro-meta-pill netpro-mono">{policyServer.id}</span>}
              </div>
            </div>
            <button type="button" onClick={handleDownloadConfig} className="netpro-action">Download config</button>
          </header>

          <h2 className="netpro-section-heading">Lifetime totals</h2>
          {metadataError && <p role="alert" className="text-sm text-red-700 mb-2">Policy server details request failed: {metadataError}</p>}
          {totalsError && <p role="alert" className="text-sm text-red-700 mb-2">Lifetime totals request failed: {totalsError}</p>}
          <div className="netpro-device-stats">
            {cards.map(([label, key]) => (
              <Cards key={key} hitType={label} number={totalPacket?.[key] ?? "—"} packet="Packets" />
            ))}
          </div>

          <h2 className="netpro-section-heading">Traffic telemetry</h2>
          <TimeRangeControls timeline={timeline} />
          <ChartLayout
            storageKey="ps-chart-layout-v2"
            charts={[
              {
                id: "resets",
                title: "TCP Resets (Enforcement)",
                content: (
                  <TelemetryChart
                    title="TCP Resets (Enforcement)"
                    subtitle="Active connection teardown packets"
                    samples={timeline.samples}
                    series={resetSeries}
                    loading={timeline.loading}
                    windowStart={timeline.windowStart}
                    windowEnd={timeline.windowEnd}
                    onZoom={timeline.pauseForZoom}
                    insideLayout
                    idleAction={idleAction}
                  />
                ),
              },
              {
                id: "inspected",
                title: "Inspected Traffic (RX)",
                content: (
                  <TelemetryChart
                    title="Inspected Traffic (RX)"
                    subtitle="Packets received for DPI inspection"
                    samples={timeline.samples}
                    series={inspectedSeries}
                    loading={timeline.loading}
                    windowStart={timeline.windowStart}
                    windowEnd={timeline.windowEnd}
                    onZoom={timeline.pauseForZoom}
                    insideLayout
                    idleAction={idleAction}
                  />
                ),
              },
            ]}
          />

          <div className="netpro-panel netpro-recent">
            <BlockedListTable id={id} />
          </div>
        </>
      )}
    </div>
  );
}

export default Ps;
