import React, { useEffect, useState } from "react";
import Cards from "../components/Card";
import TelemetryChart from "../components/TelemetryChart";
import TimeRangeControls from "../components/TimeRangeControls";
import ChartLayout from "../components/ChartLayout";
import usePacketTimeline from "../hooks/usePacketTimeline";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import generateConfigFileContent from "../components/GenerateConfigFileContent";
import ProgressSpinner from "../components/ProgressSpinner";

const classifiedSeries = [
  { name: "HTTPS / TLS", field: "https_count", color: "#f97316" },
  { name: "HTTP", field: "http_count", color: "#2563eb" },
];

const forwardingSeries = [
  { name: "RX Total", field: "rx_i_count", color: "#0f172a" },
  { name: "TX TLS", field: "tx_o_tls_count", color: "#f97316" },
  { name: "TX HTTP", field: "tx_o_http_count", color: "#2563eb" },
];

function Npb() {
  const location = useLocation();
  const navigateTo = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const id = decodeURIComponent(searchParams.get("id"));
  const [initialLoading, setInitialLoading] = useState(true);
  const [metadataError, setMetadataError] = useState("");
  const [totalsError, setTotalsError] = useState("");
  const [packetBroker, setPacketBroker] = useState({
    id: "",
    name: "",
    location: "",
  });
  const [totalPacket, setTotalPacket] = useState(null);
  const timeline = usePacketTimeline({ id, kind: "npb" });
  const token = localStorage.getItem("token");
  useEffect(() => { if (!token) navigateTo("/"); }, [navigateTo, token]);

  useEffect(() => {
    let active = true;
    let totalsBusy = false;
    let metaController;
    let totalsController;
    setInitialLoading(true);
    setPacketBroker({ id: "", name: "", location: "" });
    setTotalPacket(null);
    setMetadataError("");
    setTotalsError("");
    const loadIdentity = async () => {
      metaController = new AbortController();
      try {
        const response = await axios.get(`${process.env.REACT_APP_BASE_URL}/npb/npbid/${id}`, { signal: metaController.signal, timeout: 10000 });
        if (active) setPacketBroker({ id: response.data.id, name: response.data.name, location: response.data.location });
      } catch (error) {
        if (active && !metaController.signal.aborted) setMetadataError(error.message || "Unable to load packet broker details");
      } finally {
        if (active) setInitialLoading(false);
      }
    };
    const loadTotals = async () => {
      if (totalsBusy) return;
      totalsBusy = true;
      totalsController = new AbortController();
      try {
        const response = await axios.get(`${process.env.REACT_APP_BASE_URL}/npb/npb-packet-total/${id}`, { signal: totalsController.signal, timeout: 10000 });
        if (!active) return;
        const data = response.data.npbPackets;
        const safe = (value) => value != null && value !== "" && Number.isFinite(Number(value)) ? formatNumber(Number(value)) : "—";
        setTotalPacket({ httpCount: safe(data.http_count), httpsCount: safe(data.https_count), txHttpCount: safe(data.tx_o_http_count), txTlsCount: safe(data.tx_o_tls_count), rxCount: safe(data.rx_i_count) });
        setTotalsError("");
      } catch (error) {
        if (active && !totalsController.signal.aborted) setTotalsError(error.message || "Unable to load lifetime totals");
      } finally { totalsBusy = false; }
    };
    loadIdentity();
    loadTotals();
    const interval = setInterval(loadTotals, 5000);
    return () => { active = false; clearInterval(interval); metaController?.abort(); totalsController?.abort(); };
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

  const handleDownloadConfig = () => {
    axios
      .get(`${process.env.REACT_APP_BASE_URL}/config/${id}`)
      .then((response) => {
        const { npbId, psId, hostname, timerPeriodStats, timerPeriodSend } = response.data;
        const configFileContent = generateConfigFileContent(npbId, psId, hostname, timerPeriodStats, timerPeriodSend);
        const blob = new Blob([configFileContent], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", "config.cfg");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      })
      .catch((error) => {
        console.error("Error downloading config: ", error);
      });
  };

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
              <h1 className="netpro-title">Packet Broker</h1>
              <div className="netpro-meta-pills">
                {packetBroker.name && <span className="netpro-meta-pill font-semibold text-slate-800">{packetBroker.name}</span>}
                {packetBroker.location && <span className="netpro-meta-pill">{packetBroker.location}</span>}
                {packetBroker.id && <span className="netpro-meta-pill netpro-mono">{packetBroker.id}</span>}
              </div>
            </div>
            <button type="button" onClick={handleDownloadConfig} className="netpro-action">Download config</button>
          </header>

          <h2 className="netpro-section-heading">Lifetime totals</h2>
          {metadataError && <p role="alert" className="text-sm text-red-700 mb-2">Packet broker details request failed: {metadataError}</p>}
          {totalsError && <p role="alert" className="text-sm text-red-700 mb-2">Lifetime totals request failed: {totalsError}</p>}
          <div className="netpro-device-stats">
            {[
              ["HTTP Count", "httpCount"],
              ["HTTPS Count", "httpsCount"],
              ["TX HTTP Count", "txHttpCount"],
              ["TX TLS Count", "txTlsCount"],
              ["RX Count", "rxCount"],
            ].map(([label, key]) => (
              <Cards key={key} hitType={label} number={totalPacket?.[key] ?? "—"} packet="Packets" />
            ))}
          </div>

          <h2 className="netpro-section-heading">Traffic telemetry</h2>
          <TimeRangeControls timeline={timeline} />
          <ChartLayout
            storageKey="npb-chart-layout-v2"
            charts={[
              {
                id: "classified",
                title: "Classified Traffic",
                content: (
                  <TelemetryChart
                    title="Classified Traffic"
                    subtitle="Matched application protocols"
                    samples={timeline.samples}
                    series={classifiedSeries}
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
                id: "forwarding",
                title: "Ingress & Forwarding",
                content: (
                  <TelemetryChart
                    title="Ingress & Forwarding"
                    subtitle="Port ingress vs forwarded output"
                    samples={timeline.samples}
                    series={forwardingSeries}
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
        </>
      )}
    </div>
  );
}

export default Npb;
