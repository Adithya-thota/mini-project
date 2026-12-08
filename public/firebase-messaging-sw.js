/* Firebase Web Messaging service worker. Public Firebase app settings are supplied as URL parameters by the signed-in app. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/dashboard', self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === target.origin);
    if (existing) { await existing.navigate(target.href); return existing.focus(); }
    return self.clients.openWindow(target.href);
  }));
});

importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
const firebaseConfig = Object.fromEntries(new URL(self.location.href).searchParams.entries());
firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  const title = data.title || 'TaskMate reminder';
  const options = {
    body: data.body || 'You have a task deadline coming up.',
    icon: '/icons/taskmate-192.png',
    badge: '/icons/taskmate-192.png',
    tag: data.tag || `taskmate-${data.taskId || 'reminder'}`,
    data: { url: data.url || '/tasks' },
  };
  return self.registration.showNotification(title, options);
});
