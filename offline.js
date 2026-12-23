self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(assets);
    })()
  )
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('filefold-') && key !== version) await caches.delete(key);
      await self.clients.claim();
    })()
  )
);
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.open(version)).match('/')));
  } else if (assets.includes(new URL(request.url).pathname)) {
    event.respondWith(
      caches
        .open(version)
        .then(
          async (cache) =>
            (await cache.match(new URL(request.url).pathname, { ignoreVary: true })) ||
            fetch(request)
        )
    );
  }
});
