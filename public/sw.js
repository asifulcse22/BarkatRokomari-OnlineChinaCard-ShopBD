self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data?.text() || 'নতুন অর্ডার এসেছে।' };
  }

  const title = payload.title || 'ShopZone';
  const options = {
    body: payload.body || 'নতুন অর্ডার এসেছে। বিস্তারিত দেখতে চাপ দিন।',
    icon: '/push-icon.svg',
    badge: '/push-icon.svg',
    tag: payload.tag || 'shopzone-order',
    data: { url: payload.url || '/?view=admin' },
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || '/?view=admin', self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.navigate(targetUrl);
      return existing.focus();
    }
    return self.clients.openWindow(targetUrl);
  })());
});
