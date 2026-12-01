import React, { useMemo } from "react";
import Chart from "react-apexcharts";
import SkeletonLineChart from "./SkeletonLineChart";

const compactCount = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

function axisLabel(value, span) {
  const date = new Date(Number(value));
  const options = span <= 60 * 60 * 1000
    ? { hour: "2-digit", minute: "2-digit", second: "2-digit" }
    : { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" };
  return date.toLocaleString(undefined, options);
}

const LineChart = ({ title, packetData, loading, windowStart, windowEnd, onZoom, accentColor = "#2563eb", height = 260 }) => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const validRows = (Array.isArray(packetData) ? packetData : []).filter((row) => row && row.time != null && row.time !== "");
  const times = validRows.map((row) => new Date(row.time).getTime()).filter(Number.isFinite);
  const start = Number.isFinite(windowStart) ? windowStart : (times.length ? Math.min(...times) : Date.now() - 300000);
  const end = Number.isFinite(windowEnd) ? windowEnd : (times.length ? Math.max(...times) : Date.now());
  const span = Math.max(1, end - start);
  const points = useMemo(() => (Array.isArray(packetData) ? packetData : [])
    .filter((row) => row && row.time != null && row.time !== "")
    .map((row) => {
      const x = new Date(row.time).getTime();
      const raw = row.value;
      const y = raw == null || raw === "" || !Number.isFinite(Number(raw)) ? null : Number(raw);
      return { x, y };
    })
    .filter((point) => Number.isFinite(point.x) && point.x >= start && point.x <= end)
    .sort((a, b) => a.x - b.x)
    .flatMap((point, index, all) => index && point.x - all[index - 1].x > 5000
      ? [{ x: (point.x + all[index - 1].x) / 2, y: null }, point] : [point]), [packetData, start, end]);

  const finiteValues = points.map((point) => point.y).filter((value) => Number.isFinite(value));
  const latestValue = finiteValues.length ? finiteValues[finiteValues.length - 1] : null;
  const peakValue = finiteValues.length ? Math.max(...finiteValues) : null;
  const dataMax = Math.max(1, ...finiteValues.map((value) => Math.ceil(value)));
  const yStep = Math.max(1, Math.ceil(dataMax / 4));
  const yMax = Math.ceil(dataMax / yStep) * yStep;

  const options = useMemo(() => ({
    chart: {
      type: "area",
      height,
      fontFamily: "inherit",
      animations: { enabled: false },
      toolbar: {
        show: true,
        tools: { download: false, selection: false, zoom: true, zoomin: false, zoomout: false, pan: false, reset: true },
      },
      events: { zoomed: (_chart, { xaxis }) => onZoom?.(xaxis.min, xaxis.max) },
    },
    xaxis: {
      type: "numeric",
      min: start,
      max: end,
      tickAmount: 6,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        formatter: (value) => axisLabel(value, span),
        rotate: 0,
        hideOverlappingLabels: true,
        style: { colors: "#64748b", fontSize: "11px" },
      },
    },
    noData: {
      text: "No data",
      style: { color: "#64748b", fontSize: "13px" },
    },
    colors: [accentColor],
    yaxis: {
      min: 0,
      max: yMax,
      tickAmount: yMax / yStep,
      decimalsInFloat: 0,
      labels: {
        formatter: (value) => Math.round(value).toLocaleString(),
        style: { colors: "#64748b", fontSize: "11px" },
      },
    },
    dataLabels: { enabled: false },
    fill: {
      type: "gradient",
      gradient: { shadeIntensity: 1, opacityFrom: 0.24, opacityTo: 0.02, stops: [0, 95, 100] },
    },
    tooltip: {
      theme: "light",
      intersect: false,
      shared: false,
      x: {
        formatter: (value) => new Date(Number(value)).toLocaleString(undefined, {
          year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short",
        }),
      },
      y: {
        formatter: (value) => value == null ? "—" : `${Number(value).toLocaleString()} pkts`,
      },
    },
    grid: {
      borderColor: "#e2e8f0",
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      padding: { left: 6, right: 10, top: 2, bottom: 0 },
    },
    stroke: { curve: "smooth", width: 2.5 },
    markers: { size: 0, hover: { size: 5, sizeOffset: 2 } },
  }), [accentColor, end, height, onZoom, span, start, yMax, yStep]);

  return (
    <section className="min-w-0">
      <div className="netpro-chart-header">
        <div>
          <h3 className="netpro-chart-title">{title}</h3>
          <p className="netpro-chart-meta">Date: {new Date(end).toLocaleDateString()} · Timezone: {timeZone}</p>
        </div>
        <div className="netpro-chart-kpis">
          <span className="netpro-chart-kpi">
            Latest <strong>{latestValue == null ? "—" : compactCount.format(latestValue)}</strong>
          </span>
          <span className="netpro-chart-kpi">
            Peak <strong>{peakValue == null ? "—" : compactCount.format(peakValue)}</strong>
          </span>
        </div>
      </div>
      {loading
        ? <SkeletonLineChart />
        : <div className="chart-container"><Chart options={options} series={[{ name: title, data: points }]} type="area" height={height} /></div>}
    </section>
  );
};

export default LineChart;
