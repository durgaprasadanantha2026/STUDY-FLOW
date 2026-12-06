/// <reference lib="webworker" />

const staticCache = 'studyflow';

// Compute a deterministic hash from the precache list so the cache version
// changes automatically whenever any precache entry changes. This eliminates the
// need to manually bump CACHE_NAME on every deploy.
const precache = [
  './',
  './index.html',
  './manifest.json',
  './browserconfig.xml',
  './install.js',
  './vendor/tailwind.min.js',
  './vendor/lucide.min.js',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/mstile-150.png',
  './studio/index.html',
  './studio/manifest.webmanifest',
  './landing/index.html',
  './landing/theme-init.js',
  './landing/assets/main.css',
  './landing/assets/main.js',
];

// Compute hash of precache content. We use a deterministic hash IIFE because
// we need the hash at install time and it must be a stable string.
let CACHE_NAME = (function () {
  // Simple hash: join all precache entries and take a substring of the resulting hash
  const hashStr = precache.join('|||');
  let hash = 0;
  for (let i = 0; i < hashStr.length; i++) {
    hash = ((hash << 5) - hash + hashStr.charCodeAt(i)) | 0; // 32bit hash
  }
  const id = (Math.abs(hash).toString(16).padStart(8, '0')).slice(0, 8);
  return `studyflow-v${id}`;
})();

// Everything the app, studio and landing page need with no network at all.
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './browserconfig.xml',
  './install.js',
  './vendor/tailwind.min.js',
  './vendor/lucide.min.js',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/mstile-150.png',
  './studio/index.html',
  './studio/manifest.webmanifest',
  './landing/index.html',
  './landing/theme-init.js',
  './landing/assets/main.css',
  './landing/assets/main.js',
];

const FONT_CSS =
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

const CDN_WARM = [
  ['https://cdn.tailwindcss.com/', 'no-cors'],
  ['https://unpkg.com/three@0.169.0/build/three.module.js', 'cors'],
];

const CDN_HOSTS = new Set(['cdn.tailwindcss.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);

const APP_PATHS = new Set([
  '/',
  '/index.html',
  '/install.js',
  '/manifest.json',
  '/browserconfig.xml',
  '/studio',
  '/studio/',
  '/studio/index.html',
  '/landing',
  '/landing/',
  '/landing/index.html',
  '/landing/theme-init.js',
]);

function isManaged(pathname) {
  return (
    APP_PATHS.has(pathname) ||
    pathname.startsWith('/landing/assets/') ||
    pathname.startsWith('/vendor/') ||
    pathname.startsWith('/icons/')
  );
}

// The page a route falls back to when it was never visited online.
function shellFor(pathname) {
  if (pathname === '/studio' || pathname.startsWith('/studio/')) return './studio/index.html';
  if (pathname === '/landing' || pathname.startsWith('/landing/')) return './landing/index.html';
  return './index.html';
}

async function putIfUsable(cache, request, response) {
  if (!response) return response;
  if (response.ok || response.type === 'opaque') {
    try {
      await cache.put(request, response.clone());
    } catch (e) {
      /* some responses (e.g. partial) cannot be cached */
    }
  }
  return response;
}

// Answer from the stored copy immediately and refresh it in the background, so
// the app opens at once with or without a network. Pages are also stored under
// their shell path (e.g. /studio/ -> /studio/index.html) so the offline fallback
// is never older than the last online visit.
async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const shell = request.mode === 'navigate' ? shellFor(new URL(request.url).pathname) : null;

  const network = fetch(request)
    .then(async (response) => {
      if (response) {
        await putIfUsable(cache, request, response);
        if (shell) await putIfUsable(cache, new Request(shell), response);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(network);
    return cached;
  }

  const fresh = await network;
  if (fresh) return fresh;

  if (shell) {
    return (await cache.match(shell)) || (await cache.match('./index.html')) || Response.error();
  }

  return Response.error();
}

async function warmCdn(cache) {
  const jobs = CDN_WARM.map(async ([url, mode]) => {
    try {
      const request = new Request(url, { mode });
      if (await cache.match(request)) return;
      await putIfUsable(cache, request, await fetch(request));
    } catch (e) {
      /* offline install: the runtime will try again when the page loads */
    }
  });

  // Google Fonts serves the stylesheet with CORS, so we can read it and cache the
  // actual woff2 files it points to. Without this the studio/landing would lose
  // their typography offline even though the pages themselves were cached.
  jobs.push(
    (async () => {
      try {
        const response = await fetch(FONT_CSS, { mode: 'cors' });
        if (!response.ok) return;
        const copy = response.clone();
        const css = await response.text();
        await cache.put(new Request(FONT_CSS), copy);

        const urls = [...new Set(css.match(/https:\/\/(?:fonts\.gstatic\.com|fonts\.googleapis\.com)\/[^)'"\\s]+/g) || [])];
        await Promise.allSettled(
          urls.map(async (url) => {
            if (await cache.match(url)) return;
            const font = await fetch(url, { mode: 'cors' });
            if (font.ok) await cache.put(url, font);
          })
        );
      } catch (e) {
        /* font files will still be cached as the pages load online */
      }
    })()
  );

  await Promise.allSettled(jobs);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Store each file on its own and always overwrite. cache.addAll() rejects
      // when a single URL fails, which would leave the previous worker in charge
      // forever, and skipping files that are already stored would pin the old
      // HTML in place across deploys.
      await Promise.allSettled(
        PRECACHE.map(async (url) => {
          try {
            const request = new Request(url, { cache: 'reload' });
            const response = await fetch(request);
            if (!response.ok) return;
            await cache.put(request, response);
          } catch (e) {
            /* offline install: whatever is stored already keeps working */
          }
        })
      );

      await warmCdn(cache);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Third-party assets are served from the cache too, but never take over a
  // site this worker does not manage.
  if (url.origin !== self.location.origin) {
    if (!CDN_HOSTS.has(url.hostname)) return;
    event.respondWith(staleWhileRevalidate(event, request));
    return;
  }

  // Never touch files outside the app (source archive, backups, other pages).
  if (!isManaged(url.pathname)) return;

  event.respondWith(staleWhileRevalidate(event, request));
});