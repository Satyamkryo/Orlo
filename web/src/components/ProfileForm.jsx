import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

export const LANGS = ["en-IN", "hi-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"];

const inputCls =
  "w-full rounded-button border border-border bg-surface px-4 py-3 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const labelCls = "mb-1 block text-base font-semibold text-ink";

function emptyMed() {
  return { id: `m${Date.now().toString(36)}`, name: "", dose: "", time: "08:00" };
}

// Profile editor shared by family Setup and Settings.
export default function ProfileForm({ initial, onSave, saving, serverError, saveLabel = "Save" }) {
  const [form, setForm] = useState(initial);

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }
  function setMed(index, field, value) {
    setForm((f) => ({
      ...f,
      medicines: f.medicines.map((m, i) => (i === index ? { ...m, [field]: value } : m)),
    }));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <label className={labelCls} htmlFor="parentName">Parent&apos;s name</label>
        <input id="parentName" className={inputCls} value={form.parentName} onChange={(e) => set("parentName", e.target.value)} required />
      </div>
      <div>
        <label className={labelCls} htmlFor="parentCallName">What do you call them?</label>
        <input id="parentCallName" className={inputCls} value={form.parentCallName} onChange={(e) => set("parentCallName", e.target.value)} required />
        <p className="mt-1 text-sm text-ink-muted">Orlo uses this name when speaking.</p>
      </div>
      <div>
        <label className={labelCls} htmlFor="childName">Your name</label>
        <input id="childName" className={inputCls} value={form.childName} onChange={(e) => set("childName", e.target.value)} required />
      </div>
      <div>
        <label className={labelCls} htmlFor="childPhone">Your phone</label>
        <input id="childPhone" className={inputCls} value={form.childPhone} onChange={(e) => set("childPhone", e.target.value)} required />
      </div>
      <div className="flex gap-4">
        <div className="flex-1">
          <label className={labelCls} htmlFor="language">Language</label>
          <select id="language" className={inputCls} value={form.language} onChange={(e) => set("language", e.target.value)}>
            {LANGS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className={labelCls} htmlFor="checkinTime">Check-in time</label>
          <input id="checkinTime" type="time" className={inputCls} value={form.checkinTime} onChange={(e) => set("checkinTime", e.target.value)} required />
        </div>
      </div>

      <fieldset>
        <legend className={labelCls}>Medicines</legend>
        <div className="flex flex-col gap-3">
          {form.medicines.map((m, i) => (
            <div key={m.id} className="rounded-card border border-border bg-surface p-3">
              <div className="flex flex-col gap-2">
                <input aria-label={`Medicine ${i + 1} name`} className={inputCls} placeholder="Name, e.g. BP tablet" value={m.name} onChange={(e) => setMed(i, "name", e.target.value)} required />
                <div className="flex gap-2">
                  <input aria-label={`Medicine ${i + 1} dose`} className={inputCls} placeholder="Dose, e.g. 1 tablet" value={m.dose} onChange={(e) => setMed(i, "dose", e.target.value)} />
                  <input aria-label={`Medicine ${i + 1} time`} type="time" className={inputCls} value={m.time} onChange={(e) => setMed(i, "time", e.target.value)} required />
                  <button type="button" aria-label={`Remove ${m.name || `medicine ${i + 1}`}`}
                    onClick={() => setForm((f) => ({ ...f, medicines: f.medicines.filter((_, j) => j !== i) }))}
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-button border border-border text-danger hover:bg-danger-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                    <Trash2 size={20} aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setForm((f) => ({ ...f, medicines: [...f.medicines, emptyMed()] }))}
          className="mt-3 inline-flex min-h-[48px] items-center gap-2 rounded-button border border-border bg-surface px-4 font-semibold text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          <Plus size={20} aria-hidden /> Add medicine
        </button>
      </fieldset>

      {serverError && <p className="text-base font-semibold text-danger">{serverError}</p>}

      <button type="submit" disabled={saving}
        className="inline-flex min-h-[48px] items-center justify-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60">
        {saving ? "Saving…" : saveLabel}
      </button>
    </form>
  );
}
