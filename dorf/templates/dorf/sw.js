{# Keeps visited pages available without a connection. Always asks the network first. #}const CACHE = "lichterdorf-1";
const HOME = "{{ request.get_full_path }}".replace(/sw\.js$/, "");

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin + HOME)) return;
  if (request.headers.has("range")) return; // recordings are streamed, the browser does that best
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error()),
  );
});
