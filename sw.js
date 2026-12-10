// Cache-first so the app opens with no signal; refreshes the cache in the background when online.
const CACHE = "mmf2026-de09c4af69";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Pages: try the network first (so updates show straight away), but give up after 2.5 s and use the saved copy,
// so it still opens instantly with bad signal or none. Other files: saved copy first, refreshed in the background.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(caches.open(CACHE).then(async c => {
      const net = fetch(e.request, { cache: "no-store" }).then(r => { if (r.ok) c.put("index.html", r.clone()); return r; });
      const timeout = new Promise(res => setTimeout(res, 2500));
      const r = await Promise.race([net.catch(() => null), timeout]);
      return r || (await c.match("index.html")) || (await net.catch(() => null)) || new Response("Offline", { status: 503 });
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(url.pathname.endsWith("/") ? "./" : e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || new Response("Offline", { status: 503 });
  }));
});
