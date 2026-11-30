// Orlo service worker: background reminders only (spec 1.17 R7).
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
  const actions = data.test
    ? []
    : [{ action: "done", title: data.done || "Done" }, ...(data.canSnooze ? [{ action: "later", title: data.later || "Later" }] : [])];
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
  const open = all.find((c) => new URL(c.url).pathname.startsWith("/parent")) || all[0];
  if (open) {
    await open.focus();
    return;
  }
  await self.clients.openWindow(url || "/parent");
}

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  if (event.action === "done") event.waitUntil(ack(data, "done"));
  else if (event.action === "later") event.waitUntil(ack(data, "later"));
  // Tapping the notification itself opens Orlo, where Orli says the reminder.
  else event.waitUntil(openApp(data.url));
});
