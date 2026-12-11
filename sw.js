// Service Worker v3.2 — Network-First App Shell (Prevents stale cached CSS/JS on iOS Home-Screen PWA while keeping 100% offline fallback!)
const CACHE_NAME = "swiftfx-shell-v3.2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=3.2",
  "./currencies.js?v=3.2",
  "./global-countries.js?v=3.2",
  "./engine.js?v=3.2",
  "./preloaded-catalog.js?v=3.2",
  "./deal-engine.js?v=3.2",
  "./valuechain-engine.js?v=3.2",
  "./app.js?v=3.2",
  "./deal-ui.js?v=3.2",
  "./valuechain-ui.js?v=3.2",
  "./manifest.json?v=3.2",
  "./icons/apple-touch-icon.png?v=3.2",
  "./icons/icon-192.png?v=3.2",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never intercept live FX API requests or /sync/ OTA catalog endpoints
  if (url.origin !== self.location.origin || url.pathname.includes("/sync/")) {
    return;
  }

  if (event.request.method !== "GET") {
    return;
  }

  // Network-first with fast 3.5s fallback to offline cache so users ALWAYS see the newest HD UI immediately when online!
  event.respondWith(
    new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        caches.match(event.request, { ignoreSearch: false }).then((cached) => {
          if (!settled && cached) {
            settled = true;
            resolve(cached);
          }
        });
      }, 3500);

      fetch(event.request, { cache: "no-cache" })
        .then((networkResp) => {
          clearTimeout(timer);
          if (networkResp && networkResp.status === 200) {
            const clone = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          if (!settled) {
            settled = true;
            resolve(networkResp);
          }
        })
        .catch(() => {
          clearTimeout(timer);
          if (settled) return;
          settled = true;
          caches
            .match(event.request, { ignoreSearch: false })
            .then((exact) => exact || caches.match(event.request, { ignoreSearch: true }))
            .then((fallback) => resolve(fallback));
        });
    })
  );
});
