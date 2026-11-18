// Service Worker：一律網路優先，離線時才回退快取。
// 殼層若用快取優先，部署新版後舊 CSS / app.js 會和新模組混用，造成版面錯亂。
const CACHE = 'ncp-v5';
const SHELL = [
  './',
  './index.html',
  './css/styles.css',
  './css/glossary.css',
  './icon.svg',
  './manifest.webmanifest',
  './js/app.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    // no-cache：每次向伺服器確認（未變更時只回 304），避免瀏覽器 HTTP 快取給舊檔
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
