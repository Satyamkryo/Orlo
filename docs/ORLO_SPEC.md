# Orlo — Product, Architecture & Design Spec

Version: Round 2 prototype ("Orlo Lite")
Theme: Everyday access for all
Build deadline: 30 Nov 2026, 11:59 PM IST (submit by the evening, not the last hour)

This one file holds three parts:

1. [Product Requirements (PRD)](#part-1--product-requirements-prd)
2. [Architecture](#part-2--architecture)
3. [Design System](#part-3--design-system)

AGENTS.md (repo root) tells coding agents how to work on this repo. When the two disagree, this spec wins for *what* to build and AGENTS.md wins for *how* to work.

---

# Part 1 — Product Requirements (PRD)

## 1.1 One-line pitch

**Orlo hears what parents don't say.** A two-minute morning voice check-in for elderly parents who live alone, in their own language, that turns their answers into a short daily update and early warnings for their children.

## 1.2 Problem

Millions of elderly Indian parents live alone while their children work in other cities. On the evening phone call they always say "I'm fine." Skipped medicines, growing pain, eating less and loneliness stay hidden until they become a fall or a hospital visit. Many of these parents cannot read or type and will not learn a complicated app, but they talk every day.

## 1.3 Users

| User | Who | Language | Abilities |
|---|---|---|---|
| **Parent** | Aged 60+, lives alone or with only a spouse, often in a village or small town | Any Indian language, any regional dialect or accent, often mixed with English words ("BP tablet") | May not read. Speaks slowly with long pauses. Uses a basic Android phone. |
| **Family member** (child) | Adult son or daughter, usually in another city | English | Comfortable with apps. Does all setup. |

## 1.4 Goal of this prototype

Prove **one core flow end to end**:

> Parent speaks → Orlo understands and confirms → a check-in is saved → the family screen shows a summary and pattern alerts.

It is a working prototype, not a full product.

## 1.5 In scope (must build)

**P0 — required for submission**

1. **Showcase page** at `/`: two live phone frames side by side on the same backend — left = Family app (son/daughter), right = Parent app (Maa) — with a top bar ("Start from onboarding", "Skip to demo (30 days of data)") and step hints under each phone. This is the main thing judges see.
2. **Family onboarding**: welcome → phone signup → mock OTP (`123456` always works) → setup (names, language, check-in time, medicines) → link-code screen. One household only; no real accounts, no real SMS.
3. **Parent linking**: the family phone shows a big 6-digit code (24 h expiry); the parent enters it on a large on-screen number pad, sees Orlo's one-time consent line, then reaches the Talk screen.
4. **Parent Talk screen**: one giant mic button. Orlo runs the morning check-in by voice (see 1.7). Works standalone (`/parent`) and inside the showcase right phone.
5. **Medicine confirmation**: Orlo reads back each medicine answer and asks "Is that right?" The parent can answer by voice or tap a big green tick / red cross.
6. **Error handling in the voice flow**: noise or unclear speech, silence, mixed languages, misheard answers (see 1.8).
7. **Urgent words**: if the parent says words like "fell" or "chest pain", Orlo says it is telling the child and shows a big "Call {child}" button.
8. **Medical questions**: Orlo never gives advice. It says "Please ask your doctor. I have told {child} that you asked."
9. **Save the check-in** with transcripts (original + English), extracted record, and a one-line summary.
10. **Family Dashboard**: today's summary, alert cards, 30-day pattern strip, list of recent days. Updates without a reload when a check-in is saved (in-page events + 4 s polling).
11. **Day detail**: each question and answer for that day, English transcript, audio playback when audio exists.
12. **Settings**: parent's name, what the child calls them, child's name and phone, parent's language, check-in time, medicines (name, dose, time).
13. **Seeded demo data**: 30 days of history loaded via "Skip to demo" (or `POST /api/demo/load`), so pattern alerts show within seconds.
14. **Runs with one `docker compose up`, with no API keys.** Features that need a key show "key not set" instead of breaking.

**P1 — build if time allows (after all P0 is done and tested)**

13. Parent History screen: big day cards, tap to replay that day's conversation.
14. "Reset demo data" button in Settings.
15. Installable PWA (manifest + icons) so it can be added to a phone home screen.

## 1.6 Out of scope (mention as "next steps" in the pitch deck)

Real user accounts, real SMS delivery, background push notifications, WhatsApp and phone-call versions, offline sync, multiple children per parent, weekly AI note, native Play Store app. (Mock OTP `123456` and mock 6-digit link codes are in scope — see 1.5.)

## 1.7 The voice flow (core)

`{parent}` = what the child calls the parent (e.g. "Maa"). `{child}` = child's name. `{medicine}` = medicine name.

| Step | Orlo says (spoken + large caption) | Parent does | Orlo then |
|---|---|---|---|
| 0 | — | Taps the mic button | Starts. A tap is required because browsers block audio until the user interacts. |
| 1 | "Good morning, {parent}." | Listens | Goes to step 2 |
| 2 | "Did you take your {medicine} today?" (once per medicine whose time has passed) | Answers, e.g. "Yes, took it after tea" | Classifies yes / no / unclear |
| 3 | "You took your {medicine}. Is that right?" (or "You have not taken…") | Says yes/no or taps ✅/❌ | Saves `taken`. If unclear twice → buttons only. |
| 4 | "What did you eat last night?" | "Just a little rice, not hungry" | Saves transcript |
| 5 | "Did you go out or meet anyone yesterday?" | "No, my knee was hurting" | Saves transcript |
| 6 | "Is there anything else you want to tell me or {child}?" | Free answer, or "No" | Saves transcript |
| 7 | "Thank you, {parent}. I will tell {child} how you are. We will talk tomorrow." | — | Saves the check-in, shows a calm "Done" state |

After **every** answer, run the urgent and medical checks before moving on.

If the parent has **no medicines** in settings, skip steps 2–3.

## 1.8 When things go wrong

| Situation | How it is detected | What Orlo does |
|---|---|---|
| **Noise / unintelligible** | Empty transcript, transcript under 2 characters, or recognition error | Says: "Sorry {parent}, there was some noise. Please say it again, a little closer to the phone." Retry up to 2 times. On a yes/no question, then shows ✅/❌ buttons only. On an open question, records "no clear answer" and moves on. |
| **Silence** | No speech within 8 seconds of listening starting | Says "{parent}, I am listening. Take your time." and repeats the question once at a slower pace. Second silence → mark "no answer" and move on. |
| **End of speech** | 3 seconds of silence after speech started, or 60 seconds max | Stops listening and processes |
| **Accent / dialect** | — | Never forces one language. Uses the parent's chosen language, accepts mixed words, and relies on the confirm step for anything important. |
| **Mixed languages** | — | Accepts several languages in one answer. Orlo always replies only in the parent's chosen language. |
| **Misheard answer** | Parent says "no" at a confirm step | Asks the question again once. If still unclear → mark `unclear`, never guess. The child sees "answer was unclear". |
| **Urgent words** | Keyword match (see 2.8) | Says "I am telling {child} right now." Shows a red banner and a big "Call {child}" button (`tel:` link). Marks the check-in `urgent` and saves it at once (`POST /api/checkins` with `partial: true`), so the family dashboard shows the alert within one 4 s poll. Continues the check-in only if the parent taps "I'm okay, continue"; finishing then updates that same check-in with `PUT /api/checkins/:id`. |
| **Medical question** | Keyword match (see 2.8) | Says the medical line, marks `medicalQuestion`, continues. |
| **Mic blocked / unsupported browser** | `getUserMedia` fails, or no SpeechRecognition and no Sarvam key | Shows a clear notice ("Microphone not available. Open in Chrome on localhost, or allow the mic.") and offers a small "Type the answer instead (testing)" input so judges can still walk the flow. Buttons stay available for yes/no. |
| **Key not set** | `/api/config` says Sarvam disabled | Uses free browser speech. The Settings screen shows "Sarvam key not set — using browser speech". Nothing crashes. |

## 1.9 What the family sees

**Daily summary** (one or two lines), generated from the record, for example:

> "Maa took her BP tablet. Ate a little rice. Did not go out. Mentioned knee pain."

**Pattern alerts** (computed, see 2.7):

| Alert | Rule | Example text |
|---|---|---|
| Urgent | Today's check-in has urgent words | "Maa said she fell. Call her now." |
| Missed check-in | No check-in today and now > check-in time + 2 hours | "No check-in yet today." |
| Medicine missed | Same medicine `taken = no` on the 2 latest check-in days | "BP tablet missed 2 days in a row." |
| Pain repeating | Pain mentioned on 3+ of the last 7 check-ins | "Knee pain mentioned on 5 of the last 7 days." |
| Not going out | `wentOut = false` on each of the last 7 check-ins | "Hasn't gone out or met anyone in 7 days." |
| Eating less | `ateWell = false` on 3+ of the last 7 check-ins | "Said she wasn't hungry on 3 of the last 7 days." |
| Shorter replies | Avg reply length of last 3 days < 50% of the 14 days before (needs ≥ 17 days) | "Replies are much shorter than usual this week." |

Every alert shows *why* (the count and the window), so the child can trust it.

## 1.10 Success criteria for the prototype

- `git clone` → `docker compose up` → `http://localhost:3000` shows the showcase page (two live phones) with **no `.env` file**.
- Full onboarding walks in under 2 minutes: family signup → OTP `123456` → setup → link code → parent enters the code → linked.
- "Skip to demo" loads 30 days and shows the 4 seeded pattern alerts within a few seconds.
- A check-in finished on the right phone appears on the left dashboard without a page reload.
- A full check-in can be completed by voice in Chrome on localhost, start to finish, in under 2 minutes.
- Noise, silence and confirm-step paths all work and can be shown in the demo video.
- At least ~300 lines of original code (we will be far above this).

## 1.11 Demo video plan (≤ 3 minutes)

1. 0:00–0:20 — The problem in one sentence + Orlo's line: "It hears what parents don't say." Show the showcase page: family phone on the left, parent phone on the right.
2. 0:20–1:00 — Family onboarding: signup, OTP `123456`, setup, link code; the parent enters the code on the big number pad and sees the consent line.
3. 1:00–1:40 — Parent check-in by voice (in an Indian language if a Sarvam key is set), including one noise retry and the medicine confirm step.
4. 1:40–2:30 — "Skip to demo": the Family Dashboard shows today's summary and the pattern alerts from 30 days.
5. 2:30–3:00 — Urgent word demo ("I fell") → Call button. Close with what's next.

---

# Part 2 — Architecture

## 2.1 Overview

One Docker container runs one Node.js server. The server:

- serves the built React web app (static files), and
- exposes a small JSON API under `/api`.

Data is stored in a JSON file on a Docker volume. Speech runs in the browser by default. If a Sarvam key is set, speech goes through the server to Sarvam AI.

```
 Browser (Chrome, phone-sized layout)
 ├── Parent Talk screen ── Web Speech API (default)
 │                    └── MediaRecorder → /api/stt, /api/tts (when Sarvam key set)
 └── Family screens  ──── /api/summary, /api/checkins, /api/profile
                │
                ▼
 Node 20 + Express  (container port 3000)
 ├── /api/*           routes
 ├── lib/store        JSON file DB (atomic writes)
 ├── lib/extract      answer → structured record (rules, or LLM if key set)
 ├── lib/patterns     alerts from last 30 days (pure functions)
 ├── lib/script       Orlo's lines per language (+ Sarvam translate cache)
 ├── lib/sarvam       Sarvam STT / TTS / translate client
 ├── lib/seed         30 days of demo data on first start
 └── public/          built web app
                │
                ▼
 /app/data   (named Docker volume)
 ├── db.json
 ├── audio/<checkinId>/<turnIndex>.webm
 └── cache/tts/<hash>.wav, cache/script/<lang>.json
```

## 2.2 Tech stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js 20 LTS | One language end to end |
| Server | Express 4, ESM JavaScript | Small, well known by every agent |
| Uploads | `multer` (memory storage, 10 MB limit) | Audio uploads |
| Web | React 18 + Vite 5, JavaScript (JSX) | Fast to build; no TS build friction |
| Styling | Tailwind CSS 3 with tokens from Part 3 | Consistent design quickly |
| Routing | `react-router-dom` 6 | Simple routes |
| Icons | `lucide-react` | Clean, consistent icons |
| Fonts | `@fontsource/noto-sans` + Noto Sans script packages (devanagari, oriya, bengali, tamil, telugu, kannada, malayalam, gujarati, gurmukhi) | Indic scripts render correctly offline |
| Storage | JSON file with atomic write (write temp file, then rename) and an in-process write queue | No native modules, no DB server, works in any Docker |
| Tests | `vitest` for `extract` and `patterns` | Core logic is pure and easy to test |
| Container | Multi-stage Dockerfile on `node:20-slim` | Small, reliable |

No other dependencies without a reason written in the PR/commit message.

## 2.3 Repository layout

```
orlo/
├── AGENTS.md
├── README.md
├── docker-compose.yml
├── Dockerfile
├── .dockerignore
├── .env.example
├── .gitignore
├── docs/
│   └── ORLO_SPEC.md
├── server/
│   ├── package.json
│   ├── src/
│   │   ├── index.js            # app setup, static files, SPA fallback
│   │   ├── config.js           # reads env, exposes feature flags
│   │   ├── routes/
│   │   │   ├── config.js       # GET /api/config, /api/health
│   │   │   ├── state.js        # GET /api/state
│   │   │   ├── family.js       # POST /api/family/signup, /verify (mock OTP)
│   │   │   ├── link.js         # POST /api/link/code, /claim
│   │   │   ├── profile.js      # GET/PUT /api/profile
│   │   │   ├── script.js       # GET /api/script
│   │   │   ├── speech.js       # POST /api/stt, POST /api/tts
│   │   │   ├── checkins.js     # checkins CRUD + audio
│   │   │   ├── summary.js      # GET /api/summary
│   │   │   └── demo.js         # POST /api/demo/load, /reset
│   │   └── lib/
│   │       ├── store.js        # JSON DB: atomic writes, queue, empty state, migration
│   │       ├── link.js         # link-code helpers (pure)
│   │       ├── usage.js        # Sarvam daily-call counter ($DATA_DIR/usage.json)
│   │       ├── extract.js
│   │       ├── lexicon.js      # keyword lists (yes/no, urgent, medical, pain, meals, outing)
│   │       ├── patterns.js
│   │       ├── summary.js      # record → one-line English summary
│   │       ├── script.js       # Orlo's lines per language (+ translate cache)
│   │       ├── sarvam.js       # Sarvam STT/TTS/translate/LLM client (counts every real call)
│   │       ├── llmRecord.js   # LLM prompt + output validation (pure)
│   │       └── seed.js         # 30 days of demo data (via demo/load, never auto-seed)
│   └── test/
│       ├── extract.test.js
│       └── patterns.test.js
└── web/
    ├── package.json
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── public/                  # icons, manifest (P1)
    └── src/
        ├── main.jsx
        ├── App.jsx              # routes
        ├── api.js               # fetch helpers
        ├── styles.css
        ├── i18n/
        │   └── lines.js         # Orlo's lines: en-IN, hi-IN built in
        ├── speech/
        │   ├── index.js         # picks browser or sarvam provider (via /api/config)
        │   ├── browser.js       # SpeechRecognition + speechSynthesis (+ chime)
        │   ├── sarvam.js        # MediaRecorder → /api/stt, /api/tts → playback
        │   └── vad.js           # AnalyserNode RMS silence detection
        ├── checkin/
        │   ├── machine.js       # check-in state machine (pure)
        │   └── useCheckin.js    # React hook that drives the machine
        ├── components/          # PhoneFrame, MicButton, Caption, YesNoButtons,
        │                        # UrgentBanner, NumberPad, AlertCard, DayStrip, ...
        └── screens/
            ├── Showcase.jsx       # "/" — two live phones + top bar + step hints
            ├── ParentTalk.jsx
            ├── ParentLink.jsx     # link-code pad + waiting + consent line
            ├── ParentHistory.jsx   # P1
            ├── FamilyDashboard.jsx
            ├── FamilyDay.jsx
            ├── FamilySettings.jsx
            └── onboarding/        # Welcome, Signup, Verify, Setup, Link
```

## 2.4 Routes (web)

| Path | Screen |
|---|---|
| `/` | Showcase: Family phone + Parent phone, both live |
| `/family` | Family Dashboard (includes "Simulate check-in" → `/parent`) |
| `/family/welcome` | Onboarding intro |
| `/family/signup` | Phone number entry |
| `/family/verify` | Mock OTP entry (`123456`) |
| `/family/setup` | Names, language, check-in time, medicines |
| `/family/link` | Link code + waiting-for-Maa / Linked |
| `/family/day/:id` | Day detail |
| `/family/settings` | Settings |
| `/parent` | Parent Talk |
| `/parent/link` | Link-code pad + waiting + consent line |
| `/parent/history` | Parent History (P1) |

Family app routes (except welcome/signup/verify/setup) redirect to `/family/welcome` until onboarding is done. Parent routes redirect to `/parent/link` until linked. On small screens (< 1024 px) the showcase shows Family | Parent tabs with one phone at a time (both stay mounted).

The server serves `index.html` for any non-`/api` path (SPA fallback).

## 2.5 API

All responses are JSON unless noted. Errors use `{ "error": { "code": "...", "message": "..." } }`.

| Method & path | Request | Response | Notes |
|---|---|---|---|
| `GET /api/health` | — | `{ ok: true }` | Used by Docker healthcheck |
| `GET /api/config` | — | `{ sarvamEnabled, sarvamReason, sarvamUsage, llmExtract, version }` | Never returns keys. `sarvamReason`: `"ok"` \| `"key_not_set"` \| `"limit_reached"`. `sarvamUsage`: `{ used, limit }` when a key is set, else `null`. `llmExtract`: `true` when the Sarvam LLM will be used to understand answers (key set, cap not reached). |
| `GET /api/state` | — | `{ onboarded, linked, demo, link: { code, expiresAt } \| null }` | Drives showcases guards + step hints |
| `POST /api/family/signup` | `{ phone }` | `{ ok: true, demoOtp: "123456" }` | Mock only; stores the phone |
| `POST /api/family/verify` | `{ phone, otp }` | `{ ok: true }` | Mock: `123456` always works; anything else is 400 `BAD_REQUEST` |
| `POST /api/link/code` | — | `{ code, expiresAt }` | New random 6-digit code, 24 h expiry. Requires onboarding. |
| `POST /api/link/claim` | `{ code }` | `{ ok: true, profile }` | 400 if wrong/expired. Marks `linked`. |
| `GET /api/profile` | — | `Profile` | |
| `PUT /api/profile` | `Profile` | `Profile` | Validate: names non-empty, language in supported list, times `HH:MM`. First successful save sets `onboarded = true`. |
| `GET /api/script?lang=hi-IN` | — | `{ lang, lines: {id: text}, source: "builtin" \| "translated" \| "fallback-en" }` | Built-in for en-IN/hi-IN. Other languages: Sarvam translate + cache if key set and cap not reached, else English with `fallback-en`. |
| `POST /api/tts` | `{ text, lang }` | `audio/wav` | 503 `KEY_NOT_SET` without key, 503 `LIMIT_REACHED` at the daily cap. Cache by hash of `lang + text` (hits don't count). |
| `POST /api/stt` | multipart: `audio` (webm/ogg/wav), `lang` | `{ transcript, englishTranscript, language }` | 503 `KEY_NOT_SET` without key, 503 `LIMIT_REACHED` at the daily cap. See 2.9. |
| `POST /api/checkins` | `CheckinInput` (see 2.6), optional `partial: true` | `{ checkin }` | Server runs `extract` + `summary`, assigns id and date. `partial` marks a check-in saved early (urgent answer), with no LLM call |
| `PUT /api/checkins/:id` | `CheckinInput`, optional `partial` | `{ checkin }` | Replaces the answers of a saved check-in (same id, date, startedAt) and re-runs `extract` + `summary`; clears `partial` unless sent. 404 for unknown ids, 400 for demo check-ins |
| `POST /api/checkins/:id/audio/:turn` | multipart `audio` | `{ audioUrl }` | Optional; saves the parent's answer audio |
| `GET /api/checkins?limit=30` | — | `{ checkins: Checkin[] }` newest first | |
| `GET /api/checkins/:id` | — | `{ checkin }` | |
| `GET /audio/:checkinId/:turn` | — | audio file | Static from data dir |
| `GET /api/summary` | — | `{ today, alerts, series }` | See 2.7 |
| `POST /api/demo/load` | — | `{ ok: true }` | Wipes, runs seed, sets onboarded + linked + demo |
| `POST /api/demo/reset` | — | `{ ok: true }` | Wipes to the empty first-start state (not onboarded, not linked, no check-ins) |

## 2.6 Data model (`db.json`)

```json
{
  "family": { "phone": "+910000000000", "verified": true },
  "link": { "code": "482913", "expiresAt": "2026-11-29T09:00:00+05:30", "linkedAt": null },
  "state": { "onboarded": true, "linked": false, "demo": false },
  "profile": {
    "parentName": "Sarojini",
    "parentCallName": "Maa",
    "childName": "Rahul",
    "childPhone": "+910000000000",
    "language": "hi-IN",
    "checkinTime": "08:00",
    "medicines": [
      { "id": "m1", "name": "BP tablet", "dose": "1 tablet", "time": "08:00" }
    ]
  },
  "checkins": [
    {
      "id": "c_20261128_ab12",
      "date": "2026-11-28",
      "startedAt": "2026-11-28T08:02:11+05:30",
      "completedAt": "2026-11-28T08:04:01+05:30",
      "language": "hi-IN",
      "speechProvider": "browser",
      "extractedBy": "rules",
      "isDemo": false,
      "turns": [
        {
          "questionId": "ask_med",
          "medicineId": "m1",
          "prompt": "क्या आपने आज अपनी BP tablet ली?",
          "transcript": "हाँ चाय के बाद ले ली",
          "englishTranscript": "Yes, took it after tea",
          "taken": "yes",
          "inputMethod": "voice",
          "retries": 0,
          "replySeconds": 4.2,
          "audioUrl": "/audio/c_20261128_ab12/0"
        }
      ],
      "record": {
        "medicines": [{ "id": "m1", "name": "BP tablet", "taken": "yes" }],
        "meal": "a little rice",
        "ateWell": false,
        "wentOut": false,
        "metPeople": false,
        "pain": [{ "bodyPart": "knee", "words": "my knee was hurting" }],
        "mood": "low",
        "urgent": false,
        "urgentWords": [],
        "medicalQuestion": false,
        "replySecondsAvg": 5.1
      },
      "summary": "Maa took her BP tablet. Ate a little rice. Did not go out. Mentioned knee pain."
    }
  ]
}
```

Rules:

- `taken`: `"yes" | "no" | "unclear"`. Booleans can be `null` (unknown). **Unknown never counts as false** in pattern rules.
- `turns[].taken` (optional, `ask_med` only) is the medicine answer the parent confirmed in the check-in. When present, `extract` saves it as the record's `taken` instead of re-reading the text; any other value is rejected with `400 BAD_REQUEST`.
- `date` is the local date in `Asia/Kolkata` (use `TZ=Asia/Kolkata` in the container).
- One check-in per date is normal; if a second one happens the same day, the latest is "today's".
- Language codes are BCP-47 and match Sarvam: `en-IN, hi-IN, bn-IN, ta-IN, te-IN, kn-IN, ml-IN, mr-IN, gu-IN, pa-IN, od-IN` (the 11 languages Sarvam TTS supports). Settings offers exactly these.
- First start (`db.json` missing) creates the **empty state**: `family = { phone: null, verified: false }`, `link = { code: null, expiresAt: null, linkedAt: null }`, `state = { onboarded: false, linked: false, demo: false }`, a blank profile, no check-ins. The server never auto-seeds; seeding happens only via `POST /api/demo/load`.
- Databases written before these fields existed are migrated on startup: missing `family`/`link`/`state` become `{ onboarded: true, linked: true, demo: true }` with the child phone marked verified (legacy data only ever came from the seed).

`CheckinInput` (sent by the client) = `{ startedAt, completedAt, language, speechProvider, turns[] }`. The server computes `id`, `date`, `record`, `summary` and `extractedBy` (`"rules"` on save, `"llm"` once the Sarvam LLM result replaces the record).

## 2.7 Patterns engine (`lib/patterns.js`)

Pure functions. Input: profile, check-ins sorted by date, `now`. Output:

```js
{
  today: { checkin | null, summary: string | null },
  alerts: [ { id, type, severity: "urgent" | "warning" | "info", title, detail, evidence: { count, window } } ],
  series: [ { date, medsTaken: "all"|"some"|"none"|"unclear"|null, ateWell, wentOut, pain: boolean, replySecondsAvg } ] // last 30 days
}
```

Rules are listed in 1.9. Implementation notes:

- Windows count **check-ins**, not calendar days (skip days with no check-in), except "Missed check-in".
- Sort alerts: urgent → warning → info, then newest evidence first.
- `evidence` is shown under each alert ("5 of the last 7 days").
- Every rule has unit tests with a small fixture: one case that triggers, one that does not, one with `null` values.

## 2.8 Understanding answers (`lib/extract.js`, `lib/lexicon.js`)

**Pipeline per turn**

1. Pick the text to analyse: `englishTranscript` if present, else `transcript`. Exception: for `ask_med`, a confirmed `taken` wins; otherwise yes/no reads `transcript` first and falls back to `englishTranscript`, the same order the client uses.
2. Normalise: lowercase, strip punctuation, collapse spaces.
3. Run in this order: **urgent → medical → question-specific** extraction.

**Default: keyword rules.** `lexicon.js` holds lists for English, Hindi (Devanagari) and Hinglish (romanised Hindi). With a Sarvam key, every answer also gets an English translation (2.9), so English rules cover all supported languages. Without a key, languages other than English/Hindi get transcripts saved but fields marked `null` / `unclear`, while medicine still works through the confirm step and ✅/❌ buttons.

Starter lexicon (agents should extend it, not replace it):

| Group | English | Hindi / Hinglish |
|---|---|---|
| yes | yes, yeah, took, taken, done, had it, ok, right, correct | हाँ, हां, जी, ले ली, ले लिया, खा ली, haan, han, ji, le li, le liya, kha li, theek |
| no | no, not, didn't, forgot, haven't, missed, not yet | नहीं, ना, भूल, अभी नहीं, nahi, nahin, na, bhool, abhi nahi |
| urgent | fell, fall, fallen, falling, falls, chest pain, can't breathe, breathless, breathlessness, dizzy, dizziness, fainted, fainting, blood, bleeding, unconscious, hospital, hospitalised, hospitalized, ambulance | गिर, गिर गई, गिर गया, सीने में दर्द, छाती में दर्द, सांस, चक्कर, बेहोश, खून, gir gayi, gir gaya, seene mein dard, saans, chakkar, behosh |
| medical | should i take, can i take, extra tablet, double dose, stop the medicine, change medicine | कितनी गोली, दवा बदल, दवा बंद, दो गोली, kitni goli, dawa badal, dawai band, do goli |
| pain | pain, hurt, hurting, ache, aching, swelling | दर्द, सूजन, dard, sujan |
| body parts | knee, back, head, leg, chest, stomach, hand, shoulder, joint, eye | घुटना, घुटने, कमर, सिर, पैर, पेट, हाथ, कंधा, आँख, ghutna, ghutne, kamar, sir, pair, pet, haath, kandha |
| ate poorly | not hungry, didn't eat, a little, only tea, skipped, nothing | भूख नहीं, नहीं खाया, थोड़ा, सिर्फ चाय, bhookh nahi, nahi khaya, thoda, sirf chai |
| went out / met | went, temple, market, walk, neighbour, friend, visited, met, came over | गई, गया, मंदिर, बाजार, टहल, पड़ोसी, मिली, मिला, mandir, bazaar, padosi, mili, mila |
| stayed in | stayed home, didn't go, no one came, alone, nowhere | घर पर, नहीं गई, कोई नहीं आया, अकेली, ghar par, nahi gayi, koi nahi aaya, akeli |
| low mood | sad, lonely, tired, alone, bored, worried | उदास, अकेला, अकेली, थकान, थकी, परेशान, udaas, akeli, thaki, pareshan |

Negation: if a "went out" keyword appears with a negation within 3 words ("didn't go", "nahi gayi"), treat it as stayed in.

Urgent words are checked in both `transcript` and `englishTranscript`, with the same rule on client and server: Devanagari entries match as substrings ("गिर" catches "गिरी"); Latin entries match whole words only, after removing everyday phrases (`NOT_URGENT`: "blood pressure", "blood sugar", "fell asleep", …). Yes/no matches whole phrases, and a tag "ना"/"na" right after a yes phrase ("हाँ ना", "haan na") is not counted as no.

**Sarvam LLM (when a key is set).** After a check-in is saved with the word-list record (`extractedBy: "rules"`), the server calls `extractWithLlm` in `lib/sarvam.js` (`POST /v1/chat/completions`, model `sarvam-105b-conversations`, `temperature: 0`, JSON only, 8 s timeout, counts as 1 call against the daily cap). It sends the questions with the native and English transcripts. `lib/llmRecord.js` (pure) strips code fences, parses and validates the JSON, and builds exactly the same `record` shape the word lists produce. Any invalid field makes it return `null`. Rules for the merge: a medicine `taken` value the parent confirmed always wins; an urgent flag set by the word lists is never removed (the LLM may add one); `replySecondsAvg` is kept from the rules. If the result is valid, the stored check-in gets the new `record`, a rebuilt `summary` and `extractedBy: "llm"`; the dashboard shows it on its next 4 s poll. No key, cap reached, timeout, HTTP error or bad JSON leave the word-list record in place and log a short `[llm]` warning (never transcript text). The save request never waits for the LLM, and the conversation itself (yes/no, retries, urgent banner) stays on the word lists.

**Yes/no at confirm steps** always uses the yes/no lexicon on the client too, so the flow can move on instantly.

The Talk screen also mirrors a small subset of the lexicon on the client (urgent + medical words only) so it can branch instantly without a network round trip. The server `extract` result is the source of truth for the saved record.

## 2.9 Speech providers

The client picks the provider once per check-in using `/api/config`:

**A. Browser (default, no key)**

- Recognition: `window.SpeechRecognition || window.webkitSpeechRecognition`, `lang = profile.language`, `interimResults = true`, `continuous = false`, `maxAlternatives = 1`. Show interim text in the caption.
- Synthesis: `speechSynthesis` with a voice whose `lang` starts with the profile language. If none exists, use an `en-IN` or `hi-IN` voice and keep the caption in the parent's language. Rate `0.85`.
- Errors `no-speech` → silence path. `audio-capture` / `not-allowed` → mic notice. `network` → noise path.
- Works in Chrome and Edge. Elsewhere, show the "use Chrome" notice and the typed fallback.

**B. Sarvam (when `SARVAM_API_KEY` is set)**

All Sarvam calls go through the server. The key never reaches the browser.

- Record with `MediaRecorder` (`audio/webm;codecs=opus`). Stop with `vad.js`: an `AnalyserNode` RMS threshold; stop after 3 s of quiet once speech started, 8 s if no speech, 60 s max.
- **STT**: `POST https://api.sarvam.ai/speech-to-text`, header `api-subscription-key`, multipart `file`, `model=saaras:v4`, `language_code=<profile language>` (or `unknown` to auto-detect).
  - Call 1: `mode=transcribe` → native `transcript`.
  - Call 2 (in parallel): `mode=translate` → `englishTranscript`.
  - Response field: `transcript` (also `language_code`).
- **TTS**: `POST https://api.sarvam.ai/text-to-speech`, JSON `{ text, language_code, model: "bulbul:v3", speaker: "ishita", pace: 0.85 }`. `ishita` is the top-rated Bulbul v3 female voice and works in all 11 languages — Orlo speaks as a warm female neighbour, matching the feminine Hindi lines in 2.11. Response `audios[0]` is base64 WAV. Decode, cache to `cache/tts/<sha1>.wav`, and return `audio/wav`.
- **Translate** (for Orlo's lines in languages not built in): `POST https://api.sarvam.ai/translate`, JSON `{ input, source_language_code: "en-IN", target_language_code, model: "sarvam-translate:v1" }`. Response `translated_text`. Cache per language in `cache/script/<lang>.json`.
- On any Sarvam error, fall back to the browser provider for that turn and log a warning. Never crash the check-in.
- **Daily cap.** Every real Sarvam call (STT, TTS, translate) is counted per `Asia/Kolkata` day in `$DATA_DIR/usage.json` (`{ date, calls }`; reset on date change). TTS/translation cache hits don't count. When `SARVAM_DAILY_CALL_LIMIT` (> 0) is reached, Sarvam functions throw `LIMIT_REACHED`: `/api/stt`, `/api/tts` and translate return 503, `GET /api/config` reports `sarvamEnabled: false` with `sarvamReason: "limit_reached"`, and the client silently uses browser speech. See 2.13.

Verified against docs.sarvam.ai on 28 Nov 2026. If an endpoint changes, update only `server/src/lib/sarvam.js`.

## 2.10 Check-in state machine (`web/src/checkin/machine.js`)

Pure reducer, unit-testable, no React inside.

```
IDLE
 └─ tap mic → GREETING (speak greeting)
GREETING → ASK (next question)
ASK      → LISTEN (after Orlo finishes speaking)
LISTEN   → PROCESS      (got speech)
         → RETRY_NOISE  (empty / error)          [retries < 2]
         → RETRY_SILENCE (no speech in 8 s)      [silences < 1]
         → BUTTONS      (yes/no question after 2 failed tries)
         → NEXT         (open question after 2 failed tries, answer = none)
PROCESS  → URGENT       (urgent words)
         → MEDICAL      (medical question) → then continue
         → CONFIRM      (medicine answer)
         → NEXT
CONFIRM  → LISTEN_CONFIRM → (yes) NEXT | (no) ASK same medicine once | (unclear×2) BUTTONS
BUTTONS  → NEXT (tap ✅/❌)
URGENT   → (parent taps Continue) NEXT
NEXT     → ASK (more questions) | CLOSING
CLOSING  → SAVING → DONE
DONE     → IDLE (tap "Talk again")
```

The UI renders from state only: mic button look, caption text, which buttons are visible.

## 2.11 Orlo's lines (`web/src/i18n/lines.js`)

Placeholders: `{parent}`, `{child}`, `{medicine}`.

| id | en-IN | hi-IN |
|---|---|---|
| greeting | Good morning, {parent}. | नमस्ते {parent}, सुप्रभात। |
| ask_med | Did you take your {medicine} today? | क्या आपने आज अपनी {medicine} ली? |
| confirm_med_yes | You took your {medicine}. Is that right? | आपने अपनी {medicine} ले ली है। क्या यह सही है? |
| confirm_med_no | You have not taken your {medicine} yet. Is that right? | आपने अभी तक अपनी {medicine} नहीं ली है। क्या यह सही है? |
| ask_meal | What did you eat last night? | कल रात आपने खाने में क्या खाया? |
| ask_outing | Did you go out or meet anyone yesterday? | क्या आप कल बाहर गए या किसी से मिले? |
| ask_anything | Is there anything else you want to tell me or {child}? | क्या आप मुझसे या {child} से कुछ और कहना चाहते हैं? |
| retry_noise | Sorry {parent}, there was some noise. Please say it again, a little closer to the phone. | माफ़ कीजिए {parent}, कुछ शोर था। कृपया फ़ोन के थोड़ा पास आकर दोबारा बोलिए। |
| retry_silence | {parent}, I am listening. Take your time. | {parent}, मैं सुन रही हूँ। आराम से बोलिए। |
| use_buttons | Please tap the green tick for yes, or the red cross for no. | हाँ के लिए हरे निशान पर, और ना के लिए लाल निशान पर दबाइए। |
| medical | Please ask your doctor about that. I have told {child} that you asked. | इस बारे में कृपया अपने डॉक्टर से पूछिए। मैंने {child} को बता दिया है कि आपने यह पूछा। |
| urgent | I am telling {child} right now. | मैं अभी {child} को बता रही हूँ। |
| closing | Thank you, {parent}. I will tell {child} how you are. We will talk tomorrow. | धन्यवाद {parent}। मैं {child} को बता दूँगी कि आप कैसे हैं। कल फिर बात करेंगे। |

Other languages come from Sarvam translate (cached) when a key is set; otherwise fall back to English and show a small "Translation needs a Sarvam key" note in Settings. Have a native speaker check any translated lines before the demo.

## 2.12 Seed data (`lib/seed.js`)

Runs only via `POST /api/demo/load` (the showcase "Skip to demo" button). First start never seeds — see 2.6.

- Profile: as in 2.6 (Hindi, one medicine "BP tablet" at 08:00, plus "Sugar tablet" at 20:00).
- `demo/load` also sets `onboarded = true`, `linked = true`, `demo = true` so both phones open on their main screens.
- 30 check-ins, one per day, ending **yesterday** (so "today" is free for the live demo), all `isDemo: true`, English transcripts, no audio.
- Use a seeded PRNG (e.g. mulberry32 with a fixed seed) for small variations (meal text, exact seconds), so the data is the same every run.
- The alert-driving facts are **fixed, not random**, so the demo never depends on luck:
  - knee pain: on 2 of the first 23 days, and on **5 of the last 7** → **Pain repeating**
  - went out / met someone: `true` on most of the first 23 days, `false` on **all of the last 7** → **Not going out**
  - reply length: 35–45 s for days 1–27, **12–16 s on the last 3** → **Shorter replies**
  - ate poorly (`ateWell = false`): on **3 of the last 7** → **Eating less**
  - BP tablet: taken every day except day 15 (no "medicine missed" alert, so the live demo can trigger it by answering "no" if needed)
  - Sugar tablet: taken every day
- Add a unit test that runs the seed through `patterns.js` with `now` = 09:00 today and expects exactly these 4 alerts: pain repeating, not going out, shorter replies, eating less. (Later in the day, "Missed check-in" also appears until a live check-in is done. That's expected.)
- Summaries are generated with the same `summary.js` used for real check-ins.

## 2.13 Configuration

`.env.example` (all optional; the app must start without a `.env` file):

```
# Port inside the container (compose maps 3000:3000)
PORT=3000
# Timezone for "today"
TZ=Asia/Kolkata
# Optional: Sarvam AI key for Indian-language speech (STT, TTS, translate)
SARVAM_API_KEY=
# Optional: cap Sarvam API calls per day (Asia/Kolkata). Empty or 0 = no limit.
# Example: 150 (about 10 check-ins)
SARVAM_DAILY_CALL_LIMIT=
```

`config.js` exposes `sarvamEnabled` and `sarvamReason`:
- no `SARVAM_API_KEY` → `sarvamEnabled: false`, `sarvamReason: "key_not_set"`
- key set but daily cap reached → `sarvamEnabled: false`, `sarvamReason: "limit_reached"`
- otherwise → `sarvamEnabled: true`, `sarvamReason: "ok"`

`/api/config` also returns `sarvamUsage: { used, limit } | null` (`null` without a key). Counts and limits only — never the key, never audio, never transcripts.

## 2.14 Docker

**`Dockerfile`** (multi-stage):

1. `web-build`: `node:20-slim`, copy `web/`, `npm ci`, `npm run build` → `web/dist`.
2. `server`: `node:20-slim`, copy `server/`, `npm ci --omit=dev`, copy `web/dist` → `server/public`, `ENV NODE_ENV=production TZ=Asia/Kolkata DATA_DIR=/app/data`, `EXPOSE 3000`, `CMD ["node", "src/index.js"]`.

**`docker-compose.yml`**:

```yaml
services:
  orlo:
    build: .
    ports:
      - "3000:3000"
    environment:
      PORT: "3000"
      TZ: "Asia/Kolkata"
      SARVAM_API_KEY: ${SARVAM_API_KEY:-}
      SARVAM_DAILY_CALL_LIMIT: ${SARVAM_DAILY_CALL_LIMIT:-}
    volumes:
      - orlo-data:/app/data
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 15s
      timeout: 5s
      retries: 5
    restart: unless-stopped
volumes:
  orlo-data:
```

Do **not** use `env_file:` (a missing `.env` would break startup). Compose reads `.env` for `${...}` substitution only if it exists.

## 2.15 Security and privacy (prototype level)

- Keys stay on the server. `/api/config` returns status flags only (`sarvamEnabled`, `sarvamReason`, `sarvamUsage` counts) — never keys, audio or transcripts.
- No secrets in the repo. `.env` is in `.gitignore`.
- Audio is stored only in the Docker volume.
- The parent is told once (first check-in) that their child gets a daily update: show it on the Parent Talk screen the first time.

## 2.16 Known limits (say these honestly in the deck)

- Browser speech quality and language coverage depend on the browser and phone. Sarvam covers 11 languages for voice; rare dialects fall back to the confirm step.
- Mic access needs `localhost` or HTTPS. A phone demo needs the HTTPS live link.
- No background reminders in this prototype (needs push notifications / native app).

## 2.17 Showcase rendering

- Both phones render the real apps directly in the page — **no iframes** (iframes break microphone and autoplay permissions).
- Each phone gets its own top-level `MemoryRouter`, so the two apps navigate independently. The showcase page itself renders outside any `BrowserRouter` — React Router throws when a Router renders inside another Router, so the phone routers must never nest.
- Route lists are flat with absolute paths, shared by the standalone `BrowserRouter` and the showcase `MemoryRouter`s. Never nest `<Routes>` under a splat route: the parent base is stripped before matching, so absolute child paths silently match nothing.
- Each phone screen is a plain CSS container (`container-type: inline-size` on the `.phone-screen` class). All in-phone layouts size relative to the container (`cqw` units, percentages) — never `vw`/`vh`. No extra dependency: a one-line CSS class is enough, which is why `@tailwindcss/container-queries` was not added.
- The frame scales to the viewport height with a measured CSS `transform: scale()` (aspect ratio kept). Status bar (live clock, signal/battery icons) and home indicator are overlays; app content scrolls underneath.
- Live sync: an in-page event bus (`window.CustomEvent`: `orlo:checkin-saved`, `orlo:linked`, `orlo:profile-updated`, `orlo:reset`) plus 4 s polling of `GET /api/state` and `GET /api/summary` on family screens (covers separate devices too).
- Small screens (< 1024 px): the showcase shows Family | Parent tabs and one phone at a time. Both phones stay mounted (hidden with CSS) so state is not lost when switching tabs.

---

# Part 3 — Design System

## 3.1 Principles

1. **One thing at a time.** The parent screen shows one question, one button, one answer.
2. **Voice first, eyes optional.** Everything Orlo says is spoken; the caption is a backup.
3. **Big, calm, warm.** Large type, large targets, soft colours, gentle motion. No red unless it truly is urgent.
4. **Never blame the user.** Errors are Orlo's fault: "there was some noise", never "you spoke wrong".
5. **The family screen explains itself.** Every alert says why ("5 of the last 7 days").

## 3.2 Colour tokens

| Token | Hex | Use |
|---|---|---|
| `bg` | `#FBF6EE` | App background (warm paper) |
| `surface` | `#FFFFFF` | Cards, sheets |
| `surface-muted` | `#F3EDE3` | Secondary panels, disabled fills |
| `border` | `#E7DED1` | Card borders, dividers |
| `ink` | `#1F1A14` | Main text |
| `ink-muted` | `#5C5348` | Secondary text |
| `primary` | `#0F766E` | Mic button, primary actions, links |
| `primary-pressed` | `#115E59` | Pressed / hover |
| `primary-soft` | `#CCFBF1` | Listening ring, selected states |
| `accent` | `#E8A33D` | Small highlights only (Orlo "speaking" glow, badges). Never text on white. |
| `success` | `#15803D` | ✅ button, "taken" |
| `success-soft` | `#DCFCE7` | Success backgrounds |
| `warning` | `#B45309` | Warning alerts |
| `warning-soft` | `#FEF3C7` | Warning backgrounds |
| `danger` | `#B91C1C` | ❌ button, urgent banner |
| `danger-soft` | `#FEE2E2` | Urgent backgrounds |
| `info` | `#1D4ED8` | Info alerts |
| `info-soft` | `#DBEAFE` | Info backgrounds |

Contrast: `ink` on `bg`, `primary` on `surface`, and white on `primary`/`success`/`danger` all pass WCAG AA (≥ 4.5:1). Do not put `accent` text on light backgrounds.

Tailwind: put these in `tailwind.config.js` under `theme.extend.colors` with the same names.

## 3.3 Typography

Font: **Noto Sans**, with the matching Noto Sans script font for Indic text (loaded via `@fontsource`). Stack: `"Noto Sans", "Noto Sans Devanagari", "Noto Sans Oriya", "Noto Sans Bengali", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Gujarati", "Noto Sans Gurmukhi", system-ui, sans-serif`.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `parent-caption` | 30 / 40 px | 600 | Orlo's words on the Talk screen |
| `parent-heard` | 24 / 32 px | 400 | "You said: …" |
| `parent-button` | 24 / 28 px | 700 | ✅/❌ labels, Call button |
| `parent-card` | 26 / 34 px | 600 | History day cards |
| `h1` | 24 / 32 px | 700 | Family screen titles |
| `h2` | 18 / 26 px | 600 | Section titles |
| `body` | 16 / 24 px | 400 | Family body text |
| `small` | 14 / 20 px | 400 | Evidence lines, timestamps |

Minimum text size anywhere: 14 px. Parent screens: minimum 24 px.

## 3.4 Spacing, radius, elevation

- Spacing scale (4 px base): 4, 8, 12, 16, 24, 32, 48, 64.
- Screen padding: 24 px (parent), 16 px (family).
- Radius: `card` 20 px, `button` 16 px, `pill` 9999 px, mic button fully round.
- Elevation: cards use `0 1px 2px rgba(31,26,20,.06), 0 4px 12px rgba(31,26,20,.06)`. The mic button gets a soft coloured shadow `0 12px 32px rgba(15,118,110,.35)`.

## 3.5 Layout

- Mobile-first. Design at 390 × 844. On wider screens, centre the app in a 430 px column on the `bg` colour so it looks like a phone.
- Touch targets: ≥ 72 px on parent screens, ≥ 44 px on family screens.
- Parent Talk layout, top to bottom: small Orlo name + language chip → caption area (fixed height, up to 4 lines) → "You said" line → mic button (centre of the lower half) → contextual buttons (✅/❌, Continue, Call) → small History link (P1).

## 3.6 Components

**MicButton** (parent)
- Orli the owl is the button: one tap target, no separate mic button. Size `min(64cqw, 260px)` (container units, never `vw`). A small round mic badge (`primary`) sits on the owl's lower right so it reads as tappable; when the mic is blocked it shows a muted mic-off badge.
- States map to `Owl` poses (`pose` prop):

| State | Look | Caption hint |
|---|---|---|
| idle | Idle pose, slow breathing scale 1.00 ↔ 1.035 (off under `prefers-reduced-motion`) | `tap_to_talk` ("Tap Orli to talk") |
| orlo-speaking | Speaking pose: marigold glow circle, beak open | Orlo's line |
| listening | Listening pose: tufts up, pupils up | "Listening…" |
| processing | Idle pose with a small spinner badge | "One moment…" |
| retry | Same as listening, caption shows the retry line | retry line |
| done | Done pose: closed smiling eyes, green check badge | "Done. See you tomorrow." |
| disabled | Idle pose at reduced opacity | reason text |

- `aria-label` changes with state ("Start check-in", "Listening", …). Large tap area, no long-press.

**Caption**: `parent-caption`, centre-aligned, `aria-live="polite"`. Interim recognition text shows in `parent-heard` style, below.

**YesNoButtons**: two full-width stacked buttons, 88 px tall. ✅ "Yes" on `success`, ❌ "No" on `danger`, icon + word in the parent's language. Space between them: 16 px.

**UrgentBanner** (replaces the owl as soon as an urgent word is heard, while Orlo says the urgent line): a small Orli above, then a full-width **Call {child}** button (`danger` fill, phone icon, 96 px tall, `tel:` link to the family phone, placeholder `+910000000000`), then a smaller secondary "I'm okay, continue" button. Both labels come from `lines.js` (`call_child`, `continue_ok`). There is no emergency button on the idle screen.

**AlertCard** (family): `surface` card with a 4 px left bar in the severity colour, an icon (`AlertTriangle` urgent, `AlertCircle` warning, `Info` info), a title (`body` 600), a detail line, and an evidence line (`small`, `ink-muted`): "Based on 5 of the last 7 check-ins".

**TodayCard** (family): title "Today", the summary sentence, and chips: medicine (✅/❌/?), meal, went out, pain. If there's no check-in yet: "No check-in yet today" + "Simulate check-in" button.

**DayStrip** (family): 30 small squares (one per day) in rows of 10. Colour = medicine status (`success` all taken, `warning` some/unclear, `danger` none, `surface-muted` no check-in). A small dot on top marks pain. Tap → day detail. Legend below.

**DayRow** (family list): date, summary (1 line, truncated), chips, chevron.

**TurnBubble** (day detail): Orlo's question (left, `surface-muted`), parent's answer (right, `primary-soft`) with the English line under the original, plus a play button if audio exists.

**Notice**: inline info box for "key not set", "mic not available", "use Chrome". `info-soft` background, `Info` icon, short text, optional action.

**Buttons** (family): primary (`primary` fill, white text, 48 px), secondary (white, `border`, `ink` text), ghost (text only, `primary`).

## 3.7 Motion

- Durations: 150 ms (press), 250 ms (state change), 1.6 s loop (listening pulse), 3 s loop (idle breathing).
- Easing: `cubic-bezier(.2,.8,.2,1)`.
- Respect `prefers-reduced-motion`: replace pulses with a static ring and the waveform with a still icon.

## 3.8 Sound

- A soft two-note chime (≤ 300 ms) when listening starts, so the parent knows when to speak. Generate it with the Web Audio API (no audio file needed).
- No sound for errors except Orlo's spoken retry line.

## 3.9 Voice and tone (Orlo's personality)

- Warm, respectful, unhurried. Like a kind neighbour, not a nurse or a robot.
- Uses the name the child sets ("Maa", "Bapa").
- Short sentences, everyday words, never medical jargon.
- Never scolds ("You forgot again"). It just notes it and lets the family follow up.

## 3.10 Accessibility checklist

- All interactive elements are reachable by keyboard and have visible focus rings (2 px `primary` outline, 2 px offset).
- Colour is never the only signal: chips and day squares also use icons or a legend.
- `lang` attribute on caption elements matches the spoken language.
- Text can scale to 200% without breaking the Talk screen layout.

## 3.11 Screen copy (family, English)

| Where | Text |
|---|---|
| Showcase title | Orlo |
| Showcase subtitle | It hears what parents don't say. |
| Showcase button 1 | Start from onboarding |
| Showcase button 2 | Skip to demo (30 days of data) |
| Showcase tab Family | Family |
| Showcase tab Parent | Parent |
| Step 1 (family) | Set up as the family member |
| Step 2 (parent) | Enter the code on Maa's phone |
| Step 3 (parent) | Tap the mic and talk |
| Step 4 (family) | See the update and alerts |
| Welcome title | A morning hello for {parent} |
| Welcome button | Get started |
| Signup button | Send code |
| Verify title | Enter the 6-digit code |
| Verify wrong code | Wrong code, try 123456 (demo) |
| Link title | Link Maa's phone |
| Link waiting | Waiting for Maa's phone... |
| Link done | Linked! |
| Parent waiting | Waiting for your family to set up Orlo |
| Consent line | I will talk with you every morning and tell {child} how you are. |
| Dashboard title | How {parent} is doing |
| Alerts section | Things to check on |
| No alerts | Nothing unusual this week. |
| Pattern section | Last 30 days |
| Recent section | Recent check-ins |
| Simulate button | Simulate check-in |
| Settings title | Settings |
| Key notice | Sarvam key not set. Using your browser's speech. Add SARVAM_API_KEY for more Indian languages. |
| Limit notice | Daily Sarvam limit reached. Using browser speech until tomorrow. |
| Demo badge | Demo data |

## 3.12 Showcase and onboarding components

**PhoneFrame**
- Generic phone look — NOT an iPhone replica, no Apple logos. Rounded body (~48 px radius), dark bezel, top notch/pill, status bar (live clock HH:MM, simple signal/battery icons), bottom home indicator.
- Logical screen size 390 × 844, scaled to fit the viewport height (aspect ratio kept). The screen is a CSS container (`.phone-screen`, `container-type: inline-size`).

**Container-relative sizing**
- Inside a phone, size everything relative to the phone container: `cqw` units or percentages. Never `vw`/`vh` (the mic button uses `min(64cqw, 260px)`).
- App shells use `min-h-full` (with `html, body, #root { height: 100% }`) instead of `min-h-screen`, so they fill both the phone frame and a real phone browser.
- Status bar and home indicator are overlays (`pointer-events: none`); content scrolls underneath with top/bottom padding.

**NumberPad** (parent link screen)
- Digits 1–9, 0, and backspace. Keys ≥ 72 px tall with big digits. Emits digits to the parent; the parent screen owns the 6-box display. Full keyboard support with visible focus rings.

**Step hints**
- One short line under each phone. The active step is highlighted; steps complete as `GET /api/state` changes (onboarded → linked → today's check-in).
