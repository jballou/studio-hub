// Shows desktop notifications sent by the Hub and opens the right page when one is clicked. It does no caching.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { body: e.data ? e.data.text() : "" }; }
  // Tells any open Hub page what happened, so the admin test button can say whether the banner reached this browser.
  const tell = async (msg) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg); };
  e.waitUntil(self.registration.showNotification(m.title || "Creative Hub", {
    body: m.body || "",
    tag: m.tag || undefined,
    renotify: !!m.tag,
    icon: "/brand/monkey-192.png",
    badge: "/brand/monkey-192.png",
    data: { url: m.url || "/" },
  }).then(() => tell({ type: "hub-push-shown", tag: m.tag }), (err) => tell({ type: "hub-push-error", tag: m.tag, message: String(err && err.message || err) })));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin && "focus" in c) { await c.focus(); if ("navigate" in c) await c.navigate(url).catch(() => {}); return; }
    }
    await self.clients.openWindow(url);
  })());
});
