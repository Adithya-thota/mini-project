/* Firebase Web Messaging service worker. Public Firebase app settings are supplied as URL parameters by the signed-in app. */
self.addEventListener('notificationclick', (event) => {
  const origin = self.location.origin;
  const rawUrl = event.notification.data?.url;
  let target;
  try {
    target = new URL(typeof rawUrl === 'string' && rawUrl ? rawUrl : '/dashboard', origin);
  } catch {
    target = new URL('/dashboard', origin);
  }
  if (target.origin !== origin) target = new URL('/dashboard', origin);

  event.waitUntil((async () => {
    try {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = clients.find((client) => {
        try { return new URL(client.url).origin === origin; } catch { return false; }
      });
      if (existing) {
        try {
          await existing.navigate(target.href);
          await existing.focus();
          return;
        } catch { /* If an installed app window cannot be navigated, open the target directly. */ }
      }
      await self.clients.openWindow(target.href);
    } finally {
      event.notification.close();
    }
  })());
});

importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
const firebaseConfig = Object.fromEntries(new URL(self.location.href).searchParams.entries());
firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  let destination = '/tasks';
  try {
    const target = new URL(typeof data.url === 'string' && data.url ? data.url : destination, self.location.origin);
    if (target.origin === self.location.origin) destination = `${target.pathname}${target.search}${target.hash}`;
  } catch { /* Keep the safe in-app task list fallback. */ }
  const title = data.title || 'TaskMate reminder';
  const options = {
    body: data.body || 'You have a task deadline coming up.',
    icon: '/icons/taskmate-192.png',
    badge: '/icons/taskmate-192.png',
    tag: data.tag || `taskmate-${data.taskId || 'reminder'}`,
    data: { url: destination },
  };
  return self.registration.showNotification(title, options);
});
