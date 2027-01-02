// These two arrays are generated from the reviewed public asset list.
// No arbitrary URL, API call, user media or project response can enter this cache.
const shell = new Set(SHELL_PATHS)
const optional = new Set(MODEL_PATHS)
const models = 'auracolor-public-scene-v1'
const version = 'auracolor-shell-STUDIO_VERSION'
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version)
  await cache.addAll([...shell].map(path => new Request(path, {cache:'reload', credentials:'omit'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('auracolor-shell-') && key !== version) await caches.delete(key)
  }
  // Keep user-requested, digest-addressed model parts across shell upgrades.
  if (await caches.has(models)) {
    const cache = await caches.open(models)
    for (const req of await cache.keys()) if (!optional.has(new URL(req.url).pathname)) await cache.delete(req)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch', event => {
  const {request} = event
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  const path = url.pathname
  if (url.origin !== self.location.origin || (!shell.has(path) && !optional.has(path))) return
  event.respondWith((async () => {
    // Serve HTML and its dependencies from the same installed release.
    const cache = await caches.open(optional.has(path) ? models : version)
    const cached = await cache.match(path)
    if (cached) return cached
    const response = await fetch(request)
    if (optional.has(path) && response.ok && !response.redirected && !url.search) {
      try { await cache.put(path, response.clone()) } catch (error) { console.warn(error) }
    }
    return response
  })())
})
