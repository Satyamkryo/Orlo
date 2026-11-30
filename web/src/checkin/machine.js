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
    // Agent conversation (spec 2.23). Null = today's fixed flow. When set, the
    // hook fetches Orlo's lines from /api/agent/* and each AGENT_RESULT moves
    // the check-in; covered tracks the agenda ids already settled.
    agent: null,
    covered: [],
    showCall: false,
  };
}

function speak(state, line, after, extra = {}) {
  return { ...state, phase: "speak", say: { line, slow: false, after, ...extra } };
}

// An agent-phrased line (Sarvam) instead of a bank line id. Rendered as-is.
function sayText(state, text, after, extra = {}) {
  return { ...state, phase: "speak", say: { text, slow: false, after, ...extra } };
}

function speakSlow(state, line, after) {
  return { ...state, phase: "speak", say: { line, slow: true, after } };
}

function askLine(question) {
  return question.id;
}

// Speak a question: the agent's phrasing when the plan call gave one, else
// the reviewed bank line (today's flow, and every fallback).
function speakQuestion(base, question, after) {
  if (question.sayText) return sayText(base, question.sayText, after);
  return speak(base, question.id, after);
}

// Move to one question, or to the closing line when done.
function goTo(state, qIndex) {
  const base = { ...state, qIndex, confirm: null, retries: 0, silences: 0, showCall: false, offerTyping: false };
  if (qIndex >= state.questions.length) {
    return speak(base, "closing", { to: "save" });
  }
  return speakQuestion(base, state.questions[qIndex], { to: "listen" });
}

function advance(state) {
  return goTo(state, state.qIndex + 1);
}

// The agenda order, by question index: next question not yet covered.
function nextInOrder(state) {
  const done = new Set(state.covered || []);
  for (let i = 0; i < state.questions.length; i++) {
    const id = state.questions[i].agendaId || state.questions[i].id;
    if (!done.has(id)) return i;
  }
  return state.questions.length;
}

function pushAnswer(state, fields) {
  const q = state.questions[state.qIndex];
  return {
    ...state,
    answers: [
      ...state.answers,
      {
        questionId: q ? q.id : "ask_anything",
        agendaId: (q && (q.agendaId || q.id)) || null,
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
      if (action.agent) {
        fresh.agent = { asked: [], requests: [], scam: false, detours: 0, by: action.agent.by || "fallback" };
        fresh.covered = [];
        if (action.agent.opening) return sayText(fresh, action.agent.opening, { to: "advance" });
      }
      return speak(fresh, "greeting", { to: "advance" });
    }

    case "SPOKEN": {
      const after = (state.say && state.say.after) || {};
      switch (after.to) {
        case "listen":
          return { ...state, phase: "listen", say: null };
        case "agent":
          return { ...state, phase: "agent", say: null };
        case "listenConfirm":
          return { ...state, phase: "listenConfirm", say: null };
        case "advance":
          return advance({ ...state, say: null });
        case "goto":
          return goTo({ ...state, say: null }, after.idx);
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
        // Agent mode: the hook asks /api/agent/turn what to say next and
        // dispatches AGENT_RESULT (or AGENT_FAIL on any error).
        if (next.agent) {
          if (next.medicalAsked && !state.medicalAsked) {
            return speak(next, "medical", { to: "agent" });
          }
          return { ...next, phase: "agent", say: null };
        }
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

    // The agent's reply after one answer (spec 2.23). The hook fetched it from
    // /api/agent/turn; every retry, silence, button, urgent and safety path
    // above is unchanged. At most 2 off-agenda detours, then back on track.
    case "AGENT_RESULT": {
      if (state.phase !== "agent" || !state.agent) return state;
      const result = action.result || {};
      const flags = result.flags || {};
      let next = {
        ...state,
        agent: { ...state.agent, asked: [...state.agent.asked], requests: [...state.agent.requests] },
        showCall: false,
        say: null,
      };
      next.covered = [...new Set([...(state.covered || []), ...(Array.isArray(result.covers) ? result.covers : [])])];
      const lastAnswer = state.answers[state.answers.length - 1] || {};
      if (flags.urgent) {
        next.urgent = true;
        const words = flags.urgentWords || [];
        next.urgentWords = [...new Set([...next.urgentWords, ...words])];
        return speak(next, result.line || "urgent", { to: "urgent" });
      }
      if (flags.safety) {
        next.safety = true;
        return speak(next, result.line || "safety", { to: "urgent" });
      }
      if (result.kind === "scam" || flags.scam) {
        next.agent.scam = true;
        return speak(next, "scam", { to: "advance" });
      }
      if (result.kind === "medical_question") {
        next.agent.asked.push({ transcript: lastAnswer.transcript || "", english: lastAnswer.englishTranscript || "" });
      }
      if (result.kind === "request") {
        next.agent.requests.push({ transcript: lastAnswer.transcript || "", english: lastAnswer.englishTranscript || "" });
        next.showCall = result.showCall === true;
      }
      let idx;
      if (result.done) {
        idx = next.questions.length;
      } else {
        const detour = ["small_talk", "lonely_wants_to_talk", "off_role"].includes(result.kind);
        if (detour) next.agent.detours += 1;
        const wanted = typeof result.next === "string"
          ? next.questions.findIndex((q) => (q.agendaId || q.id) === result.next)
          : -1;
        idx = wanted >= 0 && !(detour && next.agent.detours > 2) ? wanted : nextInOrder(next);
      }
      if (idx >= next.questions.length) {
        if (result.line) return speak(next, result.line, { to: "save" });
        if (result.sayText) return sayText(next, result.sayText, { to: "save" });
        return goTo(next, idx);
      }
      if (result.line) return speak(next, result.line, { to: "goto", idx });
      if (result.sayText) return sayText(next, result.sayText, { to: "goto", idx });
      return goTo(next, idx);
    }

    case "AGENT_FAIL": {
      // No visible delay, no visible error: ask the planned question.
      if (state.phase !== "agent") return state;
      return advance({ ...state, say: null });
    }

    case "SILENCE": {
      if (state.phase !== "listen" && state.phase !== "listenConfirm") return state;
      const backTo = state.phase === "listenConfirm" ? "listenConfirm" : "listen";
      if (state.silences >= 2) {
        // Asked three times and heard nothing: offer the typing box and keep
        // waiting (a typed answer, or the yes/no buttons on a confirm).
        return { ...state, phase: backTo, silences: state.silences + 1, offerTyping: true, say: null };
      }
      // Nothing heard: "I am listening", then the question again, slower.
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
