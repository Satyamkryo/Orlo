// Understanding a spoken answer to a reminder: "done" or "later" (spec 1.17).
// Pure: no React, no I/O. First-draft word lists for all 11 languages; native
// review is still needed (README, Known limits). The reply is checked against
// the spoken language's words plus English and romanised Hindi, because speech
// recognition often returns a different script than the one spoken.

import { classifyYesNo, normalizeAnswer } from "./understand.js";

const COMMON_DONE = ["done", "finished", "completed", "i did it", "did it", "took it", "had it", "ho gaya", "ho gayi", "kar liya", "kar li", "le liya", "le li", "kha liya", "kha li"];
const COMMON_LATER = ["later", "not now", "in a while", "after some time", "remind me later", "wait", "not done", "not yet", "baad mein", "bad mein", "thodi der baad", "abhi nahi", "abhi nahin"];

const DONE = {
  "en-IN": [],
  "hi-IN": ["हो गया", "हो गई", "कर लिया", "कर ली", "ले लिया", "ले ली", "खा लिया", "पूरा हो गया"],
  "bn-IN": ["হয়ে গেছে", "হয়েছে", "করেছি", "করে নিয়েছি", "খেয়েছি", "নিয়েছি"],
  "ta-IN": ["முடிந்தது", "முடிஞ்சது", "ஆயிற்று", "செய்துவிட்டேன்", "செய்தேன்", "சாப்பிட்டேன்"],
  "te-IN": ["అయింది", "అయిపోయింది", "చేశాను", "చేసాను", "తీసుకున్నాను"],
  "kn-IN": ["ಆಯಿತು", "ಮುಗಿಯಿತು", "ಮಾಡಿದೆ", "ಮಾಡಿದ್ದೇನೆ", "ತೆಗೆದುಕೊಂಡೆ"],
  "ml-IN": ["കഴിഞ്ഞു", "ചെയ്തു", "ആയി", "കഴിച്ചു", "എടുത്തു"],
  "mr-IN": ["झाले", "झालं", "केले", "केलं", "घेतले", "घेतलं"],
  "gu-IN": ["થઈ ગયું", "થઈ ગઈ", "કરી લીધું", "કર્યું", "લઈ લીધું"],
  "pa-IN": ["ਹੋ ਗਿਆ", "ਹੋ ਗਈ", "ਕਰ ਲਿਆ", "ਕਰ ਲਈ", "ਲੈ ਲਿਆ"],
  "od-IN": ["ହୋଇଗଲା", "ହୋଇ ଗଲା", "ହେଲା", "କରିଦେଲି", "କରି ଦେଲି", "ଖାଇଲି"],
};

const LATER = {
  "en-IN": [],
  "hi-IN": ["बाद में", "थोड़ी देर बाद", "थोड़ी देर में", "अभी नहीं", "रुको"],
  "bn-IN": ["পরে", "একটু পরে", "এখন না", "এখন নয়"],
  "ta-IN": ["பிறகு", "அப்புறம்", "இப்போது வேண்டாம்", "இப்போ வேண்டாம்", "கொஞ்சம் கழித்து"],
  "te-IN": ["తర్వాత", "ఇప్పుడు కాదు", "ఇప్పుడు వద్దు", "కాసేపటి తర్వాత"],
  "kn-IN": ["ನಂತರ", "ಈಗ ಬೇಡ", "ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ", "ಆಮೇಲೆ"],
  "ml-IN": ["പിന്നീട്", "ഇപ്പോൾ വേണ്ട", "കുറച്ച് കഴിഞ്ഞ്", "കുറച്ചു കഴിഞ്ഞ്"],
  "mr-IN": ["नंतर", "आत्ता नको", "आता नको", "थोड्या वेळाने"],
  "gu-IN": ["પછી", "હમણાં નહીં", "હમણાં નહિ", "થોડીવાર પછી"],
  "pa-IN": ["ਬਾਅਦ ਵਿੱਚ", "ਬਾਅਦ ਵਿਚ", "ਹੁਣ ਨਹੀਂ", "ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ"],
  "od-IN": ["ପରେ", "ଏବେ ନୁହେଁ", "ଏବେ ନୁହଁ", "ଟିକେ ପରେ"],
};

const prep = (list) => [...new Set(list.map(normalizeAnswer).filter(Boolean))];

export const REMINDER_WORDS = Object.fromEntries(
  Object.keys(DONE).map((lang) => [lang, { done: prep([...COMMON_DONE, ...DONE[lang]]), later: prep([...COMMON_LATER, ...LATER[lang]]) }])
);

// "done" | "later" | "unclear". `lines` may add the language's own button words
// (ui_reminder_done / ui_reminder_later). Later wins when both appear ("not done, later").
export function classifyReminderReply(text, lines = {}, lang = "en-IN") {
  const said = normalizeAnswer(text);
  if (!said) return "unclear";
  const words = REMINDER_WORDS[lang] || REMINDER_WORDS["en-IN"];
  const later = [...words.later, ...prep([lines.ui_reminder_later || ""])];
  const done = [...words.done, ...prep([lines.ui_reminder_done || ""])];
  if (later.some((w) => said.includes(w))) return "later";
  if (done.some((w) => said.includes(w))) return "done";
  const yn = classifyYesNo(text);
  return yn === "yes" ? "done" : yn === "no" ? "later" : "unclear";
}
