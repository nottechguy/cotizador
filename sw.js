const CACHE_NAME = 'quotation-pwa-v2';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './css/styles.css',
    './js/base.js',
    './js/app.js',
    './js/jspdf.js', // Make sure this exact filename exists in /js/
    './js/BusinessView.js',
    './js/ClientsView.js',
    './js/ProductsCategoriesView.js',
    './js/ProductsView.js',
    './js/QuotationView.js',
    './js/ServicesView.js',
    './manifest.json'
];

// 1. Install Event - Caches the app shell
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            console.log('[Service Worker] Caching App Shell...');
            for (const asset of ASSETS_TO_CACHE) {
                try {
                    await cache.add(asset);
                    console.log('[Service Worker] Cached:', asset);
                } catch (err) {
                    console.warn('[Service Worker] Failed to cache:', asset, err);
                }
            }
        })
    );
    self.skipWaiting();
});

// 2. Activate Event - Cleans up old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        console.log('[Service Worker] Clearing Old Cache:', cache);
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// 3. Fetch Event - Cache-First with Safe Fallbacks
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(event.request).then((networkResponse) => {
                if (networkResponse.status === 404 && event.request.url.endsWith('.js')) {
                    console.warn('[Service Worker] 404 JS fallback:', event.request.url);
                    return new Response(
                        "console.warn('Missing JS module: " + event.request.url + "');",
                        { status: 200, headers: { 'Content-Type': 'application/javascript' } }
                    );
                }

                if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                }

                return networkResponse;
            }).catch(async () => {
                // Always return a valid Response when offline so respondWith() never rejects
                if (event.request.mode === 'navigate') {
                    const fallbackHtml = await caches.match('./index.html', { ignoreSearch: true });
                    if (fallbackHtml) return fallbackHtml;
                }

                if (event.request.url.endsWith('.js')) {
                    console.warn('[Service Worker] Offline JS fallback:', event.request.url);
                    return new Response(
                        "console.warn('Offline module unavailable: " + event.request.url + "');",
                        { status: 200, headers: { 'Content-Type': 'application/javascript' } }
                    );
                }

                console.warn('[Service Worker] Offline resource unavailable:', event.request.url);
                return new Response('', {
                    status: 503,
                    statusText: 'Service Unavailable (Offline)'
                });
            });
        })
    );
});