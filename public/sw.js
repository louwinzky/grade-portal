'use strict';
// Student PWA shell cache. Grades are sensitive: /api responses are never cached.
const CACHE = 'grade-portal-student-v1';
const SHELL = [
  '/login',
  '/student',
  '/student-manifest.webmanifest',
  '/icons/student-icon-192.png',
  '/icons/student-icon-512.png',
  '/assets/app.css',
  '/assets/common.js',
  '/assets/student.js',
  '/assets/login.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  // Never touch sign-in data, grades, admin pages, or links carrying tokens/flags.
  if (url.search || path.startsWith('/api/') || path === '/healthz' || path === '/admin' ||
      path === '/reset-password' || path === '/verify-email') return;

  const cacheShell = (res) => {
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy));
    }
    return res;
  };

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(cacheShell).catch(() => caches.match(req).then((hit) => hit || caches.match('/student'))));
    return;
  }

  event.respondWith(caches.match(req).then((cached) => {
    const network = fetch(req).then(cacheShell).catch(() => cached);
    return cached || network;
  }));
});
