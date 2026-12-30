// Service Worker v40 — Siêu tốc độ mở App Mobile 06/TD (Stale-While-Revalidate + Precache full assets)
const CACHE_NAME = "nhcsxh-06td-cn-dien-bien-v40";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./tailwind-06td.css",
  "./online-sync.js",
  "./navigation-recovery.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(CORE_ASSETS).catch(() => {})
    )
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
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Không cache API Apps Script / Google Drive để dữ liệu tích nhận luôn trực tuyến 100%
  if (url.hostname.includes("script.google.com") || url.hostname.includes("googleusercontent.com")) {
    return;
  }

  // Với index.html, manifest.json và icons: trả NGAY TỨC THÌ từ cache (<100ms), đồng thời tải ngầm bản mới để cập nhật
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req).then((res) => {
            if (res && res.status === 200) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          }).catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
  }
});
