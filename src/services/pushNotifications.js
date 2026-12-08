import { deleteToken, getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { app, auth, firebaseReady, requireFirebase } from '../firebase/client';

export const defaultNotificationPreferences = {
  enabled: false,
  reminderOneDayBefore: true,
  reminderOneHourBefore: true,
  reminderFifteenMinutesBefore: true,
  reminderOverdue: true,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
};

export function normalizeNotificationPreferences(saved = {}) {
  return {
    ...defaultNotificationPreferences,
    ...saved,
    reminderOneDayBefore: saved.reminderOneDayBefore ?? saved.reminderDayBefore ?? true,
    reminderOneHourBefore: saved.reminderOneHourBefore ?? true,
    reminderFifteenMinutesBefore: saved.reminderFifteenMinutesBefore ?? true,
    reminderOverdue: saved.reminderOverdue ?? saved.overdueEnabled ?? true,
    timezone: saved.timezone || defaultNotificationPreferences.timezone,
  };
}

export async function pushSupport() {
  if (!firebaseReady || typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return false;
  try { return await isSupported(); } catch { return false; }
}

export async function registerPushToken() {
  requireFirebase();
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) throw new Error('Add VITE_FIREBASE_VAPID_KEY from Firebase Project settings → Cloud Messaging → Web configuration.');
  const messagingSupported = await pushSupport();
  if (!messagingSupported) throw new Error('Push notifications are not supported in this browser.');
  const permission = Notification.permission;
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Notifications are blocked in this browser. Allow them in browser settings, then try again.' : 'Notification permission was not granted.');

  const config = app.options;
  const workerUrl = new URL('/firebase-messaging-sw.js', window.location.origin);
  Object.entries(config).forEach(([key, value]) => { if (value) workerUrl.searchParams.set(key, value); });
  await navigator.serviceWorker.register(workerUrl.href, { scope: '/' });
  const registration = await navigator.serviceWorker.ready;
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
  if (!token) throw new Error('Firebase did not return a notification token. Check the Web Push certificate in Firebase.');

  const deviceIdKey = 'taskmate.push.deviceId';
  let deviceId = localStorage.getItem(deviceIdKey);
  if (!deviceId) { deviceId = crypto.randomUUID(); localStorage.setItem(deviceIdKey, deviceId); }
  const idToken = await auth.currentUser.getIdToken();
  const response = await fetch('/api/notifications/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ token, deviceId, timezone: defaultNotificationPreferences.timezone, userAgent: navigator.userAgent.slice(0, 240) }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Could not register this browser with TaskMate.');
  return { deviceId, token };
}

export async function callPushApi(path, method = 'GET') {
  const idToken = await auth.currentUser.getIdToken();
  const response = await fetch(path, { method, headers: { Authorization: `Bearer ${idToken}` } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'The notification service could not complete this request.');
  return payload;
}

export async function unregisterPushToken() {
  if (!app || !(await pushSupport())) return;
  await deleteToken(getMessaging(app));
}

export function listenForForegroundMessages(callback) {
  if (!app) return () => {};
  let unsubscribe;
  let active = true;
  pushSupport().then((supported) => { if (active && supported) unsubscribe = onMessage(getMessaging(app), callback); }).catch(() => {});
  return () => { active = false; unsubscribe?.(); };
}
