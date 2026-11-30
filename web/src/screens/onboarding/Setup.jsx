import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getProfile, updateProfile } from "../../api.js";
import { emit, EVENTS } from "../../lib/events.js";
import { remindersOf, withReminders } from "../../lib/reminders.js";
import { phoneOk } from "../../lib/profileOptions.js";
import OnbScreen from "../../components/onb/OnbScreen.jsx";
import ReminderList from "../../components/ReminderList.jsx";
import {
  NameStep, LovedStep, CallStep, RelationshipStep, SituationsStep, TimeStep,
} from "./steps/SmallSteps.jsx";
import { LanguageStep } from "./steps/LanguageStep.jsx";
import ReviewStep from "./steps/ReviewStep.jsx";

const BLANK = {
  parentName: "",
  parentCallName: "",
  childName: "",
  childPhone: "",
  parentPhone: "",
  relationship: null,
  relationshipOther: "",
  situations: [],
  situationOther: "",
  language: "hi-IN",
  checkinTime: "08:00",
  medicines: [],
};

const filled = (v) => typeof v === "string" && v.trim().length > 0;

// The setup questions, one per screen (spec 3.12). `valid` gates the button.
const STEPS = [
  { id: "name", title: () => "What's your name?", Body: NameStep, valid: (f) => filled(f.childName) },
  { id: "loved", title: () => "Who will Orlo talk to?", Body: LovedStep, valid: (f) => filled(f.parentName) && phoneOk(f.parentPhone) },
  {
    id: "call",
    title: () => "What should Orlo call them?",
    Body: CallStep,
    valid: (f) => filled(f.parentCallName) && f.parentCallName.trim().length <= 30,
  },
  { id: "relationship", title: () => "Who are they to you?", Body: RelationshipStep, valid: (f) => Boolean(f.relationship) && (f.relationship !== "other" || filled(f.relationshipOther)) },
  {
    id: "situations",
    title: () => "What are they going through?",
    helper: (f) => `Optional. This helps Orlo ask the right questions. It's never said to ${f.parentCallName || "them"}.`,
    Body: SituationsStep,
    valid: (f) => !(f.situations || []).includes("other") || filled(f.situationOther),
    skip: true,
  },
  { id: "language", title: (f) => `What language does ${f.parentCallName || "your loved one"} speak?`, Body: LanguageStep, valid: (f) => Boolean(f.language) },
  {
    id: "time",
    title: () => "When should Orlo check in?",
    helper: () => "Early morning, after tea, works for most people.",
    Body: TimeStep,
    valid: (f) => /^\d{2}:\d{2}$/.test(f.checkinTime || ""),
  },
  { id: "reminders", title: (f) => `What should Orlo remind ${f.parentCallName || "them"} about?`, valid: () => true, skip: true },
  { id: "review", title: () => "All set? Here's what Orlo knows", valid: () => true },
];

export default function Setup({ phone }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [index, setIndex] = useState(0);
  const [anim, setAnim] = useState("anim-in-right");
  const [returnToReview, setReturnToReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((p) => !cancelled && start(p))
      .catch(() => !cancelled && start(BLANK));
    function start(p) {
      setForm({ ...BLANK, ...p });
      setReminders(remindersOf(p));
    }
    return () => {
      cancelled = true;
    };
  }, []);

  if (!form) return <p className="p-4 font-body text-base text-ink-muted">Loading…</p>;

  const step = STEPS[index];
  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const go = (next, dir) => {
    setAnim(dir === "back" ? "anim-in-left" : "anim-in-right");
    setIndex(next);
  };

  function back() {
    if (returnToReview && step.id !== "review") {
      setReturnToReview(false);
      go(STEPS.length - 1, "back");
    } else if (index === 0) {
      navigate("/family/verify", { state: { dir: "back" } });
    } else {
      go(index - 1, "back");
    }
  }

  function next() {
    if (returnToReview) {
      setReturnToReview(false);
      go(STEPS.length - 1, "forward");
    } else {
      go(index + 1, "forward");
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const profile = withReminders(
        { ...form, childPhone: phone || form.childPhone || "+910000000000", parentName: form.parentName.trim(), parentPhone: (form.parentPhone || "").trim() || null, parentCallName: form.parentCallName.trim(), childName: form.childName.trim() },
        reminders
      );
      await updateProfile(profile);
      emit(EVENTS.PROFILE_UPDATED);
      navigate("/family/link");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const isReview = step.id === "review";
  const valid = step.valid(form);
  const Body = step.Body;

  return (
    <OnbScreen
      key={step.id}
      anim={anim}
      onBack={back}
      progress={{ step: index + 1, total: STEPS.length }}
      title={step.title(form)}
      helper={step.helper ? step.helper(form) : null}
      cta={{
        label: isReview ? "Looks good" : returnToReview ? "Save" : "Continue",
        disabled: !valid,
        loading: saving,
        onClick: isReview ? save : next,
      }}
      skip={step.skip && !returnToReview ? { label: step.id === "reminders" ? "Skip for now" : "Skip", onClick: () => { if (step.id === "situations") set("situations", []); next(); } } : null}
    >
      {step.id === "reminders" && <ReminderList reminders={reminders} onChange={setReminders} />}
      {isReview && (
        <>
          <ReviewStep
            form={form}
            reminders={reminders}
            onEdit={(id) => {
              setReturnToReview(true);
              go(STEPS.findIndex((s) => s.id === id), "forward");
            }}
          />
          {error && <p role="alert" className="m-0 text-sm font-semibold">{error}</p>}
        </>
      )}
      {Body && <Body form={form} set={set} />}
    </OnbScreen>
  );
}
