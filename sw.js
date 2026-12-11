const CACHE_NAME = "nhcsxh-06td-pwa-v43-fast";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./tailwind-06td.css",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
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
  const url = event.request.url || "";
  // Always bypass cache for Google Apps Script Cloud Sync, explicit .gs fetch, and non-GET requests
  if (
    event.request.method !== "GET" ||
    url.includes("script.google.com") ||
    url.includes("script.googleusercontent.com") ||
    url.includes(".gs")
  ) {
    return;
  }

  // Stale-While-Revalidate for app shell & static assets -> instant load from cache, background refresh
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.match(event.request, { ignoreSearch: true }).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((resp) => {
            if (resp && resp.status === 200) {
              cache.put(event.request, resp.clone()).catch(() => {});
            }
            return resp;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkFetch);
          return cached;
        }
        return networkFetch.then((resp) => resp || cache.match("./index.html"));
      });
    })
  );
});
