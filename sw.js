/* aleyara store — service worker PWA.
   File pendamping index.html di hosting toko (GitHub Pages).
   Aturan cache: halaman utama / katalog / harga SELALU diambil
   dari network dulu (network-first, no-store) biar buyer nggak
   pernah lihat harga lama. Cache cuma cadangan offline + ikon.
   Request ke Supabase / WhatsApp / CDN tidak disentuh sama sekali,
   jadi harga dari admin selalu fresh. Naikkan versi CACHE tiap
   upload zip baru. */
var CACHE = "aleyara-store-v2";
var PRECACHE = ["./icon-192.png", "./icon-512.png", "./manifest.webmanifest"];
self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(CACHE)
      .then(function(c){ return c.addAll(PRECACHE); })
      .then(function(){ return self.skipWaiting(); })
      .catch(function(){ return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function(e){
  var url = new URL(e.request.url);
  if(e.request.method !== "GET" || url.origin !== self.location.origin) return;
  var isPage = e.request.mode === "navigate" ||
    /\/(index\.html)?$/.test(url.pathname) ||
    /manifest\.webmanifest$/.test(url.pathname) ||
    /sw\.js$/.test(url.pathname);
  if(isPage){
    /* network-first + no-store: harga/katalog tidak pernah basi.
       Salinan cache hanya dipakai kalau benar-benar offline. */
    e.respondWith(
      fetch(e.request, { cache: "no-store" }).then(function(res){
        if(res && res.ok && e.request.mode === "navigate"){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put("./index.html", copy); }).catch(function(){});
        }
        return res;
      }).catch(function(){
        return caches.match("./index.html").then(function(hit){
          return hit || new Response(
            "<!DOCTYPE html><html lang=\"id\"><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
            "<body style=\"font-family:sans-serif;text-align:center;padding:48px 24px\">" +
            "<h1>aleyara store</h1><p>lagi offline kak, cek koneksi internetnya lalu refresh ya 🌸</p>",
            { headers: { "Content-Type": "text/html; charset=utf-8" } });
        });
      })
    );
    return;
  }
  /* ikon & file statis lain: cache-first */
  e.respondWith(
    caches.match(e.request).then(function(hit){
      return hit || fetch(e.request).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(e.request, copy); }).catch(function(){});
        return res;
      });
    })
  );
});
