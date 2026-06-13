const CACHE_NAME = "sero-static-cache-v2";
const ASSETS_TO_CACHE = [
  "/",
  "/login",
  "/dashboard",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  // Network first, falling back to cache
  const url = new URL(e.request.url);
  
  # For REST api calls, try fetching online first, do not cache
  if (url.pathname.startsWith("/api/")) {
    e.respondWith(
      fetch(e.request).catch(() => {
        // Return mock offline payloads if APIs fail
        return new Response(
          JSON.stringify({ offline: true, message: "Operating in offline cached mode. Updates queued." }),
          { headers: { "Content-Type": "application/json" } }
        );
      })
    );
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((response) => {
        // Cache new successful static requests
        if (e.request.method === "GET" && response.status === 200) {
          const resClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(e.request, resClone);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(e.request);
      })
  );
});
