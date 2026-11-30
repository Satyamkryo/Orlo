export class ApiError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

async function apiFetch(path, options) {
  const res = await fetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(body?.error?.code || "PROVIDER_ERROR", body?.error?.message || "Request failed.");
  }
  return body;
}

export async function getConfig() {
  return apiFetch("/api/config");
}

// Today's question plan. Gives up after 1.5 s so a slow server never delays a check-in:
// the caller then uses the built-in plan.
export async function getPlan(timeoutMs = 1500) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await apiFetch("/api/plan", { signal: ctl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Reminders that are due right now (GET /api/reminders/due) and the answer to one (spec 2.22).
// The agent conversation (spec 2.23). getAgentPlan runs while Orli says hello
// (the server budgets 2.5 s); getAgentTurn runs after each answer (2 s).
// Either may return the safe fallback: the check-in then uses bank lines.
export async function getAgentPlan(timeoutMs = 4000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await apiFetch("/api/agent/plan", { method: "POST", signal: ctl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function getAgentTurn(input, timeoutMs = 3000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await apiFetch("/api/agent/turn", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: ctl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// Reminders that are due right now (GET /api/reminders/due) and the answer to one (spec 2.22).
export async function getDueReminders() {
  return apiFetch("/api/reminders/due");
}

export async function ackReminder(id, { date, time, status, via }) {
  return apiFetch(`/api/reminders/${encodeURIComponent(id)}/ack`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ date, time, status, via }),
  });
}

export async function getReminderDay(date) {
  return apiFetch(`/api/reminders/day?date=${encodeURIComponent(date)}`);
}

// Rebuilds one reminder's questions now (family Settings "Refresh", spec 2.25).
export async function refreshReminderQuestions(id) {
  return apiFetch(`/api/reminders/${encodeURIComponent(id)}/questions`, { method: "POST" });
}

// Background reminders (Web Push, spec 1.17 R7).
export async function getPushKey() {
  return apiFetch("/api/push/key");
}

export async function getPushStatus() {
  return apiFetch("/api/push/status");
}

export async function savePushSubscription(body) {
  return apiFetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function testPush(role) {
  return apiFetch("/api/push/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(role ? { role } : {}),
  });
}

// The weekly note (Prompt 3, spec 1.18 R8). Null when there is none yet or the
// route is not there: the family push then skips quietly.
export async function getWeekly(refresh = false) {
  try {
    return await apiFetch(refresh ? "/api/weekly?refresh=1" : "/api/weekly");
  } catch {
    return null;
  }
}

export async function getProfile() {
  return apiFetch("/api/profile");
}

export async function updateProfile(profile) {
  return apiFetch("/api/profile", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(profile),
  });
}

export async function getCheckins(limit = 30) {
  const data = await apiFetch(`/api/checkins?limit=${limit}`);
  return data.checkins;
}

export async function getCheckin(id) {
  const data = await apiFetch(`/api/checkins/${encodeURIComponent(id)}`);
  return data.checkin;
}

export async function getSummary() {
  return apiFetch("/api/summary");
}

export async function getState() {
  return apiFetch("/api/state");
}

export async function familySignup(phone) {
  return apiFetch("/api/family/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone }),
  });
}

export async function familyVerify(phone, otp) {
  return apiFetch("/api/family/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, otp }),
  });
}

export async function createLinkCode() {
  return apiFetch("/api/link/code", { method: "POST" });
}

export async function claimLinkCode(code) {
  return apiFetch("/api/link/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code }),
  });
}

export async function demoLoad() {
  return apiFetch("/api/demo/load", { method: "POST" });
}

export async function demoReset() {
  return apiFetch("/api/demo/reset", { method: "POST" });
}

export async function saveCheckin(input) {
  return apiFetch("/api/checkins", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

// Replaces the answers of a check-in saved earlier (urgent save, then finish).
export async function updateCheckin(id, input) {
  return apiFetch(`/api/checkins/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

// Optional clip for one answer. Callers treat any failure as "no audio".
export async function uploadTurnAudio(checkinId, turn, blob) {
  const form = new FormData();
  form.append("audio", blob, "audio.webm");
  return apiFetch(`/api/checkins/${encodeURIComponent(checkinId)}/audio/${turn}`, {
    method: "POST",
    body: form,
  });
}

export async function getScript(lang) {
  return apiFetch(`/api/script?lang=${encodeURIComponent(lang)}`);
}
