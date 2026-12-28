const CACHE_NAME = 'style-corner-v114';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/pwa-icon-192.png',
  '/pwa-icon-512.png',
  '/images/hero-beauty-service.jpg',
  '/images/store-beauty-banner.jpg',
  '/images/cora-avatar.jpg',
  '/images/categories/barber.jpg',
  '/images/categories/hair.jpg',
  '/images/categories/nails.jpg',
  '/images/categories/lashes.jpg',
  '/images/categories/makeup.jpg',
  '/images/categories/wigs.jpg',
  '/images/categories/tailor.jpg',
  '/images/crafts/barber.jpg',
  '/images/crafts/hair_braider.jpg',
  '/images/crafts/lash_tech.jpg',
  '/images/crafts/makeup_artist.jpg',
  '/images/crafts/nail_tech.jpg',
  '/images/crafts/wig_installer.jpg',
  '/images/crafts/tailor.jpg'
];

// 1. Install Event — Pre-cache critical app shell and skip waiting immediately
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
});

// 2. Activate Event — Immediately claim clients and purge all older cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            console.log('[PWA SW] Purging old cache version:', name);
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Message Event — Support skip waiting, cache purge, or clean unregister
self.addEventListener('message', (event) => {
  if (event.data) {
    if (event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    } else if (event.data.type === 'PURGE_ALL') {
      caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n))));
    } else if (event.data.type === 'UNREGISTER') {
      self.registration.unregister();
    }
  }
});

// 3. Fetch Event — Network-First for HTML navigation (with fallback to offline cache)
// Stale-While-Revalidate for static assets (JS, CSS, images)
self.addEventListener('fetch', (event) => {
  // Never intercept non-GET or backend API requests
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/')) return;

  // Never intercept SEO files — let them be served directly
  const pathname = new URL(event.request.url).pathname;
  if (pathname === '/sitemap.xml' || pathname === '/robots.txt' || pathname === '/sitemap.xsl') return;

  const url = new URL(event.request.url);

  // Navigation requests (HTML) — Network First, wait for server (e.g. Render spin-up), fallback only when offline
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && !url.pathname.endsWith('/offline.html')) {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', resClone));
          }
          return networkRes;
        })
        .catch(() => {
          // Try cached SPA shell first, then branded offline page
          return caches.match('/index.html').then((cached) => {
            return cached || caches.match('/offline.html');
          });
        })
    );
    return;
  }

  // Image requests (local /images/ and CDN images from Cloudinary/Unsplash) — Cache-First for instant paint
  const isImageRequest =
    event.request.destination === 'image' ||
    url.pathname.startsWith('/images/') ||
    url.hostname.includes('res.cloudinary.com') ||
    url.hostname.includes('images.unsplash.com');

  if (isImageRequest) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const resClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Static Assets (Hashed JS/CSS, fonts)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        } else if (networkResponse && (networkResponse.status === 404 || networkResponse.status >= 400)) {
          caches.open(CACHE_NAME).then((cache) => cache.delete(event.request));
        }
        return networkResponse;
      }).catch(() => {
        // Network fail silently for cached assets
      });

      return cachedResponse || fetchPromise;
    })
  );
});

// 4. Background Sync API — replay deferred requests when connectivity is restored
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-bookings') {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'BACKGROUND_SYNC_TRIGGERED', tag: event.tag });
        });
      })
    );
  }
});

// 5. Periodic Background Sync API — inform active clients to refresh data
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'refresh-specialists' || event.tag === 'daily-sync') {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'PERIODIC_SYNC_TRIGGERED', tag: event.tag });
        });
      })
    );
  }
});

// 6. Web Push Notifications API — display incoming notifications
self.addEventListener('push', (event) => {
  let data = {
    title: 'Style Corner Atelier',
    body: 'You have a new update regarding your grooming session.',
    icon: '/pwa-icon-192.png',
    badge: '/pwa-icon-192.png',
    data: { url: '/customer-dashboard' },
  };

  if (event.data) {
    try {
      data = Object.assign(data, event.data.json());
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/pwa-icon-192.png',
    badge: data.badge || '/pwa-icon-192.png',
    vibrate: [100, 50, 100],
    data: data.data || { url: '/' },
    actions: [
      { action: 'open', title: 'Open Atelier' },
      { action: 'close', title: 'Dismiss' },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// 7. Notification Click — focus existing window or open new instance
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  if (event.action === 'close') return;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});





