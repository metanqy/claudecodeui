// Service Worker for Claude Code UI PWA
const CACHE_NAME = 'claude-ui-v2';

// Detect base path from the service worker URL
const getBasePath = () => {
  // For sub-path deployment, the service worker will be loaded from the base path
  const swPath = self.location.pathname;
  // Extract base path (e.g., '/cc-ui/sw.js' -> '/cc-ui/')
  return swPath.replace('/sw.js', '/') || '/';
};

const BASE_PATH = getBasePath();

console.log('Service Worker initialized with base path:', BASE_PATH);

const urlsToCache = [
  BASE_PATH,
  `${BASE_PATH}index.html`,
  `${BASE_PATH}manifest.json`,
  // Note: API and WebSocket URLs are intentionally excluded
];

// Install event
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(urlsToCache);
      })
  );
  self.skipWaiting();
});

// Fetch event
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Skip API requests and WebSocket connections
  if (url.pathname.includes('/api') ||
      url.pathname.includes('/ws') ||
      url.pathname.includes('/shell') ||
      url.pathname.includes(API_BASE_PATH) ||
      url.pathname.includes(WS_BASE_PATH)) {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // Return cached response if found
        if (response) {
          return response;
        }
        // Otherwise fetch from network
        return fetch(event.request);
      }
    )
  );
});

// Activate event
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});