// オフラインでも アプリが 開けるようにする（ネットが あれば 最新を 取りに行き、なければ 保存しておいた ものを 使う）
const CACHE = "baseball-quest-app-v1";
const APP = ["./", "./index.html", "./icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return; // 記録の やりとりは キャッシュしない
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  if (isFont) {
    // フォントは 一度 取れたら それを 使う
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; })));
    return;
  }
  // アプリ本体: まず ネットから（3秒で あきらめる）、だめなら 保存ずみ
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await Promise.race([fetch(e.request), new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), 3000))]);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || (await c.match("./index.html")) || Response.error();
    }
  })());
});
