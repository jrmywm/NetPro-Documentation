import React, { useMemo, useState } from "react";
import Chart from "react-apexcharts";
import SkeletonLineChart from "./SkeletonLineChart";

const BUCKET_COUNT = 36;
const compactFmt = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

function axisLabel(value, span) {
  const d = new Date(Number(value));
  const opts = span <= 2 * 60 * 60 * 1000
    ? { hour: "2-digit", minute: "2-digit", second: span <= 15 * 60000 ? "2-digit" : undefined }
    : { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" };
  return d.toLocaleString(undefined, opts);
}

function formatBucketRange(centerMs, bucketMs, span) {
  const half = bucketMs / 2;
  const from = new Date(Number(centerMs) - half);
  const to = new Date(Number(centerMs) + half);
  const timeOpts = { hour: "2-digit", minute: "2-digit", second: "2-digit" };
  if (span <= 24 * 60 * 60 * 1000) {
    return `${from.toLocaleTimeString(undefined, timeOpts)} – ${to.toLocaleTimeString(undefined, timeOpts)}`;
  }
  return `${from.toLocaleDateString()} ${from.toLocaleTimeString(undefined, timeOpts)}`;
}

function niceYAxis(maxValue) {
  if (maxValue <= 0) return { yMax: 4, tickAmount: 4 };
  const roughStep = maxValue / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  const niceFactor = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = Math.max(1, niceFactor * mag);
  const ticks = Math.max(2, Math.ceil(maxValue / step));
  return { yMax: step * ticks, tickAmount: ticks };
}

export default function TelemetryChart({
  title,
  subtitle,
  samples,
  series,
  loading,
  windowStart,
  windowEnd,
  onZoom,
  height = 240,
  insideLayout = false,
  idleAction = null,
}) {
  const [mode, setMode] = useState("bar");

  const start = Number.isFinite(windowStart) ? windowStart : Date.now() - 300000;
  const end = Number.isFinite(windowEnd) && windowEnd > start ? windowEnd : start + 300000;
  const span = Math.max(1, end - start);
  const bucketMs = span / BUCKET_COUNT;

  const { chartSeries, stats, maxBucketVal, totalAll } = useMemo(() => {
    const rows = Array.isArray(samples) ? samples : [];
    const totals = series.map(() => 0);
    const peaks = series.map(() => 0);
    const buckets = series.map(() => Array(BUCKET_COUNT).fill(0));

    for (const row of rows) {
      const t = row?._time;
      if (!Number.isFinite(t) || t < start || t > end) continue;
      const idx = Math.min(BUCKET_COUNT - 1, Math.max(0, Math.floor((t - start) / bucketMs)));
      series.forEach((def, sIdx) => {
        const raw = row[def.field];
        const val = raw == null || raw === "" || !Number.isFinite(Number(raw)) ? 0 : Number(raw);
        if (val > 0) {
          buckets[sIdx][idx] += val;
          totals[sIdx] += val;
          if (val > peaks[sIdx]) peaks[sIdx] = val;
        }
      });
    }

    let highest = 0;
    const mapped = series.map((def, sIdx) => ({
      name: def.name,
      data: buckets[sIdx].map((val, bIdx) => {
        if (val > highest) highest = val;
        return { x: Math.round(start + (bIdx + 0.5) * bucketMs), y: val };
      }),
    }));

    return {
      chartSeries: mapped,
      stats: series.map((def, sIdx) => ({
        ...def,
        total: totals[sIdx],
        peak: peaks[sIdx],
      })),
      maxBucketVal: highest,
      totalAll: totals.reduce((acc, v) => acc + v, 0),
    };
  }, [bucketMs, end, samples, series, start]);

  const isIdle = !loading && totalAll === 0;
  const { yMax, tickAmount } = niceYAxis(maxBucketVal);
  const chartHeight = isIdle ? 175 : height;

  const options = useMemo(() => ({
    chart: {
      type: mode,
      height: chartHeight,
      fontFamily: "inherit",
      animations: { enabled: false },
      toolbar: { show: false },
      zoom: { enabled: true },
      events: { zoomed: (_chart, { xaxis }) => onZoom?.(xaxis.min, xaxis.max) },
    },
    colors: series.map((s) => s.color),
    plotOptions: {
      bar: {
        borderRadius: 4,
        borderRadiusApplication: "end",
        columnWidth: series.length > 1 ? "72%" : "58%",
      },
    },
    stroke: mode === "bar"
      ? { show: true, width: 1.5, colors: ["transparent"] }
      : { curve: "smooth", width: 2.2 },
    fill: mode === "bar"
      ? { type: "solid", opacity: 0.9 }
      : { type: "gradient", gradient: { shadeIntensity: 1, opacityFrom: 0.16, opacityTo: 0.01, stops: [0, 95, 100] } },
    markers: { size: 0, hover: { size: 4, sizeOffset: 1 } },
    dataLabels: { enabled: false },
    legend: { show: false },
    grid: {
      borderColor: "#e2e8f0",
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      padding: { left: 4, right: 8, top: 0, bottom: 0 },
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
    yaxis: {
      min: 0,
      max: yMax,
      tickAmount,
      decimalsInFloat: 0,
      labels: {
        formatter: (value) => (value >= 1000 ? compactFmt.format(value) : Math.round(value).toString()),
        style: { colors: "#64748b", fontSize: "11px" },
      },
    },
    tooltip: {
      theme: "light",
      shared: true,
      intersect: false,
      x: { formatter: (value) => formatBucketRange(value, bucketMs, span) },
      y: { formatter: (value) => (value == null ? "—" : `${Math.round(value).toLocaleString()} pkts`) },
    },
  }), [bucketMs, chartHeight, end, mode, onZoom, series, span, start, tickAmount, yMax]);

  return (
    <section className="min-w-0">
      <div className={`netpro-telemetry-head ${insideLayout ? "with-expand" : ""}`}>
        <div>
          {title && <h3 className="netpro-chart-title">{title}</h3>}
          {subtitle && <p className="netpro-chart-meta">{subtitle}</p>}
        </div>
        <div className="netpro-mode-toggle" role="group" aria-label="Chart style">
          <button
            type="button"
            aria-pressed={mode === "bar"}
            onClick={() => setMode("bar")}
          >
            Bars
          </button>
          <button
            type="button"
            aria-pressed={mode === "area"}
            onClick={() => setMode("area")}
          >
            Area
          </button>
        </div>
      </div>

      <div className="netpro-series-strip">
        {stats.map((s) => (
          <span key={s.field} className="netpro-series-chip">
            <span className="netpro-series-dot" style={{ backgroundColor: s.color }} aria-hidden="true" />
            <span className="netpro-series-name">{s.name}</span>
            <strong className="tabular-nums">{compactFmt.format(s.total)}</strong>
            <span className="netpro-series-peak tabular-nums">peak {compactFmt.format(s.peak)}/s</span>
          </span>
        ))}
      </div>

      {loading ? (
        <SkeletonLineChart />
      ) : (
        <div className="netpro-chart-stage">
          <Chart key={mode} options={options} series={chartSeries} type={mode} height={chartHeight} />
          {isIdle && (
            <div className="netpro-chart-idle">
              <span>No traffic recorded in this window</span>
              {idleAction && (
                <button type="button" onClick={idleAction.onClick}>
                  {idleAction.label}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
