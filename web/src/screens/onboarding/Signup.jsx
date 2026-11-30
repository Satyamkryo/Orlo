import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { familySignup } from "../../api.js";
import OnbScreen, { useSlide } from "../../components/onb/OnbScreen.jsx";
import { inputCls, SuggestMenu } from "../../components/onb/fields.jsx";

export default function Signup({ phone, setPhone }) {
  const navigate = useNavigate();
  const anim = useSlide();
  const [digits, setDigits] = useState((phone || "").replace(/^\+91/, "").replace(/\D/g, "").slice(0, 10));
  const [error, setError] = useState(null);
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const valid = digits.length === 10;

  async function submit() {
    if (!valid) return;
    setSaving(true);
    setError(null);
    const full = `+91${digits}`;
    try {
      await familySignup(full);
      setPhone(full);
      navigate("/family/verify");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <OnbScreen
      anim={anim}
      onBack={() => navigate("/role", { state: { dir: "back" } })}
      title="What's your phone number?"
      helper="We'll send you a code. (Demo code: 123456)"
      cta={{ label: "Send code", disabled: !valid, loading: saving, onClick: submit }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="phone" className="mb-1.5 block text-sm font-semibold">
          Phone number
        </label>
        <div className="relative flex gap-2">
          <span className="inline-flex h-14 items-center rounded-button bg-primary-soft px-4 text-base font-semibold">+91</span>
          <input
            id="phone"
            className={inputCls}
            value={digits}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            inputMode="numeric"
            autoComplete="off"
            placeholder="10-digit number"
            aria-describedby="phone-help"
            autoFocus
          />
          {focused && !digits && <SuggestMenu items={["0000000000"]} onPick={setDigits} />}
        </div>        <span id="phone-help" className="sr-only">Enter your 10-digit mobile number</span>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-ink">{error}</p>}
      </form>
    </OnbScreen>
  );
}
