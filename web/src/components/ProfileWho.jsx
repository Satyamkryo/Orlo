import { phoneInput } from "../lib/phoneInput.js";
import { CALL_NAMES, RELATIONSHIPS, SITUATIONS } from "../lib/profileOptions.js";

const inputCls =
  "w-full rounded-button border border-border bg-surface px-4 py-3 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const labelCls = "mb-1 block text-base font-semibold text-ink";

function Chip({ selected, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-[44px] rounded-pill border px-4 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        selected ? "border-primary bg-primary-soft text-ink" : "border-border bg-surface text-ink hover:bg-surface-muted"
      }`}
    >
      {children}
    </button>
  );
}

// Who Orlo talks to: name, what Orlo calls them, relationship, situations (spec 1.13).
export default function ProfileWho({ form, set }) {
  const situations = form.situations || [];
  function toggleSituation(id) {
    set("situations", situations.includes(id) ? situations.filter((s) => s !== id) : [...situations, id]);
  }
  return (
    <>
      <div>
        <label className={labelCls} htmlFor="parentName">Their name</label>
        <input id="parentName" className={inputCls} value={form.parentName} onChange={(e) => set("parentName", e.target.value)} required />
      </div>
      <div>
        <label className={labelCls} htmlFor="parentCallName">What should Orlo call them?</label>
        <div className="mb-2 flex flex-wrap gap-2">
          {CALL_NAMES.map((n) => (
            <Chip key={n} selected={form.parentCallName === n} onClick={() => set("parentCallName", n)}>{n}</Chip>
          ))}
        </div>
        <input id="parentCallName" className={inputCls} maxLength={30} value={form.parentCallName} onChange={(e) => set("parentCallName", e.target.value)} placeholder="Or type a name" required />
        <p className="mt-1 text-sm text-ink-muted">Orlo says exactly this name in every line.</p>
      </div>
      <div>
        <label className={labelCls} htmlFor="relationship">Who are they to you?</label>
        <select id="relationship" className={inputCls} value={form.relationship || ""} onChange={(e) => set("relationship", e.target.value || null)}>
          <option value="">Choose (optional)</option>
          {RELATIONSHIPS.map(([id, label]) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className={labelCls}>What are they going through?</legend>
        <p className="mb-2 text-sm text-ink-muted">Optional. Only used to choose better questions. Orlo never says it aloud.</p>
        <div className="flex flex-wrap gap-2">
          {SITUATIONS.map(([id, label]) => (
            <Chip key={id} selected={situations.includes(id)} onClick={() => toggleSituation(id)}>{label}</Chip>
          ))}
        </div>
      </fieldset>
      <div>
        <label className={labelCls} htmlFor="childName">Your name</label>
        <input id="childName" className={inputCls} value={form.childName} onChange={(e) => set("childName", e.target.value)} required />
      </div>
      <div>
        <label className={labelCls} htmlFor="childPhone">Your phone</label>
        <input id="childPhone" className={inputCls} type="tel" inputMode="tel" autoComplete="tel" maxLength={16} value={form.childPhone} onChange={(e) => set("childPhone", phoneInput(e.target.value))} required />
      </div>
    </>
  );
}
