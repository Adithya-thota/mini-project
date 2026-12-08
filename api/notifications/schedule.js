import { appBaseUrl, adminDb, sendToDevices } from '../_lib/firebaseAdmin.js';
import { handleSchedule } from '@vercel/schedules';
import { canClaimDelivery, deadlineVersion, deliveryId, deliveryOutcome, eligibleReminderKinds, notificationContent, pendingDeviceIds, reminderTypeEnabled, taskMatchesDelivery } from '../_lib/reminderLogic.js';

const LEASE_MS = 20 * 60 * 1000;
const RETRY_DELAY_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

async function claimDelivery(uid, task, kind, version, fallbackTimeZone, devices) {
  const id = deliveryId(uid, task.id, version, kind);
  const ref = adminDb.doc(`notificationDeliveryLogs/${id}`);
  const taskRef = adminDb.doc(`tasks/${task.id}`);
  const now = Date.now();
  return adminDb.runTransaction(async (transaction) => {
    const taskSnapshot = await transaction.get(taskRef);
    const current = taskSnapshot.data();
    if (!taskSnapshot.exists || !taskMatchesDelivery(current, uid, version, fallbackTimeZone)) {
      transaction.set(ref, { state: 'cancelled', uid, taskId: task.id, kind, deadlineVersion: version, updatedAt: new Date() }, { merge: true });
      return null;
    }
    const snapshot = await transaction.get(ref);
    const record = snapshot.data() || {};
    if (!canClaimDelivery(record, now, MAX_ATTEMPTS)) return null;
    const pendingIds = pendingDeviceIds(record, devices.map((device) => device.ref.id));
    const attempts = (record.attempts || 0) + 1;
    transaction.set(ref, {
      state: 'sending', uid, taskId: task.id, dueDate: task.dueDate, dueTime: task.dueTime || '',
      timezone: task.timezone || fallbackTimeZone || 'UTC', kind, deadlineVersion: version,
      pendingDeviceIds: pendingIds, leaseUntil: new Date(now + LEASE_MS), retryAfter: null,
      attempts, updatedAt: new Date(),
    }, { merge: true });
    return { ref, task: { id: task.id, ...current }, pendingDeviceIds: pendingIds, attempts };
  });
}

async function deliver(uid, task, kind, devices, fallbackTimeZone, now = new Date()) {
  const version = deadlineVersion(task, fallbackTimeZone);
  const claimed = await claimDelivery(uid, task, kind, version, fallbackTimeZone, devices);
  if (!claimed) return false;
  const { ref, task: freshTask, pendingDeviceIds: pendingIds, attempts } = claimed;
  const pending = new Set(pendingIds);
  const targets = devices.filter((device) => pending.has(device.ref.id));
  if (!targets.length) {
    await ref.set({ state: 'cancelled', pendingDeviceIds: [], leaseUntil: null, updatedAt: new Date() }, { merge: true });
    return false;
  }
  const [title, body] = notificationContent(kind, freshTask, now, fallbackTimeZone);
  try {
    const result = await sendToDevices(targets, {
      title, body,
      url: `${appBaseUrl()}/tasks?taskId=${encodeURIComponent(freshTask.id)}`,
      tag: `${freshTask.id}-${kind}-${version.slice(0, 12)}`,
    });
    const outcome = deliveryOutcome(result, attempts, MAX_ATTEMPTS);
    const recordAfterSend = (await ref.get()).data() || {};
    await ref.set({
      state: outcome.state,
      sentCount: (recordAfterSend.sentCount || 0) + result.sent,
      failedCount: result.failed,
      pendingDeviceIds: outcome.pendingDeviceIds,
      sentAt: result.sent > 0 ? new Date() : null,
      retryAfter: outcome.retry ? new Date(Date.now() + RETRY_DELAY_MS) : null,
      leaseUntil: null, updatedAt: new Date(),
    }, { merge: true });
    return result.sent > 0;
  } catch (error) {
    const latest = (await ref.get()).data() || {};
    const exhausted = (latest.attempts || 1) >= MAX_ATTEMPTS;
    await ref.set({ state: exhausted ? 'failed' : 'retry', retryAfter: exhausted ? null : new Date(Date.now() + RETRY_DELAY_MS), leaseUntil: null, errorCode: String(error.code || 'send-failed').slice(0, 80), updatedAt: new Date() }, { merge: true }).catch(() => {});
    throw error;
  }
}

async function registeredDevices(uid) {
  const snapshot = await adminDb.collection(`users/${uid}/notificationDevices`).get();
  return snapshot.docs.map((deviceDoc) => ({ ref: deviceDoc.ref, ...deviceDoc.data() })).filter((device) => device.token);
}

async function runReminders() {
  const now = new Date();
  let scanned = 0;
  let sent = 0;
  const enabledUsers = await adminDb.collection('users').where('pushNotificationsEnabled', '==', true).get();
  const users = enabledUsers.docs;
  for (let offset = 0; offset < users.length; offset += 20) {
    const results = await Promise.all(users.slice(offset, offset + 20).map(async (userSnapshot) => {
      const uid = userSnapshot.id;
      const preferenceSnapshot = await adminDb.doc(`users/${uid}/notificationPreferences/settings`).get();
      if (!preferenceSnapshot.exists || !preferenceSnapshot.data().enabled) return { scanned: 0, sent: 0 };
      const rawPreferences = preferenceSnapshot.data();
      const timezone = typeof rawPreferences.timezone === 'string' ? rawPreferences.timezone : 'UTC';
      const taskSnapshot = await adminDb.collection('tasks').where('userId', '==', uid).get();
      const candidates = [];
      for (const taskDoc of taskSnapshot.docs) {
        const task = { id: taskDoc.id, ...taskDoc.data() };
        if (task.status === 'Completed' || !task.dueDate) continue;
        const kinds = eligibleReminderKinds(task, rawPreferences, now, timezone);
        if (kinds.length) candidates.push({ task, kinds });
      }
      const devices = candidates.length ? await registeredDevices(uid) : [];
      if (devices.length) {
        for (const candidate of candidates) {
          for (const kind of candidate.kinds) if (await deliver(uid, candidate.task, kind, devices, timezone, now)) sent += 1;
        }
      }
      return { scanned: taskSnapshot.size, sent: 0 };
    }));
    results.forEach((result) => { scanned += result.scanned; });
  }
  return { scanned, sent };
}

async function runRetries() {
  const now = Date.now();
  const retrySnapshot = await adminDb.collection('notificationDeliveryLogs').where('state', '==', 'retry').get();
  let retried = 0;
  for (const logDoc of retrySnapshot.docs) {
    const record = logDoc.data();
    if ((record.retryAfter?.toMillis?.() || 0) > now || !record.uid || !record.taskId || !record.kind) continue;
    const [userSnapshot, preferenceSnapshot, taskSnapshot] = await Promise.all([
      adminDb.doc(`users/${record.uid}`).get(),
      adminDb.doc(`users/${record.uid}/notificationPreferences/settings`).get(),
      adminDb.doc(`tasks/${record.taskId}`).get(),
    ]);
    if (!userSnapshot.exists || userSnapshot.data().pushNotificationsEnabled !== true || !preferenceSnapshot.exists || !preferenceSnapshot.data().enabled || !taskSnapshot.exists) {
      await logDoc.ref.set({ state: 'cancelled', pendingDeviceIds: [], retryAfter: null, leaseUntil: null, updatedAt: new Date() }, { merge: true });
      continue;
    }
    const rawPreferences = preferenceSnapshot.data();
    if (!reminderTypeEnabled(record.kind, rawPreferences)) {
      await logDoc.ref.set({ state: 'cancelled', pendingDeviceIds: [], retryAfter: null, leaseUntil: null, updatedAt: new Date() }, { merge: true });
      continue;
    }
    const task = { id: taskSnapshot.id, ...taskSnapshot.data() };
    const timezone = typeof rawPreferences.timezone === 'string' ? rawPreferences.timezone : 'UTC';
    if (task.status === 'Completed' || deadlineVersion(task, timezone) !== record.deadlineVersion) {
      await logDoc.ref.set({ state: 'cancelled', pendingDeviceIds: [], retryAfter: null, leaseUntil: null, updatedAt: new Date() }, { merge: true });
      continue;
    }
    const devices = await registeredDevices(record.uid);
    if (!devices.length) {
      await logDoc.ref.set({ state: 'cancelled', pendingDeviceIds: [], retryAfter: null, leaseUntil: null, updatedAt: new Date() }, { merge: true });
      continue;
    }
    if (await deliver(record.uid, task, record.kind, devices, timezone)) retried += 1;
  }
  return retried;
}

export const POST = handleSchedule(async (metadata) => {
  const result = await runReminders();
  const retried = await runRetries();
  console.info('TaskMate smart reminder run completed.', { schedule: metadata.name, scanned: result.scanned, sent: result.sent, retried });
});
