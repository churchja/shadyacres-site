// Saves the whole app on the phone. A new VERSION replaces everything on the next visit with internet.
const NAME='stops-9bc4a151d0';
const FILES=['index.html','voices-1.bin','voices-2.bin','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('stops-')&&x!==NAME).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin) return;
  const want=e.request.mode==='navigate'?'index.html':e.request;
  e.respondWith(caches.open(NAME).then(c=>c.match(want,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
