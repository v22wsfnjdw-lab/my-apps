// ネットがないときも開けるように、アプリの中身を端末に取っておく
const C='cassette-app-16',FILES=['./','index.html','shrink.js','lame-worker.js','lame.min.js','vad-worker.js','vad.bin','finger-worker.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const k=await caches.keys();await Promise.all(k.filter(n=>n.startsWith('cassette-app-')&&n!==C).map(n=>caches.delete(n)));await self.clients.claim();
  // 版1〜3の画面は自分で切りかわれないので、ここから開き直す
  if(k.some(n=>/^cassette-app-[123]$/.test(n)))for(const w of await self.clients.matchAll({type:'window'}))w.navigate(w.url).catch(()=>{})})()));
const keep=(q,r)=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(q,x))}return r};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  // 文字の形（フォント）は一度読んだら端末のものを使う
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return e.respondWith(caches.match(q).then(h=>h||fetch(q).then(r=>keep(q,r))));
  if(u.origin!==location.origin)return;
  // 新しい版があればそれを、つながらない・遅いときは端末のものを使う
  e.respondWith((async()=>{const old=await caches.match(q,{ignoreSearch:true}),net=fetch(q.mode==='navigate'?q.url:q,{cache:'no-cache'}).then(r=>keep(q,r));if(!old)return net;net.catch(()=>{});
    return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),3000))])})())});
