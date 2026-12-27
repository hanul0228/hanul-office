/* 한울 사옥 PWA — 가벼운 앱 셸 캐싱 + 공개 데이터 network-first */
var VERSION = 'hanul-hq-v1';
var SHELL_CACHE = VERSION + '-shell';
var DATA_CACHE = VERSION + '-data';

var SCOPE_PATH = new URL('./', self.location.href).pathname;

var SHELL_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './assets/hq-isometric.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon-64.png'
];

function isDataRequest(url) {
  return url.pathname.endsWith('/data/status.json') || url.pathname.endsWith('/data/chat.json');
}

function isShellRequest(url) {
  return url.pathname.indexOf(SCOPE_PATH) === 0;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return cache.addAll(SHELL_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf('hanul-hq-') === 0 && key !== SHELL_CACHE && key !== DATA_CACHE) {
          return caches.delete(key);
        }
        return Promise.resolve();
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 공개 데이터(status.json, chat.json): network-first
  if (isDataRequest(url)) {
    event.respondWith(networkFirst(request, DATA_CACHE));
    return;
  }

  // 사옥 앱 셸 범위(/hq/)만 처리
  if (!isShellRequest(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL_CACHE, './index.html'));
    return;
  }

  event.respondWith(staleWhileRevalidate(request, SHELL_CACHE));
});

function networkFirst(request, cacheName, fallbackUrl) {
  return caches.open(cacheName).then(function (cache) {
    return fetch(request, { cache: 'no-store' }).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        cache.put(request, copy).catch(function () {});
      }
      return response;
    }).catch(function () {
      return cache.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (fallbackUrl) {
          return cache.match(fallbackUrl).then(function (fallback) {
            return fallback || Response.error();
          });
        }
        return Response.error();
      });
    });
  });
}

function staleWhileRevalidate(request, cacheName) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          cache.put(request, copy).catch(function () {});
        }
        return response;
      }).catch(function () {
        return null;
      });

      if (cached) return cached;
      return network.then(function (response) {
        return response || Response.error();
      });
    });
  });
}
