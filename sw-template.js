// Offline support. The build (vite.config.js) fills in the version and the file list below.
// Saved data (localStorage / IndexedDB) is never touched here.
const PREFIX = 'nargis-mess-calc-'
const CACHE = PREFIX + '__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  // No skipWaiting here: the page asks the person before switching to a new version.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    const home = new URL('index.html', self.registration.scope).href
    event.respondWith(caches.match(home).then((cached) => cached || fetch(request)))
    return
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        })
    )
  )
})
