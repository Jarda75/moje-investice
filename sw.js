// Static public shell only. Never cache API requests or personal portfolio.
const CACHE='moje-investice-shell-v017j-performance1';
const ROOT=new URL('./',self.registration.scope).href;
const INDEX=new URL('./index.html',ROOT).href;
const ASSETS=['./','./index.html','./app.js','./style.css','./app.js?v=017j','./style.css?v=017g','./manifest.webmanifest','./ikona.svg','./icon-192.png','./icon-512.png'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('moje-investice-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url), root=new URL(ROOT);
 const navigation=e.request.mode==='navigate'&&url.origin===root.origin&&(url.pathname===root.pathname||url.pathname===new URL(INDEX).pathname);
 if(!navigation&&!ASSETS.includes(url.href))return;
 e.respondWith(fetch(e.request,{cache:'no-store'}).catch(async()=>{
  const cache=await caches.open(CACHE);
  return (await cache.match(navigation?INDEX:e.request))||Response.error();
 }));
});
