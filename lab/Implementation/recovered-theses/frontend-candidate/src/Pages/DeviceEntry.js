import React, { useEffect, useState } from "react";
import axios from "axios";
import { Navigate, useSearchParams } from "react-router-dom";

function SelectDevice({ kind }) {
  const [destination, setDestination] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const picker = `/dashboard/${kind}View`;
    axios.get(`${process.env.REACT_APP_BASE_URL}/${kind}/${kind}s`, {
      signal: controller.signal, timeout: 10000,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const id = Array.isArray(data) && data.length === 1 ? data[0]?.id : null;
      setDestination(id == null ? picker : `/dashboard/${kind}?id=${encodeURIComponent(id)}`);
    }).catch(() => {
      if (!controller.signal.aborted) setDestination(picker);
    });
    return () => controller.abort();
  }, [kind]);
  return destination ? <Navigate replace to={destination} /> : <p role="status">Loading devices…</p>;
}

export default function DeviceEntry({ kind, children }) {
  const [params] = useSearchParams();
  return params.get("id") ? children : <SelectDevice key={kind} kind={kind} />;
}
