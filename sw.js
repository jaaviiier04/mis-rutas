var APP = 'mis-rutas-app-v2';
var TILES = 'mis-rutas-tiles-v1';
var MAX_TILES = 600;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(APP).then(function (c) {
      return c.addAll([
        './',
        'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
        'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      ]);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (nombres) {
      return Promise.all(nombres.map(function (n) {
        if (n !== APP && n !== TILES) return caches.delete(n);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function recortarTiles() {
  caches.open(TILES).then(function (c) {
    c.keys().then(function (claves) {
      if (claves.length > MAX_TILES) {
        for (var i = 0; i < claves.length - MAX_TILES; i++) c.delete(claves[i]);
      }
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // Cuadros de mapa: primero la copia guardada, y si no hay, internet
  if (url.hostname === 'tile.openstreetmap.org' || url.hostname === 'tile.opentopomap.org') {
    e.respondWith(
      caches.open(TILES).then(function (c) {
        return c.match(req).then(function (guardado) {
          if (guardado) return guardado;
          return fetch(req).then(function (resp) {
            if (resp && resp.status === 200) {
              c.put(req, resp.clone());
              if (Math.random() < 0.05) recortarTiles();
            }
            return resp;
          });
        });
      })
    );
    return;
  }

  // La página principal: primero internet, para coger siempre la última versión
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (resp) {
        if (resp && resp.status === 200) {
          var copia = resp.clone();
          caches.open(APP).then(function (c) { c.put(req, copia); });
        }
        return resp;
      }).catch(function () {
        return caches.match(req).then(function (guardado) {
          return guardado || caches.match('./');
        });
      })
    );
    return;
  }

  // Resto de archivos (cada versión tiene su ?v=): primero la copia guardada
  if (url.origin === self.location.origin || url.hostname === 'unpkg.com') {
    e.respondWith(
      caches.match(req).then(function (guardado) {
        if (guardado) return guardado;
        return fetch(req).then(function (resp) {
          if (resp && resp.status === 200) {
            var copia = resp.clone();
            caches.open(APP).then(function (c) { c.put(req, copia); });
          }
          return resp;
        });
      })
    );
  }
});
