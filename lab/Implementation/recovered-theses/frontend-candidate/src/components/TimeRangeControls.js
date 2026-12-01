import React, { useEffect, useState } from "react";
import { formatAgo, MAX_CUSTOM_MS } from "../hooks/usePacketTimeline";

const localInputValue = (time) => {
  if (!Number.isFinite(time)) return "";
  const date = new Date(time - new Date(time).getTimezoneOffset() * 60000);
  return date.toISOString().slice(0, 16);
};

export default function TimeRangeControls({ timeline }) {
  const { selection, paused, choosePreset, applyCustom, pause, resumeLive } = timeline;
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [validation, setValidation] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (selection.kind === "custom") {
      setStart(localInputValue(selection.start));
      setEnd(localInputValue(selection.end));
    }
  }, [selection]);

  const submitCustom = (event) => {
    event.preventDefault();
    const from = new Date(start).getTime();
    const to = new Date(end).getTime();
    const currentNow = Date.now();
    if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) return setValidation("Choose a start before the end.");
    if (to > currentNow) return setValidation("The end time must not be in the future.");
    if (to - from > MAX_CUSTOM_MS) return setValidation("Custom ranges are limited to 24 hours.");
    setValidation("");
    applyCustom(from, to);
  };

  return (
    <section className="netpro-timebar" aria-label="Chart time window">
      <div className="netpro-timebar-top">
        <div className="netpro-timebar-group">
          <div className="netpro-segmented">
            {[["5m", "Last 5 minutes"], ["15m", "Last 15 minutes"], ["1h", "Last hour"]].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={selection.kind === "preset" && selection.preset === key}
                onClick={() => choosePreset(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {paused ? (
            <button type="button" className="netpro-live-btn is-paused" onClick={resumeLive}>
              Live
            </button>
          ) : (
            <button type="button" className="netpro-live-btn" onClick={pause}>
              Pause
            </button>
          )}
          <div className="netpro-live-status" aria-live="polite">
            <span className={`netpro-live-dot ${paused ? "paused" : ""}`} aria-hidden="true" />
            <span>{paused ? "Paused" : "Live"}</span>
            <span>·</span>
            <span>Last sample: {formatAgo(timeline.lastSampleAt, now)}</span>
          </div>
        </div>

        <form className="netpro-timebar-custom" onSubmit={submitCustom}>
          <label className="netpro-timebar-field">
            <span>From</span>
            <input
              aria-label="Custom start"
              type="datetime-local"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label className="netpro-timebar-field">
            <span>To</span>
            <input
              aria-label="Custom end"
              type="datetime-local"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
          <button type="submit" className="netpro-timebar-apply">Apply custom range</button>
        </form>
      </div>

      {selection.kind === "custom" && (
        <p className="mt-2 text-xs font-medium text-blue-700">Custom range · paused · local timezone</p>
      )}
      {validation && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{validation}</p>}
      {timeline.error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">Timeline request failed: {timeline.error}</p>}
      {timeline.partial && (
        <p role="status" className="mt-2 text-xs font-medium text-amber-800">
          History limit reached (20,000 samples); this time window is only partially covered.
        </p>
      )}
    </section>
  );
}
