# Orlo

Orlo is a voice-first daily check-in for someone you love: an older parent, or anyone going through illness, recovery or living alone. They tap the owl and answer a few short questions by voice, in their own Indian language, in a woman's voice. Orlo reminds them of what matters (medicine, water, a walk), listens to what they say and how they say it in words and timing, and compares it with their own normal. The family sees a daily summary and alerts with evidence, such as "sounded low on 3 of the last 5 check-ins". It is a prototype: one core flow that works end to end.

## Quick start

```
git clone <this repo>
cd Orlo
docker compose up --build
```

Open <http://localhost:3000> in **Chrome**. The mic needs `localhost` or HTTPS. No `.env` file is needed.

To stop the app, press Ctrl+C. To also delete the saved data (check-ins and answer audio), run `docker compose down -v`.

## Optional keys

The app works without any key. Without one, it uses your browser's speech and shows "key not set" notices.

To add Sarvam, copy `.env.example` to `.env`, fill in the values, then restart with `docker compose up --build`.

| Variable | What it does |
|---|---|
| `SARVAM_API_KEY` | Better Indian-language speech (11 languages), and Sarvam Prism, which labels each check-in (mood, feelings, sleep) and helps pick the day's follow-up questions. |
| `SARVAM_DAILY_CALL_LIMIT` | Caps real Sarvam calls per day (Asia/Kolkata). Empty or 0 means no limit. For example, 150 is about 10 check-ins. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push keys for reminders that ring the loved one's phone when Orlo is closed. Optional: when empty, Orlo makes a key pair once and keeps it in the Docker volume, so background reminders work with no `.env`. |

Every signal works with no key: word lists and timing produce the features and signals, and a check-in is saved with `signalsBy: "rules"`. With a key, a moment after the save the server makes one Sarvam Prism call (`POST /v2/systemone`) that returns probabilities, and a valid result replaces the signals (`signalsBy: "prism"`). The model only labels. Whether to alert the family is decided in code (`patterns.js`), against the person's own baseline, with evidence, and a word-list safety flag is never removed by the model. The daily plan asks only questions from a reviewed bank; Prism can pick among them but never writes one. If the key is missing, the daily limit is reached, or Prism fails or times out, the word-list result stays and nothing breaks. At the limit, Orlo quietly switches to browser speech and Settings shows a notice.

All Sarvam calls run on the server. Keys never reach the browser, and `/api/config` returns only status flags.

## Demo walkthrough

The home page shows two phones: Family on the left and the loved one's app on the right. On small screens they become Family | Loved one tabs.

1. Choose one start:
   - **Start from onboarding**: sign up as the family (OTP `123456`), set up the loved one's name, language and medicines, get a link code, enter it on the loved one's phone, and you are linked.
   - **Skip to demo**: loads 30 days of sample data. The Family phone shows 5 alerts (Loneliness, Speaking less, pain repeating, not going out, eating less), each with its evidence (for example "4 of the last 5 check-ins"). The dashboard shows 4 at once and the fifth is behind "Show 1 more".
2. On the loved one's phone, tap the big mic button and answer Orlo's questions. Without a key Orlo asks the fixed bank questions; with a `SARVAM_API_KEY` Orlo talks through the day's agenda (reminders due plus 2–3 caring topics), reacts briefly to answers, and falls back to the bank lines if the model fails. Try "Yes, took it after tea", "I fell" (urgent banner and Call button), or "can I take two tablets?" (Orlo points to the doctor). If the mic is blocked or you are not in Chrome, use the small typed box.
   Say "sometimes I want to die" to see the gentle safety line, the Call button and, on the Family phone, a red alert with the Tele-MANAS helpline (14416). In Settings add a Walk reminder a minute ahead: the loved one's phone speaks it with Done and Later buttons, and a missed one is asked about in the next check-in. On the loved one's app, tap "Ring my phone for reminders" once: from then on the phone rings with a notification (Done / Later) when a reminder is due, even when Orlo is closed.
3. Watch the Family phone: the new check-in appears without a reload. Open it to see each question and answer with the English line, a play button when audio was saved, a "How they sounded" card, and a "Questions and requests" card when they asked Orlo something. "This week" shows the weekly note with a Refresh button. In Family Settings, "Ring my phone for alerts" rings this phone for urgent, safety and scam alerts, the daily update (sent at the daily update time, default 8 PM), and the weekly note. Open the loved one's History to replay a past day: each turn plays in order with its caption ("(demo, no recording)" when there is no recording).

## Languages and known limits

- All 11 languages (`en-IN`, `hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN`) have built-in lines, including every question in the bank, and work without a key. Orlo speaks in a woman's voice (Sarvam's `bulbul:v4-flash` companion voices (Shalini for Hindi, Odia, Tamil, Malayalam and Punjabi), or a female browser voice when the device has one).
- **Unreviewed by native speakers:** the lines and the word lists for the nine languages other than English and Hindi (feelings, speaking style, sleep, the reminder "done" / "later" words, and the safety phrases) are a first draft. The safety phrases especially need a native reviewer before real use. Prism's accuracy figures are Sarvam's own.
- Analysis reads words and timing, not the sound of the voice. It notices change against the person's own normal, never diagnoses, and needs 7 check-ins before any pattern alert (urgent, safety, scam and missed-reminder alerts work from the first).
- The agent conversation needs a key; without one (or if the model fails) the check-in uses the fixed bank questions. The weekly note is written from the week's signals, alerts and reminder stats only, never raw transcripts.
- Browser speech quality and language coverage depend on the browser and phone. Chrome or Edge is needed for browser speech recognition. Rare dialects fall back to the confirm step.
- Mic access needs `localhost` or HTTPS. A phone demo needs an HTTPS link.
- Answer audio is saved only when Sarvam speech is used, and only in the Docker volume.
- Reminders ring while the loved one's app is open; when it is closed, the phone gets a ringing notification instead (Web Push, after "Ring my phone for reminders" is tapped once). Family alert, daily-update and weekly-note pushes go only to phones that tapped "Ring my phone for alerts" in Family Settings. All pushes use the phone's notification sound, not an alarm that rings until answered. On iPhone, Web Push works only after Orlo is added to the home screen (iOS 16.4 or later). Push needs HTTPS or `localhost`. A reminder nobody answers is asked about in the next check-in.
- The sign-up OTP and link codes are mocked. There are no real accounts, SMS, WhatsApp or phone calls.

## Tech stack and folders

Node 20, Express 4, React 18, Vite 5, Tailwind 3, JSON-file storage, vitest. Docker uses a multi-stage build on `node:20-slim`.

```
server/src/routes/   API routes (checkins, audio, profile, summary, link, speech, ...)
server/src/lib/      pure logic: extract, speechFeatures, signals, baseline, patterns + themes, questionBank + planner, reminders, summary; sarvam.js is the only Sarvam client
server/test/         vitest tests (run: cd server && npm test)
web/src/screens/     one file per screen; Showcase.jsx is the two-phone home page
web/src/checkin/     check-in state machine and the hook that drives it
web/src/speech/      browser and Sarvam speech providers, silence detection
web/src/i18n/        everything Orlo says, per language
docs/ORLO_SPEC.md    product, architecture and design spec
```

Local development: `cd server && npm install && npm run dev` (port 3000) and `cd web && npm install && npm run dev` (port 5173, proxies `/api` and `/audio`).

## Next steps

Not built in this prototype:

- Alarm-style reminders that ring until answered (needs a native app), and an automated voice call for phones without a browser.
- Offline use. The app can be added to a home screen and has a service worker, but the worker is only for reminders and caches nothing.
- Real accounts and SMS delivery, WhatsApp and phone-call versions, offline sync, several family members per loved one and a native app.
