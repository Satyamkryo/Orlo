import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProfile, updateProfile, getConfig } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import Notice from "../components/Notice.jsx";
import ProfileForm from "../components/ProfileForm.jsx";
import ResetDemo from "../components/ResetDemo.jsx";

export default function FamilySettings() {
  const [form, setForm] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProfile(), getConfig().catch(() => ({ sarvamEnabled: true, sarvamReason: "ok" }))])
      .then(([profile, cfg]) => {
        if (!cancelled) {
          setForm(profile);
          setConfig(cfg);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-4 pb-10">
        <Link to="/family" className="font-semibold text-primary">
          ← Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-ink">Settings</h1>

        {config && !config.sarvamEnabled && config.sarvamReason === "limit_reached" && (
          <div className="mt-4">
            <Notice>Daily Sarvam limit reached. Using browser speech until tomorrow.</Notice>
          </div>
        )}

        {config && !config.sarvamEnabled && config.sarvamReason !== "limit_reached" && (
          <div className="mt-4">
            <Notice>
              Sarvam key not set. Using your browser&apos;s speech. Add SARVAM_API_KEY for more
              Indian languages.
            </Notice>
          </div>
        )}

        {error && (
          <div className="mt-4">
            <Notice tone="danger">{error}</Notice>
          </div>
        )}
        {saved && (
          <div className="mt-4">
            <Notice tone="success">Saved. Orlo will use these names and medicines from tomorrow.</Notice>
          </div>
        )}

        {!form && !error && <p className="mt-4 text-base text-ink-muted">Loading…</p>}

        {form && (
          <div className="mt-4">
            <ProfileForm
              initial={form}
              saving={saving}
              serverError={error}
              onSave={async (next) => {
                setSaving(true);
                setError(null);
                try {
                  const savedProfile = await updateProfile(next);
                  setForm(savedProfile);
                  setSaved(true);
                  emit(EVENTS.PROFILE_UPDATED);
                } catch (err) {
                  setError(err.message);
                } finally {
                  setSaving(false);
                }
              }}
            />
          </div>
        )}
        <ResetDemo />
      </div>
    </main>
  );
}
