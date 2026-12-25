/* Keeps the site working without signal. Uses the newest version when online, the saved copy otherwise. */
importScripts("photos.js");
const NAME = "trip-guide-5", PICS = "trip-photos-1", FILES = ["./", "index.html", "style.css", "app.js", "schedule.js", "trip-data.js", "routes.js", "photos.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];
const SMALL = Object.keys(PHOTOS).flatMap(k => PHOTOS[k].map((x, n) => `img/${k}-${n + 1}s.webp`));
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("trip-guide-") && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// Small photos are fetched once the page is running, a few at a time, so they never hold up the plan itself.
self.addEventListener("message", e => { if (e.data === "photos") e.waitUntil((async () => { for (let i = 0; i < SMALL.length; i += 6) await Promise.all(SMALL.slice(i, i + 6).map(u => photo(new Request(u)).catch(() => { }))); })()); });
async function photo(q) {                                          // photos never change, so the saved copy comes first
  const c = await caches.open(PICS), s = await c.match(q.url); if (s) return s;
  const r = await fetch(q); if (r.ok) await c.put(q.url, r.clone()); return r;
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (/\/img\/[\w-]+\.webp$/.test(u.pathname)) { e.respondWith(photo(e.request).catch(() => Response.error())); return; }
  e.respondWith((async () => {
    const c = await caches.open(NAME), saved = () => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === "navigate" ? c.match("index.html") : undefined));
    try {
      const r = await Promise.race([fetch(e.request, { cache: "no-cache" }), new Promise((_, no) => setTimeout(no, 3500))]);
      if (r.ok) { c.put(u.origin + u.pathname, r.clone()); return r; }
      return (await saved()) || r;
    } catch (x) { return (await saved()) || Response.error(); }
  })());
});
