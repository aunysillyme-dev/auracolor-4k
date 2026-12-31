// The HTML contains the editor, styles and sample. Never cache photos or API responses.
const name='auracolor-shell-SHELL_VERSION'
const root=new URL('/',self.location.origin).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name)
  await cache.add(new Request(root,{cache:'reload'}))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith('auracolor-shell-') && k!==name)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const request=event.request
  const url=new URL(request.url)
  if(request.method!=='GET' || url.origin!==self.location.origin || url.pathname!=='/')return
  event.respondWith((async()=>{
    try {
      const online=await fetch(request)
      if(online.ok || online.status<500)return online
    } catch {}
    return (await (await caches.open(name)).match(root)) || Response.error()
  })())
})
