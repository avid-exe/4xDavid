const CACHE = 'david-__BUILD__';
const pages = __PAGES__;
const core = [...pages, '/designs.json','/css/styles.css','/css/personal.css','/css/mars.css',
  '/js/app.js','/js/theme.js','/js/sky.js','/js/card-field.js','/js/shortcuts.js','/js/mars.js',
  '/fonts/inter-latin.woff2','/media/stickers/mars.svg','/media/about/superman.jpg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(core)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('david-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      request.headers.has('range') || url.search && request.mode !== 'navigate') return;
  const key = url.pathname;
  if (!core.includes(key) && !/^\/(preview|icons|fonts|vendor|media\/stickers)\//.test(key)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && !url.search && !response.redirected) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}));
      }
      return response;
    } catch {
      return (await caches.match(key, {cacheName:CACHE})) || Response.error();
    }
  })());
});
