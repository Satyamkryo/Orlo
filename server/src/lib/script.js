import { translateText } from "./sarvam.js";
import { config } from "../config.js";
import { canCall } from "./usage.js";
import { BUILTIN_MORE } from "./scriptMore.js";
import { BUILTIN_BANK } from "./scriptBank.js";

// NOTE: en-IN/hi-IN are mirrored in web/src/i18n/lines.js; keep in sync (a test checks).
// The other nine languages come from scriptMore.js, generated from the client file.

// Resolves Orlo's lines for a language: built-in, Sarvam-translated (cached),
// or English fallback.
const BASE = {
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
  },
  ...BUILTIN_MORE,
};

// Every language also carries the question bank's lines (scriptBank.js, generated).
export const BUILTIN = Object.fromEntries(
  Object.entries(BASE).map(([lang, lines]) => [lang, { ...lines, ...BUILTIN_BANK[lang] }])
);

export async function getScript(lang) {
  if (BUILTIN[lang]) return { lang, lines: BUILTIN[lang], source: "builtin" };
  const fallback = { lang, lines: BUILTIN["en-IN"], source: "fallback-en" };
  if (!config.sarvamApiKey) return fallback;
  if (!(await canCall(config.dailyCallLimit))) return fallback;
  try {
    const entries = await Promise.all(
      Object.entries(BUILTIN["en-IN"]).map(async ([id, text]) => [
        id,
        await translateText(text, lang),
      ])
    );
    return { lang, lines: Object.fromEntries(entries), source: "translated" };
  } catch (err) {
    console.warn("[script] translate failed, falling back to English:", err.message);
    return fallback;
  }
}
