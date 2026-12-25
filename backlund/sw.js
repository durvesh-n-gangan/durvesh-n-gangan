// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Idea 968: the page also opens without internet, with the last lights it knows. Newest first, the kept copy only when the wire is broken
const KEEP = 'backlund-1';
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !(u.pathname.startsWith(new URL('./', location).pathname) || u.pathname.endsWith('/backlund.svg'))) return; e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(KEEP).then((k) => k.put(u.pathname, c))); } return r; }).catch(() => caches.match(u.pathname).then((r) => r || Response.error()))); });
