import { useEffect, useState } from "react";
import { getPushStatus, testPush } from "../../api.js";
import { enableFamilyPush, pushPermission, pushSupported } from "../../lib/push.js";
import { SettingsGroup, SettingsRow } from "./SettingsList.jsx";

// Family Settings: ring THIS phone for alerts (spec 2.24). Subscribes this
// device with role "family"; loved-one reminder pushes never reach it.
export default function FamilyNotifications() {
  const [status, setStatus] = useState(null);
  const [permission, setPermission] = useState(() => {
    try {
      return pushPermission();
    } catch {
      return "unsupported";
    }
  });
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => getPushStatus().then((s) => !cancelled && setStatus(s)).catch(() => {});
    load();
    const t = setInterval(load, 4000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);

  async function ringMyPhone() {
    if (!pushSupported()) {
      setResult("This browser can't get notifications. Try Chrome.");
      return;
    }
    setBusy(true);
    setResult("");
    try {
      const next = await enableFamilyPush();
      setPermission(next);
      if (next !== "granted") {
        setResult("Notifications are blocked for this site. Allow them in the browser settings, then try again.");
        return;
      }
      const s = await getPushStatus().catch(() => null);
      if (s) setStatus(s);
      setResult("This phone will ring for alerts.");
    } catch {
      setResult("Couldn't turn on notifications. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setResult("Ringing…");
    try {
      const r = await testPush("family");
      setResult(r.sent ? "Check your phone — it should have rung." : "Couldn't reach any family phone yet.");
    } catch {
      setResult("No family phone is set up yet. Tap “Ring my phone for alerts” first.");
    }
  }

  const family = status ? status.familyDevices || 0 : 0;
  const value = !status
    ? "Checking…"
    : !status.enabled
      ? "Not available"
      : permission === "denied"
        ? "Blocked in this browser"
        : family > 0
          ? `On (${family === 1 ? "1 phone" : `${family} phones`})`
          : "Off";

  return (
    <SettingsGroup
      title="Notifications"
      note={result || "Urgent, safety and scam alerts, the daily update and the weekly note ring the family's phones."}
    >
      <SettingsRow label="Ring my phone for alerts" value={busy ? "Turning on…" : value} onClick={ringMyPhone} />
      {family > 0 && <SettingsRow label="Send a test" value="Ring now" onClick={sendTest} />}
    </SettingsGroup>
  );
}
