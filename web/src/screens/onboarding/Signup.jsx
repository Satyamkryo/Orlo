import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { familySignup } from "../../api.js";
import Notice from "../../components/Notice.jsx";

export default function Signup({ phone, setPhone }) {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6">
        <h1 className="text-2xl font-bold text-ink">Your phone number</h1>
        <p className="mt-2 text-base text-ink-muted">We use it to link the two phones.</p>
        {error && <div className="mt-4"><Notice tone="danger">{error}</Notice></div>}
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            setError(null);
            try {
              await familySignup(phone);
              navigate("/family/verify");
            } catch (err) {
              setError(err.message);
            } finally {
              setSaving(false);
            }
          }}
        >
          <label className="text-base font-semibold text-ink" htmlFor="phone">Phone</label>
          <input
            id="phone"
            className="w-full rounded-button border border-border bg-surface px-4 py-3 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="+910000000000"
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[48px] items-center justify-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {saving ? "Sending…" : "Send code"}
          </button>
        </form>
      </div>
    </main>
  );
}
