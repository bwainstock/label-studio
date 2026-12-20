const SHELL_CACHE = "label-studio-shell-v1";
const MATERIAL_CACHE = "label-studio-materials-v1";
const RUNTIME_CACHE = "label-studio-runtime-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((names) =>
        Promise.all(
          names
            .filter(
              (name) =>
                name.startsWith("label-studio-") &&
                ![SHELL_CACHE, MATERIAL_CACHE, RUNTIME_CACHE].includes(name),
            )
            .map((name) => caches.delete(name)),
        ),
      ),
    ]),
  );
});

async function cacheResponse(cacheName, request, response) {
  if (response.ok && response.type === "basic") {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;

  const response = await fetch(request);
  return cacheResponse(cacheName, request, response);
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    return cacheResponse(cacheName, request, response);
  } catch (error) {
    const cached = await caches.match(request, { ignoreVary: true });
    if (cached) return cached;

    if (request.mode === "navigate") {
      const shell = await caches.match("/", { ignoreVary: true });
      if (shell) return shell;
    }

    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    request.mode === "navigate" ||
    url.pathname === "/index.html" ||
    url.pathname === "/service-worker.js"
  ) {
    event.respondWith(networkFirst(request, SHELL_CACHE));
    return;
  }

  if (url.pathname === "/nelko-materials/catalog.json") {
    event.respondWith(networkFirst(request, MATERIAL_CACHE));
    return;
  }

  if (url.pathname.startsWith("/nelko-materials/")) {
    event.respondWith(cacheFirst(request, MATERIAL_CACHE));
    return;
  }

  if (url.pathname.startsWith("/sticker-packs/")) {
    event.respondWith(cacheFirst(request, MATERIAL_CACHE));
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  event.respondWith(cacheFirst(request, RUNTIME_CACHE));
});
