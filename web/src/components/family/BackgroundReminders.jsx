import { useEffect, useState } from "react";
import { getPushStatus, testPush } from "../../api.js";
import { SettingsGroup, SettingsRow } from "./SettingsList.jsx";

// Family Settings: does the loved one's phone ring for reminders when Orlo is
// closed (spec 1.17 R7)? Shows how many phones are set up and rings them once.
export default function BackgroundReminders({ parent }) {
  const [status, setStatus] = useState(null);
  const [result, setResult] = useState("");
  const who = parent || "your loved one";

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

  async function ringNow() {
    setResult("Ringing…");
    try {
      const r = await testPush();
      setResult(r.sent ? `Rang ${r.sent === 1 ? "their phone" : `${r.sent} phones`}.` : "Couldn't reach their phone.");
    } catch {
      setResult("No phone is set up yet.");
    }
  }

  const devices = status ? status.devices : 0;
  const value = !status ? "Checking…" : !status.enabled ? "Not available" : devices ? `On (${devices === 1 ? "1 phone" : `${devices} phones`})` : "Not turned on yet";
  const note = devices
    ? `${who}'s phone rings when a reminder is due, even when Orlo is closed.`
    : `On ${who}'s phone, open Orlo and tap "Ring my phone for reminders". On iPhone, add Orlo to the home screen first.`;

  return (
    <SettingsGroup title="Background reminders" note={result ? `${result} ${note}` : note}>
      <SettingsRow label="Ring their phone" value={value} />
      {devices > 0 && <SettingsRow label="Test it" value="Ring now" onClick={ringNow} />}
    </SettingsGroup>
  );
}
