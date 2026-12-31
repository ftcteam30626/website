/* Keeps the simulator playable without a connection. Always tries the network first, so an update is never stale,
   and only touches the simulator's own files: the rest of the site is left alone. */
var CACHE = 'bb-sim-36';
var FILES = ['simulator.html', 'site.css', 'shell.css', 'sim-plus.css', 'controls.js', 'physics.js', 'ai-route.js', 'game.js', 'mybot.js', 'sim-plus.js', 'report.js', 'sim-extras.js', 'lab.css', 'lab.js', 'lab-path.js', 'lab-code.js', 'lab-tele.js', 'lab-ai.js', 'lab-drills.js', 'lab-net.js', 'lab-model.js', 'lab-cam.js', 'lab-stats.js', 'lab-match.js', 'lab-follow.js', 'engine-env.js', 'engine-match.js', 'engine-worker.js', 'calibrate.js', 'replay-compare.js', 'builder.js', 'match-bar.js', 'fieldref.js', 'ai-route.js', 'judge.js', 'review.js', 'similar.js', 'shell.js', 'app.css', 'fx.js', 'motion.js', 'motion.css', 'layout.css', 'wow.css', 'wow.js', 'img/cursor.png', 'img/sim-hero.jpg', 'site.js', 'FOB_Logo_White_Background.png'];
function ours(u) { return (u.origin === location.origin && FILES.indexOf(decodeURIComponent(u.pathname.split('/').pop())) > -1) || /(^|\.)(jsdelivr\.net|gstatic\.com|googleapis\.com)$/.test(u.hostname); }
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () {}); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf('bb-sim-') === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || !ours(new URL(e.request.url))) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok || r.type === 'opaque') { var k = r.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, k); })); } return r; }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || Response.error(); }); }));
});
