// Réception des rappels envoyés par le service Multi (chargé par le service worker)
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: event.data && event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Multi', {
      body: data.body || '',
      icon: 'icon-192.png',
      badge: 'badge-96.png',
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || './' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow(event.notification.data.url);
    }),
  );
});
