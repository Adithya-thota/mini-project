import { adminDb, methodNotAllowed, requireUser } from '../_lib/firebaseAdmin.js';

function body(req) { return req.body && typeof req.body === 'object' ? req.body : {}; }
export default async function handler(req, res) {
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) return methodNotAllowed(res, ['GET', 'POST', 'DELETE']);
  const user = await requireUser(req, res);
  if (!user) return;
  if (req.method === 'GET') {
    const snapshot = await adminDb.collection(`users/${user.uid}/notificationDevices`).get();
    const devices = snapshot.docs.map((document) => {
      const data = document.data();
      return { id: document.id, platform: data.platform || 'web', userAgent: data.userAgent || 'Browser device', updatedAt: data.updatedAt?.toDate?.().toISOString() || null };
    });
    return res.status(200).json({ devices });
  }
  const { deviceId, token, timezone, userAgent } = body(req);
  if (typeof deviceId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(deviceId)) return res.status(400).json({ error: 'This browser device identifier is invalid.' });
  const ref = adminDb.doc(`users/${user.uid}/notificationDevices/${deviceId}`);
  if (req.method === 'DELETE') {
    await ref.delete();
    const remaining = await adminDb.collection(`users/${user.uid}/notificationDevices`).get();
    return res.status(200).json({ ok: true, remainingDevices: remaining.size });
  }
  if (typeof token !== 'string' || token.length < 32 || token.length > 4096) return res.status(400).json({ error: 'Firebase returned an invalid notification token.' });
  if (typeof timezone !== 'string' || timezone.length > 64 || typeof userAgent !== 'string' || userAgent.length > 240) return res.status(400).json({ error: 'The device details are invalid.' });
  const existing = await ref.get();
  await ref.set({ token, timezone, userAgent, platform: 'web', createdAt: existing.exists ? existing.data().createdAt : new Date(), updatedAt: new Date() }, { merge: true });
  return res.status(200).json({ ok: true });
}
