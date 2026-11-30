// Orlo service worker: background reminders and family alerts (spec 1.17 R7, 2.24).
// No caching and no fetch handler, so the app itself always loads fresh.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  // Done/Later only for loved-one reminders (they carry a reminderId).
  // Family alerts (urgent, daily, weekly) and tests have no actions: tap to open.
  const actions =
    data.reminderId && !data.test
      ? [{ action: "done", title: data.done || "Done" }, ...(data.canSnooze ? [{ action: "later", title: data.later || "Later" }] : [])]
      : [];
  event.waitUntil(
    self.registration.showNotification(data.title || "Orlo", {
      body: data.body || "",
      tag: data.tag || "orlo",
      renotify: true,
      requireInteraction: true,
      vibrate: [400, 200, 400, 200, 800],
      icon: "/icon-192.png",
      badge: "/favicon-32.png",
      actions,
      data,
    })
  );
});

async function ack(data, status) {
  if (!data || !data.reminderId || data.test) return;
  try {
    await fetch(`/api/reminders/${encodeURIComponent(data.reminderId)}/ack`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ date: data.date, time: data.time, status, via: "notification" }),
    });
  } catch {
    // The in-app prompt and the next check-in still ask.
  }
}

async function openApp(url) {
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const want = String(url || "/parent");
  const base = want.startsWith("/family") ? "/family" : "/parent";
  const open = all.find((c) => {
    try {
      return new URL(c.url).pathname.startsWith(base);
    } catch {
      return false;
    }
  }) || all[0];
  if (open) {
    try {
      await open.navigate(want);
    } catch {
      // Older browsers: just focus.
    }
    await open.focus();
    return;
  }
  await self.clients.openWindow(want);
}

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  if (event.action === "done") event.waitUntil(ack(data, "done"));
  else if (event.action === "later") event.waitUntil(ack(data, "later"));
  // Tapping the notification itself opens Orlo: the family app for family
  // alerts (url "/family"), the loved one's app for reminders.
  else event.waitUntil(openApp(data.url));
});
