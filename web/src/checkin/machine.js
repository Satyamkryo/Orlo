// Check-in state machine (spec 2.10). Pure reducer: no React, no I/O.
// The hook (useCheckin.js) speaks/listens and dispatches the results here.
//
// Answer understanding (yes/no, urgent, medical) lives in understand.js,
// whose word lists must stay in sync with server/src/lib/lexicon.js. Both the
// native transcript and the English translation (when Sarvam sends one) are
// checked. The confirmed medicine answer is sent as `taken` and saved as is;
// the server `extract` derives everything else.

import { classifyYesNo, detectUrgent, detectMedical } from "./understand.js";
import { detectSafety } from "./safety.js";
import { remindersOf } from "../lib/reminders.js";

export function classifyClientYesNo(text, englishText) {
  return classifyYesNo(text, englishText);
}

export function detectClientUrgent(text, englishText) {
  return detectUrgent(text, englishText);
}

export function detectClientMedical(text, englishText) {
  return detectMedical(text, englishText);
}

// Timing of one spoken answer, from the speech provider. Missing values stay
// null (never 0) so a typed or button answer cannot look like a fast one.
function timingOf(action) {
  const t = (action && action.timing) || {};
  const num = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  return { speechSeconds: num(t.speechSeconds), latencySeconds: num(t.latencySeconds), pauses: num(t.pauses) };
}

export function buildQuestions(profile) {
  const qs = [];
  for (const med of (profile && profile.medicines) || []) {
    qs.push({ id: "ask_med", medicineId: med.id, medicineName: med.name });
  }
  qs.push({ id: "ask_meal" }, { id: "ask_outing" }, { id: "ask_anything" });
  return qs;
}

// The questions for a plan from GET /api/plan: ["ask_med:m1", "ask_meal", "ask_rem_done:r2", ...].
// Anything the profile no longer has (a deleted medicine) is skipped. An empty
// result means "use the built-in questions".
export function questionsFromPlan(plan, profile) {
  const meds = new Map(((profile && profile.medicines) || []).map((m) => [m.id, m]));
  const reminders = new Map(remindersOf(profile || {}).map((r) => [r.id, r]));
  const out = [];
  for (const entry of Array.isArray(plan) ? plan : []) {
    const [id, ref] = String(entry).split(":");
    if (id === "ask_med") {
      const med = meds.get(ref);
      if (med) out.push({ id, medicineId: med.id, medicineName: med.name });
    } else if (id === "ask_rem_done") {
      const r = reminders.get(ref);
      if (r) out.push({ id, reminderId: r.id, label: r.label });
    } else if (id) {
      out.push({ id });
    }
  }
  return out;
}

export function initialState() {
  return {
    phase: "idle",
    questions: [],
    qIndex: -1,
    say: null,
    answers: [],
    confirm: null,
    retries: 0,
    silences: 0,
    urgent: false,
    // Said something about not wanting to live: Orlo answers gently, the family is told at once.
    safety: false,
    language: "en-IN",
    urgentWords: [],
    medicalAsked: false,
    saveError: null,
  };
}

function speak(state, line, after, extra = {}) {
  return { ...state, phase: "speak", say: { line, slow: false, after, ...extra } };
}

function speakSlow(state, line, after) {
  return { ...state, phase: "speak", say: { line, slow: true, after } };
}

function askLine(question) {
  return question.id;
}

// Move to the next question, or to the closing line when done.
function advance(state) {
  const qIndex = state.qIndex + 1;
  const base = { ...state, qIndex, confirm: null, retries: 0, silences: 0 };
  if (qIndex >= state.questions.length) {
    return speak(base, "closing", { to: "save" });
  }
  return speak(base, askLine(state.questions[qIndex]), { to: "listen" });
}

function pushAnswer(state, fields) {
  const q = state.questions[state.qIndex];
  return {
    ...state,
    answers: [
      ...state.answers,
      {
        questionId: q ? q.id : "ask_anything",
        medicineId: q && q.medicineId,
        medicineName: q && q.medicineName,
        reminderId: q && q.reminderId,
        transcript: "",
        englishTranscript: null,
        inputMethod: "voice",
        retries: state.retries,
        silences: state.silences,
        replySeconds: null,
        speechSeconds: null,
        latencySeconds: null,
        pauses: null,
        ...fields,
      },
    ],
  };
}

// Unclear/empty answer handling shared by HEARD and NOISE.
function unclearAnswer(state) {
  const q = state.questions[state.qIndex];
  const isMed = q && q.id === "ask_med";
  if (state.retries >= 2) {
    if (isMed) return speak(state, "use_buttons", { to: "buttons" });
    return advance(pushAnswer(state, {}));
  }
  return speak({ ...state, retries: state.retries + 1 }, "retry_noise", {
    to: state.phase === "listenConfirm" ? "listenConfirm" : "listen",
  });
}

export function reducer(state, action) {
  switch (action.type) {
    case "START": {
      const fresh = { ...initialState(), questions: action.questions || [], language: action.language || "en-IN" };
      return speak(fresh, "greeting", { to: "advance" });
    }

    case "SPOKEN": {
      const after = (state.say && state.say.after) || {};
      switch (after.to) {
        case "listen":
          return { ...state, phase: "listen", say: null };
        case "listenConfirm":
          return { ...state, phase: "listenConfirm", say: null };
        case "advance":
          return advance({ ...state, say: null });
        case "urgent":
          return { ...state, phase: "urgent", say: null };
        case "confirmLine": {
          const taken = (state.confirm && state.confirm.taken) || "yes";
          return speak(
            state,
            taken === "yes" ? "confirm_med_yes" : "confirm_med_no",
            { to: "listenConfirm" }
          );
        }
        case "buttons":
          return { ...state, phase: "buttons", say: null };
        case "save":
          return { ...state, phase: "save", say: null };
        default:
          return state;
      }
    }

    case "HEARD": {
      if (state.phase !== "listen") return state;
      const text = action.text || "";
      const english = action.englishTranscript || "";
      const q = state.questions[state.qIndex];

      // After every answer: safety, urgent and medical checks first.
      if (detectSafety(text, english, state.language)) {
        const said = pushAnswer(state, {
          transcript: text,
          englishTranscript: action.englishTranscript || null,
          inputMethod: action.inputMethod || "voice",
          prompt: action.prompt || "",
          replySeconds: action.replySeconds ?? null,
          ...timingOf(action),
        });
        return speak({ ...said, safety: true }, "safety", { to: "urgent" });
      }
      const urgent = detectClientUrgent(text, english);
      let next = state;
      if (urgent.length > 0) {
        next = pushAnswer(next, {
          transcript: text,
          englishTranscript: action.englishTranscript || null,
          inputMethod: action.inputMethod || "voice",
          prompt: action.prompt || "",
          replySeconds: action.replySeconds ?? null,
          ...timingOf(action),
        });
        next = {
          ...next,
          urgent: true,
          urgentWords: [...new Set([...next.urgentWords, ...urgent])],
        };
        return speak(next, "urgent", { to: "urgent" });
      }
      if (detectClientMedical(text, english)) next = { ...next, medicalAsked: true };

      if (q && q.id === "ask_med") {
        const taken = classifyClientYesNo(text, english);
        if (taken === "unclear") return unclearAnswer(next);
        const withAnswer = {
          ...next,
          confirm: {
            taken,
            unclear: 0,
            reasked: false,
            transcript: text,
            englishTranscript: action.englishTranscript || null,
            timing: timingOf(action),
          },
        };
        const line = taken === "yes" ? "confirm_med_yes" : "confirm_med_no";
        // Say the medical line first, then the confirm line.
        if (next.medicalAsked && !state.medicalAsked) {
          return speak(withAnswer, "medical", { to: "confirmLine" });
        }
        return speak(withAnswer, line, { to: "listenConfirm" });
      }

      // Open question.
      next = pushAnswer(next, {
        transcript: text,
        englishTranscript: action.englishTranscript || null,
        inputMethod: action.inputMethod || "voice",
        prompt: action.prompt || "",
        replySeconds: action.replySeconds ?? null,
        ...timingOf(action),
      });
      if (text.trim()) {
        if (next.medicalAsked && !state.medicalAsked) {
          return speak(next, "medical", { to: "advance" });
        }
        return advance(next);
      }
      return unclearAnswer(next);
    }

    case "HEARD_CONFIRM": {
      if (state.phase !== "listenConfirm") return state;
      const text = action.text || "";
      const english = action.englishTranscript || "";
      if (detectSafety(text, english, state.language)) {
        const confirm = state.confirm || {};
        const said = pushAnswer(state, {
          transcript: text,
          englishTranscript: action.englishTranscript || confirm.englishTranscript || null,
          taken: "unclear",
          inputMethod: action.inputMethod || "voice",
          prompt: action.prompt || "",
          replySeconds: action.replySeconds ?? null,
          ...timingOf(action),
        });
        return speak({ ...said, confirm: null, safety: true }, "safety", { to: "urgent" });
      }
      const urgent = detectClientUrgent(text, english);
      if (urgent.length > 0) {
        // Keep what was said: the saved check-in must carry the urgent words
        // (the family alert is built from the turns). The medicine answer
        // itself was never confirmed, so it is saved as unclear.
        const confirm = state.confirm || {};
        const withAnswer = pushAnswer(state, {
          transcript: text,
          englishTranscript: action.englishTranscript || confirm.englishTranscript || null,
          taken: "unclear",
          inputMethod: action.inputMethod || "voice",
          prompt: action.prompt || "",
          replySeconds: action.replySeconds ?? null,
          ...timingOf(action),
        });
        const next = {
          ...withAnswer,
          confirm: null,
          urgent: true,
          urgentWords: [...new Set([...state.urgentWords, ...urgent])],
        };
        return speak(next, "urgent", { to: "urgent" });
      }
      let next = state;
      if (detectClientMedical(text, english)) next = { ...next, medicalAsked: true };
      const verdict = classifyClientYesNo(text, english);
      const confirm = state.confirm || { taken: "yes", unclear: 0, reasked: false };

      if (verdict === "yes") {
        next = pushAnswer(next, {
          transcript: confirm.transcript || "",
          // The saved turn pairs the original answer with its own
          // translation, not the translation of the "yes" confirm reply.
          englishTranscript: confirm.englishTranscript || null,
          taken: confirm.taken,
          inputMethod: action.inputMethod || "voice",
          prompt: action.prompt || "",
          replySeconds: action.replySeconds ?? null,
          ...timingOf({ timing: confirm.timing }),
        });
        next = { ...next, confirm: null };
        if (next.medicalAsked && !state.medicalAsked) return speak(next, "medical", { to: "advance" });
        return advance(next);
      }
      if (verdict === "no") {
        if (!confirm.reasked) {
          // Misheard: ask the medicine question once more.
          const again = {
            ...next,
            confirm: null,
            retries: 0,
            silences: 0,
          };
          return speak(again, askLine(next.questions[next.qIndex]), { to: "listen" });
        }
        next = pushAnswer(next, {
          transcript: confirm.transcript || "",
          englishTranscript: confirm.englishTranscript || null,
          taken: "unclear",
          inputMethod: action.inputMethod || "voice",
          prompt: action.prompt || "",
          replySeconds: action.replySeconds ?? null,
          ...timingOf({ timing: confirm.timing }),
        });
        next = { ...next, confirm: null };
        return advance(next);
      }
      // Unclear confirm: one more try, then the buttons.
      const unclear = (confirm.unclear || 0) + 1;
      if (unclear >= 2) {
        return speak({ ...next, confirm: { ...confirm, unclear } }, "use_buttons", { to: "buttons" });
      }
      const line = confirm.taken === "yes" ? "confirm_med_yes" : "confirm_med_no";
      return speak({ ...next, confirm: { ...confirm, unclear } }, line, { to: "listenConfirm" });
    }

    case "SILENCE": {
      if (state.phase !== "listen" && state.phase !== "listenConfirm") return state;
      const backTo = state.phase === "listenConfirm" ? "listenConfirm" : "listen";
      if (state.silences >= 1) {
        // Second silence: no answer, move on (never guess).
        if (backTo === "listenConfirm") {
          const next = pushAnswer(state, { taken: "unclear", transcript: "" });
          return advance({ ...next, confirm: null });
        }
        return advance(pushAnswer(state, {}));
      }
      return speakSlow({ ...state, silences: state.silences + 1 }, "retry_silence", { to: backTo });
    }

    case "NOISE": {
      if (state.phase !== "listen" && state.phase !== "listenConfirm") return state;
      if (state.phase === "listenConfirm") {
        // Treat like an unclear confirm.
        return reducer(state, { type: "HEARD_CONFIRM", text: "", inputMethod: "voice" });
      }
      return unclearAnswer(state);
    }

    case "BUTTON": {
      if (state.phase !== "buttons") return state;
      const next = pushAnswer(state, {
        transcript: action.value === "yes" ? "Yes" : "No",
        taken: action.value,
        inputMethod: "button",
        prompt: action.prompt || "",
        replySeconds: action.replySeconds ?? null,
        ...timingOf(action),
      });
      return advance({ ...next, confirm: null });
    }

    case "CONTINUE": {
      // Allowed while Orlo is still saying the urgent line, too.
      const saying = state.phase === "speak" && state.say && (state.say.line === "urgent" || state.say.line === "safety");
      if (state.phase !== "urgent" && !saying) return state;
      // After a safety moment Orlo asks nothing more: it says goodbye gently and saves.
      if (state.safety) return speak({ ...state, say: null }, "closing", { to: "save" });
      return advance({ ...state, say: null });
    }

    case "SAVED":
      return { ...state, phase: "done", saveError: null };

    case "SAVE_FAIL":
      return { ...state, phase: "saveError", saveError: action.message };

    case "RETRY_SAVE":
      return { ...state, phase: "save", saveError: null };

    case "RESET":
      return initialState();

    default:
      return state;
  }
}

// Turns payload for POST /api/checkins.
export function toTurns(answers) {
  return answers.map((a) => ({
    questionId: a.questionId,
    ...(a.medicineId ? { medicineId: a.medicineId } : {}),
    ...(a.medicineName ? { medicineName: a.medicineName } : {}),
    ...(a.reminderId ? { reminderId: a.reminderId } : {}),
    prompt: a.prompt || "",
    transcript: a.transcript || "",
    englishTranscript: a.englishTranscript || a.transcript || "",
    inputMethod: a.inputMethod || "voice",
    retries: a.retries || 0,
    // The medicine answer the parent confirmed; the server saves it as is.
    ...(["yes", "no", "unclear"].includes(a.taken) ? { taken: a.taken } : {}),
    ...(typeof a.replySeconds === "number" ? { replySeconds: a.replySeconds } : {}),
    // Speaking-style timing (spec 2.18). null = not measured, never 0.
    silences: Number.isFinite(a.silences) ? a.silences : null,
    speechSeconds: Number.isFinite(a.speechSeconds) ? a.speechSeconds : null,
    latencySeconds: Number.isFinite(a.latencySeconds) ? a.latencySeconds : null,
    pauses: Number.isFinite(a.pauses) ? a.pauses : null,
  }));
}

export function currentQuestion(state) {
  return state.questions[state.qIndex] || null;
}
