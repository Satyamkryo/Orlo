import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { greetingLineId } from "../lib/timeOfDay.js";
import {
  reducer, initialState, buildQuestions, questionsFromPlan, toTurns, currentQuestion,
} from "./machine.js";
import { fill, hasBuiltinLines, resolveScript } from "../i18n/lines.js";
import { getProvider, getBrowserProvider } from "../speech/index.js";
import { getConfig, getPlan, getScript, getAgentPlan, getAgentTurn, saveCheckin, updateCheckin, uploadTurnAudio } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import { shouldWrapUp } from "./wrapUp.js";

// Drives the check-in state machine: speaks Orlo's lines, listens for
// answers, saves the check-in. Sarvam is used when the server reports it
// enabled; any Sarvam failure falls back to browser speech for the rest of
// the check-in (or typed input when no mic works). Never throws into the UI.

function swapToBrowser(providerRef) {
  if (providerRef.current.name !== "browser") {
    console.warn("[talk] sarvam failed, falling back to browser speech");
    providerRef.current = getBrowserProvider();
    return true;
  }
  return false;
}

// Sends each kept clip after the check-in is saved. Runs in the background and
// swallows every error: audio is a bonus and never blocks the check-in.
async function uploadClips(checkinId, turns, clips) {
  const used = new Set();
  for (let i = 0; i < turns.length; i++) {
    if (turns[i].inputMethod !== "voice") continue;
    let pick = -1;
    for (let j = clips.length - 1; j >= 0; j--) {
      if (!used.has(j) && clips[j].transcript === turns[i].transcript) {
        pick = j;
        break;
      }
    }
    if (pick < 0) continue;
    used.add(pick);
    try {
      await uploadTurnAudio(checkinId, i, clips[pick].blob);
    } catch {
      console.warn("[talk] answer audio not saved");
    }
  }
  emit(EVENTS.CHECKIN_SAVED);
}

export function useCheckin(profile) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [caption, setCaption] = useState("");
  // How Orlo's line is shown while it is spoken: null = whole line, "pending" =
  // waiting for the voice to start, { durationMs } = typing it word by word.
  const [captionReveal, setCaptionReveal] = useState(null);
  const [interim, setInterim] = useState("");
  const [typedMode, setTypedMode] = useState(false);
  const [micError, setMicError] = useState(null);
  const [listenRetry, setListenRetry] = useState(0);
  const startedAtRef = useRef(null);
  const planRef = useRef(null);
  const startProviderRef = useRef("browser");
  // The full agenda items from /api/agent/plan, saved with the check-in.
  const agentAgendaRef = useRef([]);
  const lastPromptRef = useRef("");
  const providerRef = useRef(null);
  const clipsRef = useRef([]);
  // "Tap when done": the provider fills this with a function that ends the turn.
  const stopRef = useRef(null);
  // What the loved one said last, for the "You said" line.
  const [said, setSaid] = useState("");
  // Id of this check-in once it has been saved (an urgent answer saves it
  // early). Later saves update it instead of creating a second one. Saves run
  // one after another so the first POST always finishes before the next PUT.
  const checkinIdRef = useRef(null);
  const saveChainRef = useRef(Promise.resolve());
  // Set once the final save starts, so a late urgent retry cannot overwrite it.
  const finalStartedRef = useRef(false);
  if (!providerRef.current) providerRef.current = getBrowserProvider();

  const lang = (profile && profile.language) || "en-IN";
  const [script, setScript] = useState(null);
  useEffect(() => {
    if (hasBuiltinLines(lang)) return undefined;
    let cancelled = false;
    getScript(lang)
      .then((s) => !cancelled && setScript(s))
      .catch(() => console.warn("[talk] script not loaded, using English"));
    return () => {
      cancelled = true;
    };
  }, [lang]);
  // Listening stays in the parent's language; speaking uses the voice that
  // matches the lines actually shown (English when no translation).
  const { lines, speakLang } = resolveScript(lang, script);
  const parent = (profile && profile.parentCallName) || "Maa";
  const child = (profile && profile.childName) || "your family";

  const question = currentQuestion(state);
  const medicineName = (question && question.medicineName) || "";
  const reminderLabel = (question && question.label) || "";

  const lineText = useCallback(
    (lineId) => {
      // The backup greeting follows the time of day in India.
      const id = lineId === "greeting" ? greetingLineId() : lineId;
      const template = lines[id] || lines[lineId] || lineId;
      return fill(template, { parent, child, medicine: medicineName, label: reminderLabel });
    },
    [lines, parent, child, medicineName, reminderLabel]
  );

  const persist = useCallback((payload) => {
    const run = async () => {
      if (checkinIdRef.current) return updateCheckin(checkinIdRef.current, payload);
      const saved = await saveCheckin(payload);
      if (saved && saved.checkin) checkinIdRef.current = saved.checkin.id;
      return saved;
    };
    const result = saveChainRef.current.then(run);
    saveChainRef.current = result.catch(() => {});
    return result;
  }, []);

  const buildPayload = useCallback(
    (answers, agent) => ({
      startedAt: startedAtRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
      language: (profile && profile.language) || "en-IN",
      speechProvider: startProviderRef.current,
      // The plan chosen at the start, saved with the check-in so cooldowns can be worked out later.
      ...(planRef.current ? { plan: planRef.current } : {}),
      // Agent conversation (spec 2.23): what was covered, who phrased it, and
      // what the person asked for. Missing without a key (today's flow).
      ...(agent
        ? {
          agenda: agent.agenda,
          covered: agent.covered,
          agentBy: agent.by,
          ...(agent.asked.length > 0 ? { askedQuestions: agent.asked } : {}),
          ...(agent.requests.length > 0 ? { requests: agent.requests } : {}),
          ...(agent.scam ? { flags: { scam: true } } : {}),
        }
        : {}),
      turns: toTurns(answers),
    }),
    [profile]
  );

  const start = useCallback(async () => {
    setMicError(null);
    checkinIdRef.current = null;
    finalStartedRef.current = false;
    agentAgendaRef.current = [];
    // Ask for today's plan right away; it never holds the check-in up (1.5 s, then the built-in plan).
    const planPromise = getPlan().catch(() => null);
    let sarvam = false;
    try {
      const config = await getConfig();
      if (config && config.sarvamEnabled) {
        providerRef.current = getProvider({ sarvamEnabled: true });
        sarvam = true;
      }
    } catch {
      // Config unreachable: stay on browser speech.
    }
    startProviderRef.current = providerRef.current.name;
    // The agent's phrasing runs while Orlo says hello (2.5 s budget on the
    // server); any failure falls back to the bank lines below.
    const agentPromise = sarvam ? getAgentPlan().catch(() => null) : Promise.resolve(null);
    const provider = providerRef.current;
    if (!provider.isRecognitionSupported() && provider.name === "browser") {
      setMicError("unsupported");
      setTypedMode(true);
    } else {
      try {
        await provider.requestMic();
      } catch {
        setMicError("blocked");
        setTypedMode(true);
      }
    }
    startedAtRef.current = new Date().toISOString();
    const [planned, agentPlan] = await Promise.all([planPromise, agentPromise]);
    const fromPlan = planned && Array.isArray(planned.plan) ? questionsFromPlan(planned.plan, profile) : [];
    // Agent mode: the same questions, in agenda order, with Orlo's phrasing.
    let agentQs = [];
    if (agentPlan && Array.isArray(agentPlan.agenda) && agentPlan.agenda.length > 0) {
      const sayById = agentPlan.questions && typeof agentPlan.questions === "object" ? agentPlan.questions : {};
      for (const item of agentPlan.agenda) {
        if (!item || typeof item.id !== "string") continue;
        const built = questionsFromPlan([item.id], profile);
        if (built.length === 0) continue;
        const q = { ...built[0], agendaId: item.id };
        if (typeof sayById[item.id] === "string" && sayById[item.id].trim()) q.sayText = sayById[item.id];
        agentQs.push(q);
      }
      agentAgendaRef.current = agentPlan.agenda;
    }
    if (agentQs.length > 0) {
      planRef.current = agentQs.map((q) => q.agendaId || q.id);
      dispatch({
        type: "START",
        questions: agentQs,
        language: (profile && profile.language) || "en-IN",
        agent: { opening: agentPlan.opening || null, by: agentPlan.agentBy || "sarvam" },
      });
      return;
    }
    planRef.current = fromPlan.length > 0 ? planned.plan : null;
    dispatch({
      type: "START",
      questions: fromPlan.length > 0 ? fromPlan : buildQuestions(profile || {}),
      language: (profile && profile.language) || "en-IN",
    });
  }, [profile]);

  // Speak Orlo's line, then move on. Sarvam TTS failures fall back silently.
  useEffect(() => {
    if (state.phase !== "speak" || !state.say) return;
    // Agent mode speaks Orlo's phrasing as-is; otherwise the bank line.
    const text = state.say.text || lineText(state.say.line);
    setCaption(text);
    setCaptionReveal("pending");
    setInterim("");
    if (question && state.say.line === question.id) {
      lastPromptRef.current = text;
    }
    let cancelled = false;
    const provider = providerRef.current;
    const rate = state.say.slow ? 0.6 : 0.85;
    provider
      .speak(text, { rate, lang: speakLang, onStart: (info) => !cancelled && setCaptionReveal(info || {}) })
      .then(
        () => {
          if (!cancelled) {
            setCaptionReveal(null);
            dispatch({ type: "SPOKEN" });
          }
        },
        () => {
          if (cancelled) return;
          setCaptionReveal("pending");
          if (swapToBrowser(providerRef)) {
            providerRef.current
              .speak(text, { rate, lang: speakLang, onStart: (info) => !cancelled && setCaptionReveal(info || {}) })
              .then(() => {
                if (!cancelled) {
                  setCaptionReveal(null);
                  dispatch({ type: "SPOKEN" });
                }
              });
          } else if (!cancelled) {
            setCaptionReveal(null);
            dispatch({ type: "SPOKEN" });
          }
        }
      );
    return () => {
      cancelled = true;
      setCaptionReveal(null);
    };
  }, [state.phase, state.say, lineText, speakLang]);

  // Asked three times and heard nothing: show the typing box for this question.
  // The next question goes back to listening (unless the mic itself is blocked).
  const typingForSilenceRef = useRef(false);
  useEffect(() => {
    if (state.offerTyping && !typedMode) {
      typingForSilenceRef.current = true;
      setTypedMode(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.offerTyping]);
  useEffect(() => {
    if (typingForSilenceRef.current && !state.offerTyping) {
      typingForSilenceRef.current = false;
      if (!micError) setTypedMode(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.qIndex, state.offerTyping]);

  // Listen for the answer (skipped in typed mode).
  useEffect(() => {
    if ((state.phase !== "listen" && state.phase !== "listenConfirm") || typedMode) return;
    const provider = providerRef.current;
    let cancelled = false;
    setInterim("");
    provider.chime();
    provider
      .listenAnswer({ onInterim: (t) => !cancelled && setInterim(t), lang, stopRef })
      .then((result) => {
        if (cancelled) return;
        setInterim("");
        stopRef.current = null;
        if (result.status === "heard") {
          setSaid(result.transcript || "");
          // Keep the clip of the spoken answer (Sarvam provider only).
          if (result.audio && state.phase === "listen" && result.audio.type.startsWith("audio/webm")) {
            clipsRef.current.push({ transcript: result.transcript, blob: result.audio });
          }
          dispatch({
            type: state.phase === "listenConfirm" ? "HEARD_CONFIRM" : "HEARD",
            text: result.transcript,
            englishTranscript: result.englishTranscript || null,
            inputMethod: "voice",
            prompt: lastPromptRef.current,
            replySeconds: result.seconds,
            timing: result.timing || null,
          });
        } else if (result.status === "silence") {
          dispatch({ type: "SILENCE" });
        } else if (result.status === "mic-error") {
          setMicError("blocked");
          setTypedMode(true);
        } else if (result.status === "provider-error" && provider.name === "sarvam") {
          swapToBrowser(providerRef);
          setListenRetry((n) => n + 1);
        } else {
          dispatch({ type: "NOISE" });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, typedMode, lang, listenRetry]);

  // Agent mode: after each answer, ask /api/agent/turn what Orlo says next.
  // Any failure falls back to the planned question (AGENT_FAIL): no visible
  // delay, no error on screen.
  useEffect(() => {
    if (state.phase !== "agent" || !state.agent) return undefined;
    let cancelled = false;
    const answers = state.answers;
    // Wrap up early when the last two open answers were very short (spec 2.23):
    // thank them and save what was answered. Yes/no answers to medicines and
    // reminders never count, and food and going out are always asked first.
    const planned = (agentAgendaRef.current || []).map((a) => a && a.id);
    if (shouldWrapUp(answers, planned)) {
      dispatch({
        type: "AGENT_RESULT",
        result: { kind: "wants_stop", sayText: lineText("closing"), covers: [], nextId: null, done: true },
      });
      return undefined;
    }
    const last = answers[answers.length - 1] || {};
    getAgentTurn({
      agendaId: last.agendaId || null,
      agenda: agentAgendaRef.current,
      transcript: last.transcript || "",
      englishTranscript: last.englishTranscript || "",
      history: answers.slice(-6).map((a) => ({
        agendaId: a.agendaId || null,
        transcript: a.transcript || "",
        englishTranscript: a.englishTranscript || "",
      })),
      covered: state.covered || [],
    }).then(
      (result) => {
        if (cancelled) return;
        if (!result || result.fallback) dispatch({ type: "AGENT_FAIL" });
        // The server sends Orlo's reaction as `say`; fixed lines (safety, urgent,
        // scam, medical) come as a line id in `line` and are spoken from the bank.
        else dispatch({ type: "AGENT_RESULT", result: { ...result, sayText: result.line ? undefined : result.say || undefined } });
      },
      () => {
        if (!cancelled) dispatch({ type: "AGENT_FAIL" });
      }
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.agent]);

  // Save the finished check-in.
  useEffect(() => {
    if (state.phase !== "save") return;
    let cancelled = false;
    const agent = state.agent
      ? {
        agenda: agentAgendaRef.current,
        covered: state.covered || [],
        by: state.agent.by || "fallback",
        asked: state.agent.asked || [],
        requests: state.agent.requests || [],
        scam: state.agent.scam === true,
      }
      : null;
    const payload = buildPayload(state.answers, agent);
    finalStartedRef.current = true;
    persist(payload).then(
      (saved) => {
        const clips = clipsRef.current;
        clipsRef.current = [];
        if (saved && saved.checkin && clips.length > 0) {
          void uploadClips(saved.checkin.id, payload.turns, clips).catch(() => {});
        }
        if (cancelled) return;
        emit(EVENTS.CHECKIN_SAVED);
        dispatch({ type: "SAVED" });
      },
      (err) => {
        if (!cancelled) dispatch({ type: "SAVE_FAIL", message: err.message });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [state.phase, state.answers, buildPayload, persist]);

  // Urgent answer: tell the family at once. Save the check-in so far (marked
  // partial); finishing later updates this same check-in. A scam flag saves at
  // once the same way (spec 2.23). Never blocks or breaks the flow: one retry,
  // then the final save covers it.
  useEffect(() => {
    if (state.phase !== "speak" || !state.say) return;
    if (state.say.line !== "urgent" && state.say.line !== "safety" && state.say.line !== "scam") return;
    const agent = state.agent
      ? {
        agenda: agentAgendaRef.current,
        covered: state.covered || [],
        by: state.agent.by || "fallback",
        asked: state.agent.asked || [],
        requests: state.agent.requests || [],
        scam: true,
      }
      : null;
    const payload = { ...buildPayload(state.answers, agent), partial: true };
    const done = () => emit(EVENTS.CHECKIN_SAVED);
    persist(payload)
      .then(done)
      .catch(() => {
        console.warn("[talk] urgent save failed, retrying");
        setTimeout(() => {
          if (finalStartedRef.current) return;
          persist(payload).then(done, () => console.warn("[talk] urgent save failed again"));
        }, 1500);
      });
    // Runs once per urgent line (state.say is a new object each time).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.say]);

  const submitTyped = useCallback(
    (text) => {
      if (state.phase !== "listen" && state.phase !== "listenConfirm") return;
      setSaid(text);
      dispatch({
        type: state.phase === "listenConfirm" ? "HEARD_CONFIRM" : "HEARD",
        text,
        englishTranscript: null,
        inputMethod: "typed",
        prompt: lastPromptRef.current,
        replySeconds: null,
      });
    },
    [state.phase]
  );

  const tapButton = useCallback(
    (value) => {
      if (state.phase === "buttons") {
        dispatch({ type: "BUTTON", value, prompt: lastPromptRef.current, replySeconds: null });
      } else if (state.phase === "listenConfirm") {
        dispatch({
          type: "HEARD_CONFIRM",
          text: value === "yes" ? "Yes" : "No",
          englishTranscript: null,
          inputMethod: "button",
          prompt: lastPromptRef.current,
          replySeconds: null,
        });
      }
    },
    [state.phase]
  );

  return {
    state,
    caption,
    captionReveal,
    interim,
    said,
    stopListening: () => stopRef.current && stopRef.current(),
    typedMode,
    setTypedMode,
    micError,
    submitTyped,
    tapButton,
    start,
    retry: () => {
      clipsRef.current = [];
      checkinIdRef.current = null;
      finalStartedRef.current = false;
      agentAgendaRef.current = [];
      setSaid("");
      dispatch({ type: "RESET" });
    },
    retrySave: () => dispatch({ type: "RETRY_SAVE" }),
    continueUrgent: () => dispatch({ type: "CONTINUE" }),
    question,
  };
}
