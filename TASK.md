# TASK.md — Orlo build tracker

One feature at a time. Milestones follow AGENTS.md §7 (spec wins for what, AGENTS.md wins for how).

## Milestone 1: skeleton that runs in Docker
- [x] 1. Repo scaffold: server/, web/, Dockerfile, docker-compose.yml, .env.example, .gitignore, .dockerignore
- [x] 2. Express app: /api/health, /api/config, static public/, SPA fallback
- [x] 3. Vite + React + Tailwind (design tokens) + Home screen (2 buttons)
- [x] 4. `docker compose up --build` → Home on localhost:3000 — COMMIT

## Milestone 2: data and family side
- [x] 5. store.js (atomic writes, queue) + seed.js (fixed 30-day story, spec 2.12)
- [x] 6. summary.js + patterns.js + tests (seed → 4 alerts)
- [x] 7. /api/profile, /api/checkins, /api/summary
- [x] 8. Family Dashboard (TodayCard, AlertCards, DayStrip, recent), Day detail, Settings — COMMIT

## Milestone 2.5: showcase + onboarding + first Talk flow
- [x] 9. store.js: empty first-start + migration; seed.js via demo/load only; buildEmptyDb
- [x] 10. State + linking APIs (state, family signup/verify, link code/claim, demo load/reset); PUT /api/profile sets onboarded; event bus + 4 s polling
- [x] 11. lines.js (en-IN + hi-IN) + /api/script; machine.js; extract.js + lexicon.js + tests; POST /api/checkins
- [x] 12. Browser speech provider + chime; Talk screen (Mic/Caption/YesNo/UrgentBanner/typed); Parent Link pad + consent
- [x] 13. Showcase page (PhoneFrame ×2, MemoryRouter, tabs, step hints) + onboarding screens — COMMIT (pending Docker walk)

## Milestone 3: voice hardening
- [x] 14. Sarvam provider with MediaRecorder + vad.js; fallback to browser on error
- [x] 15. Audio upload per turn + playback in Day detail
- [ ] 16. P1 (only if all above done): Parent History, Settings reset-demo button, PWA manifest

## Milestone 4: Sarvam cap and polish
- [x] 17a. Daily cap core: usage.js counter, sarvam.js (STT/TTS/translate + caches), /api/stt, /api/tts, /api/script, config sarvamReason/sarvamUsage, LIMIT_REACHED — 75 tests pass
- [ ] 17b. Settings limit notice (web) — done in 2.5 screens, verify in walk
- [ ] 18. README + final clean-clone Docker test — COMMIT

## Log
- 2026-11-28: Milestone 1 done. Express (health/config/static+SPA) + Vite/React/Tailwind tokens + Home (2 buttons). Verified: `npm run build` ok, local server health/config/Home/SPA ok, `docker compose build` ok, image run on :3124 returns health/config/Home. Note: `docker compose up` host port 3000 is occupied in this dev env by main-ingress; on fresh clone it binds 3000:3000 per compose file.
- 2026-11-28: Step 5 done. store.js (write queue, atomic tmp+rename, DATA_DIR, [store] logs) + seed.js (mulberry32 fixed seed, 30 days ending yesterday, pain 5/7+2 early, wentOut false last 7, atePoor 3/7, reply 35-45 then 12-16, BP miss day 15, Sugar always yes, inline summary to be extracted in step 6). Verified with temp DATA_DIR script. index.js seeds on startup.
- 2026-11-28: Step 6 done. summary.js (pure buildSummary, reused by seed), patterns.js (pure: kolkata day/minutes, medsTaken, 7 rules, urgent>warning>info sort, series last 30). Tests: 31 passed (summary 4, seed 2, patterns 25 incl. seed→exactly [pain, outing, eating, replies] at 09:00 with 5/7, 7/7, 3/7 evidence).
- 2026-11-28: Step 7 done. Routes: GET/PUT /api/profile (validates names non-empty, 11 langs, HH:MM times, med ids unique; bare Profile in/out), GET /api/checkins?limit= (newest first, 400 on bad limit), GET /api/checkins/:id (404 NOT_FOUND), GET /api/summary (today+alerts+30-day series). Errors use {error:{code,message}}. Tests: 37 passed (new api.test.js 6: profile round-trip + 4 validation rejects, list/limit/detail/404, summary shape + 4 seeded alerts). Docker rebuild + run verified: profile/checkins/summary all serve seed data (missed_checkin correctly appears later in day).
- 2026-11-28: Step 8 done, Milestone 2 committed. Web: api.js helpers (ApiError), lib/format.js, components (Notice, AlertCard with evidence line, TodayCard with med/meal/outing/pain chips + empty state, DayStrip 30 squares + legend + pain dots linking to day detail, DayRow, TurnBubble with conditional English line + audio slot), screens (FamilyDashboard: title How {Maa} is doing, key notice, Demo badge, alerts/recent/DayStrip, Simulate button; FamilyDay: turns Q/A; FamilySettings: full profile+medicines editor, server errors shown). Routes /family, /family/day/:id, /family/settings. Verified: vite build ok, npm test 37 pass, docker rebuild + all SPA routes serve, bundle contains dashboard copy.
- 2026-11-28: Steps 9-13 done (Milestone 2.5 + Feature 1 + Feature 2 server). Docs: spec (showcase P0, mock OTP/link in scope, empty first-start, no auto-seed, demo/load+reset, cap + sarvamReason/Usage, 2.17 showcase rendering, 3.11/3.12 copy+components) + AGENTS.md (hard rule 1→showcase, config flags, map, 2.5/3/4 build steps, new DoD, README walkthrough, scope). Server: empty state+migration, state/family/link/demo APIs, link pure tests, lexicon+extract+tests, POST /api/checkins, lines.js, usage.js+sarvam.js+stt/tts/script+LIMIT_REACHED+config reason, multer added. Tests: 75 pass. Web: PhoneFrame, Showcase (MemoryRouters, tabs, step hints, events+4s polling), onboarding (Welcome/Signup/Verify/Setup/Link), ParentLink pad+consent, Talk (machine+useCheckin+browser speech+typed), flat route lists (fixed Router-in-Router crash + nested-Routes blank). Verified: browser walk signup→123456→setup→code→pad→linked→typed talk→confirm→save→dashboard live update; skip-to-demo 4 alerts; tabs; day detail; settings; fresh docker build, empty state, zero console errors on final image.
- 2026-11-28: Step 14 done. Web Sarvam provider (speech/sarvam.js: MediaRecorder opus to POST /api/stt with transcript+englishTranscript, /api/tts to Audio playback; vad.js RMS monitor 3s-quiet/8s-no-speech/60s-max; silence never posted) + picker via /api/config + silent fallback to browser (TTS reject or provider-error; no-mic goes typed). Browser speak now lang-aware. Machine carries englishTranscript to POST. Verified on fresh image with dummy key: config ok, sarvam selected, tts 502, [talk] fallback warning, full typed talk with 2 med confirms, saved speechProvider=sarvam with correct summary. 75 server tests + vite build clean. MediaRecorder STT path needs a real mic (not available here).
- 2026-11-28: Lady voice: Sarvam TTS now sends speaker=ishita (Bulbul v3 top-rated female voice, all 11 langs per current Sarvam docs; matches feminine Hindi lines). Stub test asserts the param; browser fallback prefers female-named voices. Spec 2.9 updated. Stale male-voice TTS cache cleared so clips regenerate. Live ear-check pending: sandbox egress to api.sarvam.ai is down right now (container+host both timeout; key itself proven working by 11 earlier calls). Fallback keeps talks working meanwhile.
- 2026-11-29: Step 15 done. Sarvam provider returns the recorded WebM clip with each heard answer; useCheckin keeps clips (listen phase only, matched to turns by transcript) and, after POST /api/checkins succeeds, uploads them in the background to POST /api/checkins/:id/audio/:turn (failures only warn; check-in already saved). Server: lib/audioFiles.js (safe id + integer turn -> $DATA_DIR/audio/<id>/<turn>.webm, WebM mime + EBML header check, 5 MB cap), routes/audio.js (NOT_FOUND unknown check-in/turn, BAD_REQUEST non-audio/oversized, sets turns[i].audioUrl), GET /audio/:id/:turn, demo load/reset clear the clips. Audio lives in the data volume so docker compose down -v removes it. TurnBubble shows a Play/Stop button only when audioUrl exists. 150 server tests pass (new audio.test.js 14), vite build ok. Real-mic playback with a key not tried here.
- 2026-11-29: Step 17b verified, no code changes needed. Ran an isolated server on :3200 (temp DATA_DIR, dummy key, SARVAM_DAILY_CALL_LIMIT=3, usage.json at 3/3) so the dev servers on 3000/5173 and .env (limit still empty) were untouched. /api/config -> sarvamEnabled false, sarvamReason limit_reached, sarvamUsage 3/3; /api/tts and /api/stt -> 503 LIMIT_REACHED. Family Settings shows 'Daily Sarvam limit reached. Using browser speech until tomorrow.' with zero console errors. Mid-check-in (config mocked to ok, server at the cap): TTS 503 -> '[talk] sarvam failed, falling back' warning, greeting + medicine question continued on browser speech, no error on screen. Only console 'error' is Chrome's own network line for that one 503. No key: reason key_not_set, Settings shows 'Sarvam key not set...' not the limit notice, /api/tts -> KEY_NOT_SET. Not covered: counting 3 real Sarvam calls (no network to Sarvam; counting is covered by usage/sarvam tests).
