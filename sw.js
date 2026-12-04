---
layout: null
permalink: /sw.js
sitemap: false
---
/* Service worker: makes the site installable and fast on repeat visits.
   Pages, CSS and JS: network first (always fresh when online), cache as a fallback.
   Images, fonts and other static files: served from cache, refreshed in the background.
   Built {{ site.time | date: "%Y-%m-%d %H:%M" }}; a new build changes this file, so old caches are dropped. */
const VERSION = "{{ site.time | date: '%Y%m%d%H%M%S' }}";
const PAGES = "pages-" + VERSION, STATIC = "static-" + VERSION;
const OFFLINE = "{{ '/offline/' | relative_url }}";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE, "{{ '/' | relative_url }}"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== PAGES && k !== STATIC).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function networkFirst(req) {
  return fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match(OFFLINE) : Response.error())));
}
function staleWhileRevalidate(req) {
  return caches.open(STATIC).then((c) => c.match(req).then((hit) => {
    const fresh = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || fresh;
  }));
}

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.mode === "navigate" || /\.(css|js|json|xml|webmanifest)$/.test(url.pathname)) { e.respondWith(networkFirst(req)); return; }
  if (/\.(webp|png|jpe?g|svg|gif|woff2?|ttf|pdf|splat|ply)$/.test(url.pathname)) e.respondWith(staleWhileRevalidate(req));
});
