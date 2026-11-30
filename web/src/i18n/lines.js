// Everything Orlo says, per language (spec 2.11).
//
// NOTE: the translations for bn-IN, ta-IN, te-IN, kn-IN, ml-IN, mr-IN, gu-IN,
// pa-IN and od-IN (linesMore.js) have NOT been reviewed by native speakers.
// Treat them as a first draft until someone who speaks the language checks them.
//
// Mirrored server-side in server/src/lib/script.js (spoken keys only).
// Keep in sync: server/test/lines.test.js fails when the two tables differ.

import { LINES_MORE } from "./linesMore.js";
import { APP_LINES } from "./linesApp.js";
import { BANK_LINES } from "./linesBank.js";

const BASE_LINES = {
  "en-IN": {
    greeting: "Good morning, {parent}.",
    greeting_afternoon: "Good afternoon, {parent}.",
    greeting_evening: "Good evening, {parent}.",
    ask_med: "Did you take your {medicine} today?",
    confirm_med_yes: "You took your {medicine}. Is that right?",
    confirm_med_no: "You have not taken your {medicine} yet. Is that right?",
    ask_meal: "What did you eat last night?",
    ask_outing: "Did you go out or meet anyone yesterday?",
    ask_anything: "Is there anything else you want to tell me or {child}?",
    retry_noise:
      "Sorry {parent}, there was some noise. Please say it again, a little closer to the phone.",
    retry_silence: "{parent}, I am listening. Take your time.",
    use_buttons: "Please tap the green tick for yes, or the red cross for no.",
    medical: "Please ask your doctor about that. I have told {child} that you asked.",
    urgent: "I am telling {child} right now.",
    safety: "Thank you for telling me, {parent}. You are not alone. I am telling {child} right now.",
    scam: "Please don't share it with anyone. I'm telling {child} now.",
    closing: "Thank you, {parent}. I will tell {child} how you are. We will talk tomorrow.",
    // Parent History labels (screen text, client only: not spoken, not in /api/script).
    history_link: "History",
    history_title: "Past days",
    history_back: "Back",
    history_empty: "No check-ins yet.",
    history_taken: "Medicine taken",
    history_missed: "Medicine missed",
    history_unclear: "Medicine not clear",
    tap_to_talk: "Tap Orlo to talk",
    call_child: "Call {child}",
    continue_ok: "I'm okay, continue",
  },
  "hi-IN": {
    greeting: "नमस्ते {parent}, सुप्रभात।",
    greeting_afternoon: "नमस्ते {parent}, शुभ दोपहर।",
    greeting_evening: "नमस्ते {parent}, शुभ संध्या।",
    ask_med: "क्या आपने आज अपनी {medicine} ली?",
    confirm_med_yes: "आपने अपनी {medicine} ले ली है। क्या यह सही है?",
    confirm_med_no: "आपने अभी तक अपनी {medicine} नहीं ली है। क्या यह सही है?",
    ask_meal: "कल रात आपने खाने में क्या खाया?",
    ask_outing: "क्या आप कल बाहर गए या किसी से मिले?",
    ask_anything: "क्या आप मुझसे या {child} से कुछ और कहना चाहते हैं?",
    retry_noise:
      "माफ़ कीजिए {parent}, कुछ शोर था। कृपया फ़ोन के थोड़ा पास आकर दोबारा बोलिए।",
    retry_silence: "{parent}, मैं सुन रही हूँ। आराम से बोलिए।",
    use_buttons: "हाँ के लिए हरे निशान पर, और ना के लिए लाल निशान पर दबाइए।",
    medical: "इस बारे में कृपया अपने डॉक्टर से पूछिए। मैंने {child} को बता दिया है कि आपने यह पूछा।",
    urgent: "मैं अभी {child} को बता रही हूँ।",
    safety: "मुझे बताने के लिए धन्यवाद, {parent}। आप अकेले नहीं हैं। मैं अभी {child} को बता रही हूँ।",
    scam: "कृपया इसे किसी के साथ साझा न करें। मैं अभी {child} को बता रही हूँ।",
    closing: "धन्यवाद {parent}। मैं {child} को बता दूँगी कि आप कैसे हैं। कल फिर बात करेंगे।",
    history_link: "इतिहास",
    history_title: "पिछले दिन",
    history_back: "वापस",
    history_empty: "अभी कोई बातचीत नहीं।",
    history_taken: "दवा ली",
    history_missed: "दवा नहीं ली",
    history_unclear: "दवा का पता नहीं",
    tap_to_talk: "बात करने के लिए ओर्लो को दबाइए",
    call_child: "{child} को फ़ोन करें",
    continue_ok: "मैं ठीक हूँ, आगे बढ़ें",
  },
  ...LINES_MORE,
};

// Every language also carries the loved one's screen text (linesApp.js).
export const LINES = Object.fromEntries(
  Object.entries(BASE_LINES).map(([lang, lines]) => [lang, { ...lines, ...BANK_LINES[lang], ...APP_LINES[lang] }])
);

export function getLines(lang) {
  return LINES[lang] || LINES["en-IN"];
}

export function hasBuiltinLines(lang) {
  return Boolean(LINES[lang]);
}

// Picks what Orlo says and which voice says it (spec 2.11).
// Built-in language: its own lines. Other language with Sarvam-translated
// lines from /api/script: those lines in that voice. Otherwise English lines
// in an English voice, so text and voice always match.
export function resolveScript(lang, script) {
  const wanted = lang || "en-IN";
  if (LINES[wanted]) return { lines: LINES[wanted], speakLang: wanted };
  if (script && script.source === "translated" && script.lines) {
    return { lines: { ...LINES["en-IN"], ...script.lines }, speakLang: wanted };
  }
  return { lines: LINES["en-IN"], speakLang: "en-IN" };
}

export function fill(template, vars = {}) {
  let out = template || "";
  for (const [key, value] of Object.entries(vars)) {
    out = out.split(`{${key}}`).join(value);
  }
  return out;
}
