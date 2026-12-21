// Bíblia 90 · funciona sem internet: guarda o app e os textos depois do primeiro uso
const V="b90-app-v103", SHELL=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener("install",e=>{ e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener("activate",e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("b90-app-")&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener("fetch",e=>{ const r=e.request, u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin) return;
  if(u.pathname.includes("/tts/")) return; // a voz offline o próprio app guarda
  if(r.mode==="navigate"||u.pathname.endsWith("/index.html")){ // app: tenta a versão nova, senão usa a guardada
    e.respondWith(fetch(r).then(res=>{ const cp=res.clone(); caches.open(V).then(c=>c.put("index.html",cp)); return res; }).catch(()=>caches.match("index.html"))); return; }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(V).then(c=>c.put(r,cp)); } return res; })));
});
