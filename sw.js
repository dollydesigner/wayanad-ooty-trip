/* Keeps the site working without signal. Uses the newest version when online, the saved copy otherwise. */
const NAME = "trip-guide-1", FILES = ["./", "index.html", "style.css", "app.js", "schedule.js", "trip-data.js", "routes.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("trip-guide-") && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), saved = () => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === "navigate" ? c.match("index.html") : undefined));
    try {
      const r = await Promise.race([fetch(e.request, { cache: "no-cache" }), new Promise((_, no) => setTimeout(no, 3500))]);
      if (r.ok) { c.put(u.origin + u.pathname, r.clone()); return r; }
      return (await saved()) || r;
    } catch (x) { return (await saved()) || Response.error(); }
  })());
});
