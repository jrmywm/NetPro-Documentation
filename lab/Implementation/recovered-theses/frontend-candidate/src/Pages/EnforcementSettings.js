import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const features = {
  quic: {
    title: "QUIC blocking",
    description: "Control experimental HTTP/3 enforcement. TCP/TLS policy processing remains active.",
  },
  firewall: {
    title: "Gateway firewall",
    description: "Optional IP-based enforcement for the lab endpoint. A matching explicit IP rule can block both TCP/TLS and HTTP/3.",
  },
};

async function requestSettings(method = "GET", update, key) {
  const token = localStorage.getItem("token");
  const response = await fetch("/api/enforcement-settings", {
    method,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token || ""}`,
      ...(update && { "Content-Type": "application/json", "X-NetPro-Operator-Key": key }),
    },
    ...(update && { body: JSON.stringify(update) }),
  });
  if (response.status === 401) throw new Error("Sign in to view these settings.");
  if (response.status === 403) throw new Error("Only a lab operator can change these settings.");
  if (response.status === 409) throw new Error("A settings update is in progress. Try again in a moment.");
  if (!response.ok) throw new Error("The gateway state could not be verified. Reload to check the current state.");
  const settings = await response.json();
  if (Object.keys(features).some((featureKey) => ![true, false, null].includes(settings[featureKey]))) {
    throw new Error("The server returned an invalid enforcement status.");
  }
  return settings;
}

export default function EnforcementSettings() {
  const [settings, setSettings] = useState(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    requestSettings()
      .then((value) => { if (mounted) setSettings(value); })
      .catch((err) => { if (mounted) setError(err.message); })
      .finally(() => { if (mounted) setBusy(false); });
    return () => { mounted = false; };
  }, []);

  async function change(feature) {
    setBusy(true);
    setError("");
    try {
      setSettings(await requestSettings("PUT", { feature, enabled: !settings[feature] }, key));
    } catch (err) {
      setError(err.message);
      setSettings(await requestSettings().catch(() => null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="max-w-3xl text-slate-900">
      <div className="netpro-page-lead">
        <div>
          <div className="netpro-kicker">Policy controls</div>
          <h1 className="netpro-title">Enforcement settings</h1>
          <p>Toggle experimental HTTP/3 and gateway firewall controls for the NetPro lab.</p>
        </div>
        <Link to="/dashboard" className="netpro-btn-secondary">← Back to overview</Link>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      <section className="netpro-panel mb-5">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-slate-800">Operator key</span>
          <input
            type="password"
            autoComplete="off"
            value={key}
            placeholder="Enter lab operator key to unlock changes"
            onChange={(event) => setKey(event.target.value)}
            className="w-full max-w-md rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-blue-600"
          />
        </label>
        <p className="mt-2 text-xs text-slate-500">Operator authorization is required before toggling enforcement switches.</p>
      </section>

      <div className="space-y-3" aria-busy={busy}>
        {Object.entries(features).map(([feature, item]) => {
          const enabled = settings?.[feature];
          const known = typeof enabled === "boolean";
          return (
            <section
              key={feature}
              className="netpro-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>{item.title}</span>
                  {feature === "quic" && (
                    <span className="netpro-badge orange">Beta</span>
                  )}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{item.description}</p>
              </div>
              <button
                type="button"
                role={known ? "switch" : undefined}
                aria-label={item.title}
                aria-checked={known ? enabled : undefined}
                disabled={!known || busy || !key}
                onClick={() => change(feature)}
                className={`min-w-28 rounded-lg border px-4 py-2 text-sm font-semibold transition-all disabled:opacity-55 ${
                  known && enabled
                    ? "border-orange-600 bg-orange-500 text-white shadow-sm hover:bg-orange-600"
                    : known
                      ? "border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                {known ? (enabled ? "On" : "Off") : "Unavailable"}
              </button>
            </section>
          );
        })}
      </div>
    </main>
  );
}
