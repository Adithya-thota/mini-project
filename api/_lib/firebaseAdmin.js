import { applicationDefault, cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const expectedProjectId = process.env.FIREBASE_PROJECT_ID;
function getAdminApp() {
  if (getApps().length) return getApp();
  if (!expectedProjectId) throw new Error('FIREBASE_PROJECT_ID is not configured for the server.');
  let credential = applicationDefault();
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    let serviceAccount;
    try { serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON); }
    catch { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON.'); }
    if (serviceAccount.project_id !== expectedProjectId) throw new Error('The Firebase Admin service account project does not match FIREBASE_PROJECT_ID.');
    credential = cert(serviceAccount);
  }
  const publicProjectId = process.env.VITE_FIREBASE_PROJECT_ID;
  if (publicProjectId && publicProjectId !== expectedProjectId) throw new Error('Firebase Admin and web client project IDs do not match.');
  return initializeApp({ credential, projectId: expectedProjectId });
}

const app = getAdminApp();
export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
export const adminMessaging = getMessaging(app);

export function appBaseUrl() {
  if (!process.env.APP_BASE_URL) throw new Error('APP_BASE_URL is not configured for the server.');
  const parsed = new URL(process.env.APP_BASE_URL);
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') throw new Error('APP_BASE_URL must use HTTPS.');
  return parsed.origin;
}

export async function requireUser(req, res) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!match) { res.status(401).json({ error: 'Sign in to use notification settings.' }); return null; }
  try { return await adminAuth.verifyIdToken(match[1], true); }
  catch { res.status(401).json({ error: 'Your session could not be verified. Sign in again and retry.' }); return null; }
}

export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed.join(', '));
  res.status(405).json({ error: 'Method not allowed.' });
}

export async function sendToDevices(devices, { title, body, url, tag }) {
  let sent = 0;
  let failed = 0;
  const stale = [];
  const failedDeviceIds = [];
  for (let start = 0; start < devices.length; start += 500) {
    const batch = devices.slice(start, start + 500);
    const result = await adminMessaging.sendEachForMulticast({
      tokens: batch.map((device) => device.token),
      data: { title, body, url, tag, taskId: tag },
      webpush: { headers: { TTL: '86400', Urgency: 'high' } },
    });
    sent += result.successCount;
    failed += result.failureCount;
    result.responses.forEach((response, index) => {
      const code = response.error?.code;
      if (!response.success) failedDeviceIds.push(batch[index].ref.id);
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') stale.push(batch[index].ref);
    });
  }
  await Promise.all(stale.map((ref) => ref.delete().catch(() => {})));
  return { sent, failed, failedDeviceIds, removedStaleTokens: stale.length };
}
