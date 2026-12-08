import { adminDb, appBaseUrl, methodNotAllowed, requireUser, sendToDevices } from '../_lib/firebaseAdmin.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const user = await requireUser(req, res);
  if (!user) return;
  const preference = await adminDb.doc(`users/${user.uid}/notificationPreferences/settings`).get();
  if (!preference.exists || !preference.data().enabled) return res.status(409).json({ error: 'Enable push notifications before sending a test.' });
  const snapshot = await adminDb.collection(`users/${user.uid}/notificationDevices`).get();
  const devices = snapshot.docs.map((document) => ({ ref: document.ref, ...document.data() })).filter((device) => device.token);
  if (!devices.length) return res.status(409).json({ error: 'No push devices are registered. Enable notifications on this device first.' });
  const rateLimitRef = adminDb.doc(`notificationRateLimits/${user.uid}`);
  const allowed = await adminDb.runTransaction(async (transaction) => {
    const previous = await transaction.get(rateLimitRef);
    const lastSentAt = previous.data()?.lastSentAt?.toMillis?.() || 0;
    if (Date.now() - lastSentAt < 60_000) return false;
    transaction.set(rateLimitRef, { lastSentAt: new Date() }, { merge: true });
    return true;
  });
  if (!allowed) return res.status(429).json({ error: 'Wait one minute before sending another test notification.' });
  const result = await sendToDevices(devices, { title: 'TaskMate test notification', body: 'Push notifications are connected on this device.', url: `${appBaseUrl()}/profile`, tag: 'taskmate-test' });
  if (!result.sent) return res.status(502).json({ error: 'Firebase could not deliver a test notification. Check the registered browser and Web Push configuration.' });
  return res.status(200).json({ ok: true, sent: result.sent, failed: result.failed, removedStaleTokens: result.removedStaleTokens });
}
