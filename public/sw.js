const cacheName = "caderno-offline-v7";
const files = ["/offline.html", "/offline.js", "/workspace.js", "/manifest.webmanifest", "/caderno-192.png", "/caderno-512.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name =>
    name.startsWith("caderno-offline-") && name !== cacheName).map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (files.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName }).then(hit => hit || fetch(req)));
  } else if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html", { cacheName })));
  }
});
self.addEventListener("push", event => {
  const body = event.data?.json()?.body || "Confira sua agenda.";
  event.waitUntil(self.registration.showNotification("Caderno.", { body, icon:"/caderno-192.png" }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/hoje"));
});
