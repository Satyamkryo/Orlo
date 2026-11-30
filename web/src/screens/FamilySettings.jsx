import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import { getConfig, getProfile, getState, updateProfile } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import { phoneOk, relationshipLabel, situationsLabel } from "../lib/profileOptions.js";
import { languageName } from "../lib/languages.js";
import { remindersOf, timeLabel, withReminders } from "../lib/reminders.js";
import Notice from "../components/Notice.jsx";
import ResetDemo from "../components/ResetDemo.jsx";
import BackgroundReminders from "../components/family/BackgroundReminders.jsx";
import FamilyNotifications from "../components/family/FamilyNotifications.jsx";
import ReminderList from "../components/ReminderList.jsx";
import BottomSheet from "../components/onb/BottomSheet.jsx";
import { SettingsGroup, SettingsRow } from "../components/family/SettingsList.jsx";
import { LovedStep, CallStep, RelationshipStep, SituationsStep, TimeStep, UpdateTimeStep } from "./onboarding/steps/SmallSteps.jsx";
import { LanguageStep } from "./onboarding/steps/LanguageStep.jsx";


// What each row edits: the fields it owns and the editor from onboarding.
const EDITORS = {
  loved: { title: "Their name and phone", fields: ["parentName", "parentPhone"], Body: LovedStep },
  call: { title: "What Orlo calls them", fields: ["parentCallName"], Body: CallStep },
  relationship: { title: "Who they are to you", fields: ["relationship", "relationshipOther"], Body: RelationshipStep },
  situations: { title: "What they are going through", fields: ["situations", "situationOther"], Body: SituationsStep },
  language: { title: "Language", fields: ["language"], Body: LanguageStep },
  time: { title: "Check-in time", fields: ["checkinTime"], Body: TimeStep },
  updatetime: { title: "Daily update time", fields: ["familyUpdateTime"], Body: UpdateTimeStep },
};

function voiceStatus(config) {
  if (!config) return "Checking…";
  if (config.sarvamEnabled) return "Sarvam ✓";
  if (config.sarvamReason === "limit_reached") return "Browser (daily limit reached)";
  return "Browser (key not set)";
}

function analysisStatus(config) {
  if (!config) return "Checking…";
  if (config.sarvamEnabled && (config.prism || config.llmExtract)) return "Sarvam Prism ✓";
  if (config.sarvamReason === "limit_reached") return "Word lists only (daily limit reached)";
  return "Word lists only (key not set)";
}

export default function FamilySettings() {
  const [profile, setProfile] = useState(null);
  const [config, setConfig] = useState(null);
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const toastTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProfile(), getConfig().catch(() => null), getState().catch(() => null)])
      .then(([p, c, s]) => {
        if (cancelled) return;
        setProfile(p);
        setConfig(c);
        setState(s);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      clearTimeout(toastTimer.current);
    };
  }, []);

  async function save(next) {
    setSaving(true);
    setError(null);
    try {
      const saved = await updateProfile(next);
      setProfile(saved);
      emit(EVENTS.PROFILE_UPDATED);
      setToast(true);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(false), 3000);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  function open(id) {
    setDraft({ ...profile });
    setEditing(id);
  }

  async function commit() {
    const editor = EDITORS[editing];
    const next = { ...profile };
    for (const f of editor.fields) next[f] = draft[f];
    if (editing === "loved" && !phoneOk(draft.parentPhone)) {
      setError("Their phone should be digits, with an optional + at the start.");
      return;
    }
    if (editing === "loved") next.parentPhone = (draft.parentPhone || "").trim() || null;
    if (editing === "relationship" && draft.relationship === "other" && !String(draft.relationshipOther || "").trim()) {
      setError("Tell Orlo who they are to you.");
      return;
    }
    if (editing === "situations" && (draft.situations || []).includes("other") && !String(draft.situationOther || "").trim()) {
      setError("Tell Orlo what they are going through, or unselect Something else.");
      return;
    }
    if (editing === "updatetime") {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.familyUpdateTime || "")) {
        setError("The daily update time must be HH:MM.");
        return;
      }
    }
    if (await save(next)) setEditing(null);
  }

  const editor = editing && EDITORS[editing];
  const reminders = profile ? remindersOf(profile) : [];
  const lang = profile ? languageName(profile.language) : null;
  const usage = config && config.sarvamUsage;

  return (
    <main className="flex min-h-full flex-col gap-4 font-body text-ink">
      <header className="flex items-center gap-3">
        <Link
          to="/family"
          aria-label="Back to the dashboard"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface shadow-card hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <ArrowLeft size={22} aria-hidden />
        </Link>
        <h1 className="m-0 text-[26px] font-semibold leading-8">Settings</h1>
      </header>

      {error && <Notice tone="danger">{error}</Notice>}
      {!profile && !error && <p className="m-0 text-base text-ink-muted">Loading…</p>}

      {profile && (
        <>
          <SettingsGroup title="Loved one" note="What they are going through is never said to them.">
            <SettingsRow label="Name" value={profile.parentName} onClick={() => open("loved")} />
            <SettingsRow label="Phone" value={profile.parentPhone || "Not set"} onClick={() => open("loved")} />
            <SettingsRow label="Called" value={profile.parentCallName} onClick={() => open("call")} />
            <SettingsRow label="Relationship" value={relationshipLabel(profile) || "Not set"} onClick={() => open("relationship")} />
            <SettingsRow
              label="Going through"
              value={situationsLabel(profile) || "Nothing selected"}
              onClick={() => open("situations")}
            />
            <SettingsRow label="Language" value={`${lang.native} (${lang.english})`} onClick={() => open("language")} />
            <SettingsRow label="Check-in time" value={timeLabel(profile.checkinTime)} onClick={() => open("time")} />
            <SettingsRow label="Daily update time" value={timeLabel(profile.familyUpdateTime || "20:00")} onClick={() => open("updatetime")} />
          </SettingsGroup>

          <section className="flex flex-col gap-2" aria-label="Reminders">
            <h2 className="m-0 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-muted">Reminders</h2>
            <ReminderList reminders={reminders} onChange={(next) => save(withReminders(profile, next))} canRefresh />
          </section>

          <SettingsGroup title="Linked phone">
            <SettingsRow label="Status" value={state && state.linked ? "Linked" : "Not linked yet"} />
          </SettingsGroup>

          <SettingsGroup title="Voice">
            <SettingsRow label="Orlo's voice" value="Female" />
            <SettingsRow label="Provider" value={voiceStatus(config)} />
            {usage && <SettingsRow label="Sarvam calls today" value={`${usage.used} of ${usage.limit > 0 ? usage.limit : "no limit"} used`} />}
          </SettingsGroup>

          <SettingsGroup title="Analysis">
            <SettingsRow label="Reads the talk with" value={analysisStatus(config)} />
          </SettingsGroup>

          <BackgroundReminders parent={profile.parentCallName} />

          <FamilyNotifications />

          <ResetDemo />
        </>
      )}

      {editor && (
        <BottomSheet
          title={editor.title}
          onClose={() => setEditing(null)}
          footer={
            <button
              type="button"
              onClick={commit}
              disabled={saving}
              className="inline-flex h-14 w-full items-center justify-center rounded-button bg-primary text-base font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          }
        >
          <div className="flex flex-col gap-4 pb-2">
            <editor.Body form={draft} set={(f, v) => setDraft((d) => ({ ...d, [f]: v }))} />
          </div>
        </BottomSheet>
      )}

      <div aria-live="polite" role="status" className="pointer-events-none sticky bottom-2 mt-auto flex justify-center">
        {toast && (
          <span className="anim-fade inline-flex items-center gap-1.5 rounded-pill bg-primary px-4 py-2 text-sm font-semibold text-white shadow-card">
            <Check size={16} aria-hidden /> Saved
          </span>
        )}
      </div>
    </main>
  );
}
