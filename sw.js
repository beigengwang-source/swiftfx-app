// Service Worker for Offline App Shell + Live Network FX & Cloud OTA Encrypted Catalog Passthrough
const CACHE_NAME = "swiftfx-shell-v3.0";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./currencies.js",
  "./engine.js",
  "./preloaded-catalog.js",
  "./deal-engine.js",
  "./valuechain-engine.js",
  "./app.js",
  "./deal-ui.js",
  "./valuechain-ui.js",
  "./manifest.json",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never cache live FX API requests or /sync/ OTA catalog endpoints in Service Worker — always hit live network!
  if (url.origin !== self.location.origin || url.pathname.includes("/sync/")) {
    return;
  }

  // Stale-while-revalidate for static app shell so offline opens in <50ms while auto-updating UI code when online
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkResp) => {
          if (networkResp && networkResp.status === 200 && event.request.method === "GET") {
            const clone = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResp;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
