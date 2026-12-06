/* 이지파크 앱 — 인터넷이 안 되는 구장에서도 열리게 앱 파일을 기기에 보관한다.
   판 번호(VERSION)는 build_app.py 가 파일 내용으로 계산해 넣는다. 내용이 바뀌면 판이 바뀌고, 옛 보관분은 지운다.
   앱 폴더 밖(홈페이지 글)은 건드리지 않는다. */
var VERSION = 'c5044630e6fe';
var CACHE = 'easypark-app-' + VERSION;
var FILES = ["./", "app.css", "app.js", "apple-touch-icon.png", "data.json", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "img/band.jpg", "img/hero.jpg", "img/play.jpg", "img/score.jpg", "manifest.webmanifest", "privacy.html"];
var SCOPE = new URL('./', self.location.href).pathname;

self.addEventListener('install', function (e) {
  // 브라우저의 임시 보관분(옛 파일)이 섞이지 않게 서버에서 새로 받아 보관한다.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('easypark-app-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(SCOPE) !== 0) return;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    var key = (url.pathname === SCOPE || url.pathname === SCOPE + 'index.html') ? './' : req;   // 앱 첫 화면은 한 벌로, 나머지(처리방침 등)는 주소 그대로
    return cache.match(key, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req);
    });
  }));
});
