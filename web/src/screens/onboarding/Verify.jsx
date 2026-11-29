import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { familyVerify } from "../../api.js";
import Notice from "../../components/Notice.jsx";

export default function Verify({ phone }) {
  const navigate = useNavigate();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  if (!phone) {
    return (
      <main className="flex min-h-full justify-center bg-bg">
        <div className="w-full max-w-[430px] p-6">
          <Notice tone="warning">Enter your phone number first.</Notice>
          <button
            type="button"
            onClick={() => navigate("/family/signup")}
            className="mt-4 font-semibold text-primary"
          >
            ← Back to signup
          </button>
        </div>
      </main>
    );
  }
  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6">
        <h1 className="text-2xl font-bold text-ink">Enter the 6-digit code</h1>
        <p className="mt-2 text-base text-ink-muted">Sent to {phone} (demo: it is 123456).</p>
        {error && <div className="mt-4"><Notice tone="danger">{error}</Notice></div>}
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            setError(null);
            try {
              await familyVerify(phone, otp);
              navigate("/family/setup");
            } catch (err) {
              setError(err.message);
            } finally {
              setSaving(false);
            }
          }}
        >
          <label className="text-base font-semibold text-ink" htmlFor="otp">Code</label>
          <input
            id="otp"
            className="w-full rounded-button border border-border bg-surface px-4 py-3 text-center text-2xl tracking-[0.5em] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            maxLength={6}
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[48px] items-center justify-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {saving ? "Checking…" : "Verify"}
          </button>
        </form>
      </div>
    </main>
  );
}
