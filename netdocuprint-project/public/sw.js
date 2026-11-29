/* NetDocuPrint offline service worker.
   - App pages/scripts: network first (always fresh when online), cached copy when offline.
   - CDN libraries, fonts, videos: cache first.
   Bump CACHE_VERSION after publishing changes if you ever see stale files. */
const CACHE_VERSION = 'ndp-v4';
const APP_CACHE = CACHE_VERSION + '-app';
const LIB_CACHE = CACHE_VERSION + '-libs';
const TILE_CACHE = CACHE_VERSION + '-tiles';
const MAX_TILES = 400;
const TILE_HOSTS = /arcgisonline|openstreetmap/;

const APP_FILES = [
  './', 'index.html', 'overview.html', 'studio.html', 'records.html', 'analytics.html', 'calculators.html', 'verify.html',
  'styles.css', 'landing.css', 'landing.js',
  'js/core.js', 'js/geo-map.js', 'js/studio.js', 'js/records-ui.js', 'js/calculators.js', 'js/app.js', 'js/pwa.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'videos/clip1.mp4', 'videos/clip2.mp4'
];

// Third-party libraries the pages load from CDNs (kept so the app works with no internet).
const FA = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/';
const LIB_FILES = [
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers.png',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  FA + '6.4.0/css/all.min.css',
  FA + '6.4.0/webfonts/fa-solid-900.woff2',
  FA + '6.4.0/webfonts/fa-regular-400.woff2',
  FA + '6.4.0/webfonts/fa-brands-400.woff2',
  FA + '6.5.1/css/all.min.css',
  FA + '6.5.1/webfonts/fa-solid-900.woff2',
  FA + '6.5.1/webfonts/fa-regular-400.woff2',
  FA + '6.5.1/webfonts/fa-brands-400.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const app = await caches.open(APP_CACHE);
    const libs = await caches.open(LIB_CACHE);
    // One missing file must not break the whole install, so every file is added on its own.
    await Promise.all(APP_FILES.map((f) =>
      app.add(new Request(new URL(f, self.registration.scope), { cache: 'reload' })).catch(() => {})));
    await Promise.all(LIB_FILES.map(async (u) => {
      try { await libs.put(u, await fetch(u, { mode: 'cors' })); }
      catch (e) { try { await libs.put(u, await fetch(u, { mode: 'no-cors' })); } catch (e2) {} }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.startsWith(CACHE_VERSION)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Videos need HTTP Range support (phones request them in pieces), so serve slices of the cached file.
async function rangeResponse(request, cached) {
  const buf = await cached.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  const start = m && m[1] ? parseInt(m[1], 10) : 0;
  const end = m && m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

function networkFirst(request, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const fromCache = async () => (await caches.match(request, { ignoreSearch: true })) ||
      (request.mode === 'navigate' ? await caches.match(new URL('index.html', self.registration.scope).href) : undefined);
    const timer = setTimeout(async () => {
      const hit = await fromCache();
      if (hit && !settled) { settled = true; resolve(hit); }
    }, timeoutMs);
    fetch(request).then(async (res) => {
      clearTimeout(timer);
      if (res && res.ok) { const c = await caches.open(APP_CACHE); c.put(request, res.clone()).catch(() => {}); }
      if (!settled) { settled = true; resolve(res); }
    }).catch(async () => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve((await fromCache()) || new Response('Offline and this file was not saved yet.', { status: 503 }));
    });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.includes('/api/')) return;               // the Express API (and its tiles) is never cached here

    if (/\.mp4$/i.test(url.pathname)) {                       // videos: cache first, with Range support
      event.respondWith((async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return req.headers.has('range') ? rangeResponse(req, cached) : cached;
        return fetch(req);
      })());
      return;
    }
    event.respondWith(networkFirst(req, 4000));               // pages, scripts, styles
    return;
  }

  // Map tiles: cache first, but only keep/serve normal (CORS) copies. An "opaque" copy can't be drawn
  // onto the certificate canvas and would show up as a blank square, so it is never stored or reused.
  if (TILE_HOSTS.test(url.hostname)) {
    event.respondWith((async () => {
      const tiles = await caches.open(TILE_CACHE);
      const hit = await tiles.match(req.url);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type !== 'opaque') {
          await tiles.put(req.url, res.clone()).catch(() => {});
          const keys = await tiles.keys();
          if (keys.length > MAX_TILES) await Promise.all(keys.slice(0, keys.length - MAX_TILES).map((k) => tiles.delete(k)));
        }
        return res;
      } catch (e) {
        return new Response('', { status: 504 });
      }
    })());
    return;
  }

  // Other third-party files (libraries, fonts): cache first, remember anything new that loads.
  event.respondWith((async () => {
    const hit = await caches.match(req.url);
    if (hit && !(hit.type === 'opaque' && req.mode === 'cors')) return hit;
    try {
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque') && /cdn|unpkg|cdnjs|jsdelivr|tailwindcss/.test(url.hostname)) {
        const c = await caches.open(LIB_CACHE); c.put(req.url, res.clone()).catch(() => {});
      }
      return res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  })());
});
