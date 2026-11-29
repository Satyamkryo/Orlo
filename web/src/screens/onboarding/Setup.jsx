import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getProfile, updateProfile } from "../../api.js";
import { emit, EVENTS } from "../../lib/events.js";
import Notice from "../../components/Notice.jsx";
import ProfileForm from "../../components/ProfileForm.jsx";

export default function Setup() {
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((p) => !cancelled && setInitial(p))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);
  if (error) {
    return (
      <main className="flex min-h-full justify-center bg-bg">
        <div className="w-full max-w-[430px] p-6"><Notice tone="danger">{error}</Notice></div>
      </main>
    );
  }
  if (!initial) return <p className="p-4 text-base text-ink-muted">Loading…</p>;
  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6 pb-10">
        <h1 className="text-2xl font-bold text-ink">Set up Orlo</h1>
        <p className="mt-2 text-base text-ink-muted">Orlo uses these names and medicines when talking.</p>
        <div className="mt-4">
          <ProfileForm
            initial={initial}
            saveLabel="Continue"
            saving={saving}
            serverError={error}
            onSave={async (form) => {
              setSaving(true);
              setError(null);
              try {
                await updateProfile(form);
                emit(EVENTS.PROFILE_UPDATED);
                navigate("/family/link");
              } catch (err) {
                setError(err.message);
              } finally {
                setSaving(false);
              }
            }}
          />
        </div>
      </div>
    </main>
  );
}
