"use strict";
/* DocShield service worker.
   Network-first with cache fallback: online users always get the current
   build (a cache-first shell would pin them to the first version forever),
   and after the first load the cached shell keeps the tool fully offline.
   All paths are relative, so this works under a GitHub Pages subpath. */
const CACHE_VERSION = "docshield-v5"; // v5: Midnight Atelier shell; only evict own caches, never siblings'
const APP_SHELL = [
  ".",
  "index.html",
  "styles.css",
  "app.js",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "icon-180.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("docshield-") && key !== CACHE_VERSION).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never intercept foreign requests
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return; // only this app, not sibling sites

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.status === 200) {
          const copy = response.clone();
          return caches.open(CACHE_VERSION)
            .then((cache) => cache.put(request, copy))
            .then(() => response)
            .catch(() => response);
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (request.mode === "navigate") return caches.match("index.html");
          throw new Error("Offline and not cached: " + url.pathname);
        })
      )
  );
});
