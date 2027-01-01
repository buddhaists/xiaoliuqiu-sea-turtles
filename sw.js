// 離線快取。修改網站檔案後，請把 VERSION 加一，使用者才會取得新版。
const VERSION = 'liuqiu-v2';
const FILES = ['./', 'index.html', 'manifest.json', 'css/style.css', 'assets/geo/terrain.bin', 'assets/geo/map.json',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/OrbitControls.js', 'vendor/BufferGeometryUtils.js', 'vendor/gsap.min.js', 'vendor/Tone.js',
  'js/main.js', 'js/ui.js', 'js/state.js', 'js/camera.js', 'js/audio.js', 'js/narrator.js', 'js/scenarios.js', 'js/data/content.js',
  'js/world/shared.js', 'js/world/terrain.js', 'js/world/ocean.js', 'js/world/turtle.js', 'js/world/life.js', 'js/world/landmarks.js', 'js/world/people.js', 'js/world/boats.js', 'js/world/debris.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('liuqiu-') && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request).catch(() => (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
