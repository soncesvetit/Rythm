// Only public shell resources are cached. All API calls go straight to the server.
const cacheName='rythm-shell-v2'
const shell=['/','/app.js','/sync.js','/icon-192.png','/icon-512.png','/manifest.webmanifest','/unbounded-latin.woff2','/unbounded-cyrillic.woff2']
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('rythm-shell-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==self.location.origin||!shell.includes(url.pathname))return
 e.respondWith((async()=>{
  try{
   const response=await fetch(e.request)
   if(response.status<500)return response
  }catch{}
  return (await caches.match(url.pathname,{cacheName}))||Response.error()
 })())
})