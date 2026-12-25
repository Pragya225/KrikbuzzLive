const CACHE = "krikbuzz-v1";
const SCORECARD = "/api/matches/demo";

// save the app shell, including the built files that index.html points to
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch("/");
      const html = await page.clone().text();
      await cache.put("/", page);
      await cache.addAll(
        [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n !== CACHE).map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

// try the network first and keep a copy; use the copy when offline
async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(key);
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, "/"));
  } else if (url.pathname === SCORECARD) {
    event.respondWith(networkFirst(request, SCORECARD));
  } else if (!url.pathname.startsWith("/api")) {
    // built files have unique names, so a saved copy is always correct
    event.respondWith(
      caches.match(request).then((saved) => saved || fetch(request)),
    );
  }
});
