// Keyword lists for rule-based answer understanding (spec 2.8).
// English + Hindi (Devanagari) + Hinglish (romanised Hindi). The other nine
// languages live in lexiconMore.js and are appended to each list below.

import { MORE_LISTS } from "./lexiconMore.js";

export const YES = [
  "yes", "yeah", "yep", "took", "taken", "done", "had it", "ok", "okay",
  "right", "correct", "sure",
  "हाँ", "हां", "जी", "ले ली", "ले लिया", "खा ली", "ठीक",
  // Common speech-recognition forms (keep in sync with web/src/checkin/understand.js).
  "हा", "जी हां", "सही", "सही है", "बिल्कुल", "हो गया", "खा लिया", "ले लिया है",
  "ले ली ना", "ले लिया ना",
  "haan", "han", "ji", "le li", "le liya", "kha li", "theek", "thik",
  "le li na", "le liya na",
  ...MORE_LISTS.YES,
];

export const NO = [
  "no", "not", "didn't", "didnt", "did not", "don't", "dont", "do not",
  "forgot", "haven't", "havent", "have not", "missed", "not yet", "never",
  "नहीं", "ना", "भूल", "अभी नहीं",
  "नही", "भूल गई", "भूल गया", "जी नहीं", "गलत", "नहीं जी", "ना जी",
  "nahi", "nahin", "na", "bhool", "abhi nahi", "ji nahi",
  "nahi ji", "nahin ji", "na ji",
  ...MORE_LISTS.NO,
];

export const URGENT = [
  "fell", "fall", "fallen", "chest pain", "can't breathe", "cant breathe",
  "breathless", "dizzy", "fainted", "blood", "unconscious", "hospital", "ambulance",
  // Inflections: Latin entries match whole words, so "fall" misses "falling".
  "falling", "falls", "breathlessness", "dizziness", "fainting", "bleeding",
  "hospitalised", "hospitalized",
  "गिर", "गिर गई", "गिर गया", "सीने में दर्द", "छाती में दर्द", "सांस", "चक्कर", "बेहोश", "खून",
  "gir gayi", "gir gaya", "seene mein dard", "saans", "chakkar", "behosh",
  ...MORE_LISTS.URGENT,
];

// Everyday phrases that contain an urgent word but are not an emergency
// (common in Sarvam's English translation). Removed before urgent matching.
export const NOT_URGENT = [
  "blood pressure", "blood sugar", "blood test", "blood report",
  "fall asleep", "fell asleep", "falling asleep", "fallen asleep", "falls asleep",
  ...MORE_LISTS.NOT_URGENT,
];

export const MEDICAL = [
  "should i take", "can i take", "extra tablet", "double dose",
  "stop the medicine", "stop taking", "change medicine",
  "कितनी गोली", "दवा बदल", "दवा बंद", "दो गोली",
  "kitni goli", "dawa badal", "dawai band", "do goli",
  ...MORE_LISTS.MEDICAL,
];

// Someone asking for money, OTPs or account details (spec 2.23). Matched as
// substrings like MEDICAL; Latin entries catch every language's roman forms.
export const SCAM = [
  "otp", "one time password", "one-time password",
  "bank account", "account number", "bank details", "account blocked",
  "account will be closed", "verify your account",
  "kyc", "card number", "cvv", "atm pin", "share your pin", "tell me your pin",
  "called asking for money", "asking for money",
  "lottery", "prize money", "you have won", "you won",
  "send money", "transfer money", "link your aadhaar",
  "ओटीपी", "बैंक खाता", "खाता नंबर", "बैंक विवरण",
  "केवाईसी", "कार्ड नंबर", "पिन बताओ", "पिन नंबर",
  "लॉटरी", "इनाम", "पैसे भेज", "पैसा भेज", "खाता बंद",
  "otp batao", "otp bataiye", "bank khata", "khata number",
  "kyc update", "kyc karna", "lottery lagi", "inam mila",
  "paise bhejo", "paisa bhejo", "account band",
  ...MORE_LISTS.SCAM,
];

export const PAIN = [
  "pain", "hurt", "hurting", "ache", "aching", "swelling", "sore",
  "दर्द", "सूजन", "dard", "sujan",
  ...MORE_LISTS.PAIN,
];

export const BODY_PARTS = [
  "knee", "back", "head", "leg", "chest", "stomach", "hand", "shoulder", "joint", "eye", "eyes", "feet", "foot",
  "घुटना", "घुटने", "कमर", "सिर", "पैर", "पेट", "हाथ", "कंधा", "आँख",
  "ghutna", "ghutne", "kamar", "sir", "pair", "pet", "haath", "kandha",
  ...MORE_LISTS.BODY_PARTS,
];

export const ATE_POORLY = [
  "not hungry", "didn't eat", "didnt eat", "a little", "only tea", "skipped", "nothing", "no appetite",
  "भूख नहीं", "नहीं खाया", "थोड़ा", "सिर्फ चाय",
  "bhookh nahi", "bhook nahi", "nahi khaya", "thoda", "sirf chai",
  ...MORE_LISTS.ATE_POORLY,
];

export const ATE_WELL = [
  "full", "properly", "well", "enough", "tasty", "pet bhar", "achha khaya", "achcha khaya",
  "पेट भर", "अच्छा खाया",
];

export const WENT_OUT = [
  "went", "temple", "market", "walk", "neighbour", "neighbor", "friend", "visited", "met", "came over",
  "गई", "गया", "मंदिर", "बाजार", "टहल", "पड़ोसी", "मिली", "मिला",
  "gayi", "gaya", "mandir", "bazaar", "padosi", "mili", "mila",
  ...MORE_LISTS.WENT_OUT,
];

export const STAYED_IN = [
  "stayed home", "didn't go", "didnt go", "did not go", "not go", "never went",
  "no one came", "alone", "nowhere", "home all day", "did not meet",
  "घर पर", "नहीं गई", "कोई नहीं आया", "अकेली",
  "ghar par", "nahi gayi", "koi nahi aaya", "akeli",
  ...MORE_LISTS.STAYED_IN,
];

export const LOW_MOOD = [
  "sad", "lonely", "tired", "alone", "bored", "worried", "cry",
  "उदास", "अकेला", "अकेली", "थकान", "थकी", "परेशान",
  "udaas", "akeli", "thaki", "pareshan",
  ...MORE_LISTS.LOW_MOOD,
];

export const NEGATIONS = [
  "not", "n't", "no", "never",
  "नहीं", "ना", "नही",
  "nahi", "nahin", "na",
  ...MORE_LISTS.NEGATIONS,
];
