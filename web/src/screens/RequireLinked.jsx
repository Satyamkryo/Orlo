import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { getState } from "../api.js";

export default function RequireLinked({ children }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    let cancelled = false;
    getState()
      .then((s) => !cancelled && setState(s))
      .catch(() => !cancelled && setState({ linked: false }));
    return () => {
      cancelled = true;
    };
  }, []);
  if (!state) return <p className="p-4 text-base text-ink-muted">Loading…</p>;
  if (!state.linked) return <Navigate to="/parent/link" replace />;
  return children;
}
