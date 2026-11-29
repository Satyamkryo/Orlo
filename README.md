# Orlo

Orlo is a voice-first morning check-in for elderly parents. The parent taps one big button and answers a few short questions in their own Indian language. Orlo confirms the important answers, saves the check-in, and shows the family a daily summary and pattern alerts such as "knee pain on 5 of the last 7 days". It is a prototype: one core flow that works end to end.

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
| `SARVAM_API_KEY` | Better Indian-language speech (11 languages), and an LLM that reads the full check-in to understand answers. |
| `SARVAM_DAILY_CALL_LIMIT` | Caps real Sarvam calls per day (Asia/Kolkata). Empty or 0 means no limit. For example, 150 is about 10 check-ins. |

There are no separate `LLM_*` variables. Answer understanding uses the same Sarvam key.

With a key, a check-in is saved at once using built-in word lists. A moment later the server asks the Sarvam LLM to read it, and a valid result replaces the word-list record. The dashboard shows the update on its next 4 s refresh. If the key is missing, the daily limit is reached, or the LLM fails or times out, the word-list record stays and nothing breaks. At the limit, Orlo quietly switches to browser speech and Settings shows a notice.

All Sarvam calls run on the server. Keys never reach the browser, and `/api/config` returns only status flags.

## Demo walkthrough

The home page shows two phones: Family on the left and Parent on the right. On small screens they become Family | Parent tabs.

1. Choose one start:
   - **Start from onboarding**: sign up as the family (OTP `123456`), set up the parent's name, language and medicines, get a link code, enter it on the Parent phone, and you are linked.
   - **Skip to demo**: loads 30 days of sample data. The Family phone shows 4 alerts, each with its evidence (for example "5 of the last 7 check-ins").
2. On the Parent phone, tap the big mic button and answer Orlo's questions. Try "Yes, took it after tea", "I fell" (urgent banner and Call button), or "can I take two tablets?" (Orlo points to the doctor). If the mic is blocked or you are not in Chrome, use the small typed box.
3. Watch the Family phone: the new check-in appears without a reload. Open it to see each question and answer with the English line, and a play button when audio was saved.

## Languages and known limits

- English (`en-IN`) and Hindi (`hi-IN`) have built-in lines and work without a key.
- With a Sarvam key, Orlo also speaks `bn-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `gu-IN`, `pa-IN` and `od-IN`. Its lines are translated and cached.
- Browser speech quality and language coverage depend on the browser and phone. Chrome or Edge is needed for browser speech recognition. Rare dialects fall back to the confirm step.
- Mic access needs `localhost` or HTTPS. A phone demo needs an HTTPS link.
- Answer audio is saved only when Sarvam speech is used, and only in the Docker volume.
- No background reminders (that needs push notifications or a native app).
- The sign-up OTP and link codes are mocked. There are no real accounts, SMS, WhatsApp or phone calls.

## Tech stack and folders

Node 20, Express 4, React 18, Vite 5, Tailwind 3, JSON-file storage, vitest. Docker uses a multi-stage build on `node:20-slim`.

```
server/src/routes/   API routes (checkins, audio, profile, summary, link, speech, ...)
server/src/lib/      pure logic: extract, patterns, summary, link, usage; sarvam.js is the only Sarvam client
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

- Replaying a past day's conversation from Parent History (the list of past days is built).
- A service worker. The manifest and icons are in, so the app can be added to a home screen, but it does not work offline.
- Real accounts and SMS delivery, push reminders, WhatsApp and phone-call versions, offline sync, several children per parent, a weekly summary note, and a native app.
