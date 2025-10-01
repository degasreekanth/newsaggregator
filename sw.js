// Service Worker for News Aggregator - Offline Support
const CACHE_NAME = "news-aggregator-v1";
const STATIC_CACHE = "static-v1";
const NEWS_CACHE = "news-cache-v1";

// Files to cache for offline functionality
const STATIC_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./script.js",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.2.0/css/all.css",
];

// Install event - cache static files
self.addEventListener("install", (event) => {
  console.log("Service Worker installing");
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => {
        console.log("Caching static files");
        return cache.addAll(STATIC_FILES);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  console.log("Service Worker activating");
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE && cacheName !== NEWS_CACHE) {
              console.log("Deleting old cache:", cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        return self.clients.claim();
      })
  );
});

// Fetch event - serve cached content when offline
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Handle API requests (NewsAPI)
  if (url.hostname === "newsapi.org") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // If successful, cache the response
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(NEWS_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          // If network fails, try to serve from cache
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              // Add a custom header to indicate this is cached data
              const headers = new Headers(cachedResponse.headers);
              headers.set("X-Served-From", "cache");
              return new Response(cachedResponse.body, {
                status: cachedResponse.status,
                statusText: cachedResponse.statusText,
                headers: headers,
              });
            }
            // Return a mock response if no cache available
            return new Response(
              JSON.stringify({
                status: "error",
                message: "Network unavailable and no cached data found",
                articles: [],
              }),
              {
                status: 503,
                headers: { "Content-Type": "application/json" },
              }
            );
          });
        })
    );
    return;
  }

  // Handle static files
  if (request.method === "GET") {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(request)
          .then((response) => {
            // Cache successful responses
            if (response.status === 200) {
              const responseClone = response.clone();
              caches.open(STATIC_CACHE).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return response;
          })
          .catch(() => {
            // For HTML requests, return the cached index.html
            if (request.headers.get("accept").includes("text/html")) {
              return caches.match("./index.html");
            }
            throw new Error("Network unavailable");
          });
      })
    );
  }
});

// Background sync for updating news when connection is restored
self.addEventListener("sync", (event) => {
  if (event.tag === "news-sync") {
    event.waitUntil(
      // Notify the main app to refresh news
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: "SYNC_NEWS" });
        });
      })
    );
  }
});

// Handle messages from the main app
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (event.data && event.data.type === "CACHE_NEWS") {
    const { category, articles } = event.data;
    caches.open(NEWS_CACHE).then((cache) => {
      const cacheKey = `./news-${category}`;
      const response = new Response(
        JSON.stringify({
          status: "ok",
          articles: articles,
          cached: true,
          timestamp: Date.now(),
        }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
      cache.put(cacheKey, response);
    });
  }
});

// Push notifications (for future enhancement)
self.addEventListener("push", (event) => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: "./icon-192x192.png",
      badge: "./icon-72x72.png",
      data: {
        url: data.url || "./",
      },
    };

    event.waitUntil(self.registration.showNotification(data.title, options));
  }
});

// Handle notification clicks
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(clients.openWindow(event.notification.data.url || "./"));
});
