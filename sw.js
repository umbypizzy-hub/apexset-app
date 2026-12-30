const CACHE_NAME = 'apexset-cache-v58';
const SHELL_URL = './ApexSet.html';
const FILES_TO_CACHE = [
  SHELL_URL,
  './manifest.json',
  './fonts/barlow-400.woff2',
  './fonts/barlow-500.woff2',
  './fonts/barlow-600.woff2',
  './fonts/barlow-700.woff2',
  './fonts/barlow-condensed-600.woff2',
  './fonts/barlow-condensed-700.woff2',
  './fonts/rajdhani.woff2',
  './icon-dischi-32.png',
  './icon-dischi-192.png',
  './icon-dischi-512.png',
  './icon-dischi-180.png',
  './screenshot-programmi.png',
  './screenshot-allena.png',
  './screenshot-progressi.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        FILES_TO_CACHE.map((url) =>
          fetch(url, { cache: 'reload' }).then((resp) => {
            if (resp && resp.ok) return cache.put(url, resp);
          }).catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      // le pagine fino alla v49 non sanno aggiornarsi da sole: le ricarica il service worker, una volta sola
      const daRicaricare = keys.some((k) => /^apexset-cache-v(3\d|4\d)$/.test(k));
      return Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        .then(() => self.clients.claim())
        .then(() => daRicaricare ? self.clients.matchAll({ type: 'window' }) : [])
        .then((list) => { list.forEach((c) => c.navigate(c.url).catch(() => {})); });
    })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  if (req.mode === 'navigate') {
    event.respondWith(
      // GitHub Pages fa tenere la pagina per 10 minuti: 'no-cache' chiede sempre se ce n'e' una nuova
      fetch(req, { cache: 'no-cache' }).catch(() =>
        caches.match(SHELL_URL, { ignoreSearch: true }).then((cached) => cached || Response.error())
      )
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return response;
      }).catch(() => cached);
    })
  );
});

// Background Sync: riprova a sincronizzare quando torna la connessione
// (qui non c'e' un server remoto con cui sincronizzare, i dati restano
// gia' salvati in locale su ogni dispositivo: predisposizione per il futuro)
self.addEventListener('sync', (event) => {
  if (event.tag === 'apexset-sync') {
    event.waitUntil(Promise.resolve());
  }
});

// Periodic Background Sync: aggiornamento periodico in background
// (richiede che il browser conceda il permesso periodicsync; nessuna
// azione remota da eseguire al momento, predisposizione per il futuro)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'apexset-refresh') {
    event.waitUntil(Promise.resolve());
  }
});

// Notifiche push: richiederebbero un server che invii le notifiche
// (VAPID keys + endpoint di sottoscrizione), che qui non abbiamo.
// Il codice e' pronto: se in futuro arrivasse una push la mostrerebbe.
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.text() : 'Nuovo aggiornamento da ApexSet';
  event.waitUntil(
    self.registration.showNotification('ApexSet', {
      body: data,
      icon: './icon-dischi-192.png',
      badge: './icon-dischi-192.png'
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((list) => {
      for (const client of list) {
        if (client.url.includes('ApexSet.html') && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./ApexSet.html');
    })
  );
});
