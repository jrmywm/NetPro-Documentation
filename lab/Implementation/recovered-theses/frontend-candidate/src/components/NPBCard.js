import React from "react";

const truncate = (str, max) => {
  const value = String(str || "");
  if (value.length <= max) return value;
  return value.slice(0, max).trimEnd() + "…";
};

const NPBCard = ({ name, status, location }) => {
  const isHealthy = status === "Active";
  return (
    <article className="group rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-all duration-150 hover:border-blue-300 hover:bg-white hover:shadow-md">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="netpro-badge blue">Packet Broker</span>
        <span className={isHealthy ? "netpro-badge healthy" : "netpro-badge"}>
          {status || "Unknown"}
        </span>
      </div>
      <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
        {truncate(name || "Unnamed NPB", 22)}
      </h3>
      <p className="mt-1 text-sm text-slate-500 min-h-[1.25rem]">
        {truncate(location || "No location", 34)}
      </p>
    </article>
  );
};

export default NPBCard;
