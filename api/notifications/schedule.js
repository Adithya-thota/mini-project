import { createHash } from 'node:crypto';
import { appBaseUrl, adminDb } from '../_lib/firebaseAdmin.js';
import { sendToDevices } from '../_lib/firebaseAdmin.js';
import { handleSchedule } from '@vercel/schedules';

const DAY_MS = 24 * 60 * 60 * 1000;

function dateKey(date) { return date.toISOString().slice(0, 10); }
function shiftDate(key, days) {
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return dateKey(date);
}
function differenceDays(first, second) { return Math.round((Date.parse(`${first}T00:00:00Z`) - Date.parse(`${second}T00:00:00Z`)) / DAY_MS); }
function reminderDateForWindow(today, localTime, reminderTime) {
  const [hour, minute] = String(reminderTime || '09:00').split(':').map(Number);
  const [localHour, localMinute] = localTime.split(':').map(Number);
  const scheduledMinute = hour * 60 + minute;
  const currentMinute = localHour * 60 + localMinute;
  const elapsed = (currentMinute - scheduledMinute + 1440) % 1440;
  if (elapsed >= 30) return null;
  return currentMinute < scheduledMinute ? shiftDate(today, -1) : today;
}
function localParts(timeZone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  } catch {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  }
}
function claimId(uid, taskId, dueDate, kind, bucket = '') {
  return createHash('sha256').update([uid, taskId, dueDate, kind, bucket].join('|')).digest('hex');
}

async function claimDelivery(id, uid, taskId, dueDate) {
  const ref = adminDb.doc(`notificationDeliveryLogs/${id}`);
  const taskRef = adminDb.doc(`tasks/${taskId}`);
  const now = Date.now();
  return adminDb.runTransaction(async (transaction) => {
    const taskSnapshot = await transaction.get(taskRef);
    if (!taskSnapshot.exists || taskSnapshot.data().userId !== uid || taskSnapshot.data().dueDate !== dueDate || taskSnapshot.data().status === 'Completed') return null;
    const snapshot = await transaction.get(ref);
    const record = snapshot.data() || {};
    const lease = record.leaseUntil?.toMillis?.() || 0;
    const retryAfter = record.retryAfter?.toMillis?.() || 0;
    if (record.state === 'sent' || lease > now || retryAfter > now) return null;
    transaction.set(ref, { state: 'sending', leaseUntil: new Date(now + 20 * 60 * 1000), attempts: (record.attempts || 0) + 1, updatedAt: new Date() }, { merge: true });
    return { ref, task: { id: taskId, ...taskSnapshot.data() } };
  });
}

async function deliver(uid, task, kind, devices, bucket = '') {
  const logId = claimId(uid, task.id, task.dueDate, kind, bucket);
  const claimed = await claimDelivery(logId, uid, task.id, task.dueDate);
  if (!claimed) return false;
  const { ref: logRef, task: freshTask } = claimed;
  const title = kind === 'day-before' ? 'Deadline tomorrow' : kind === 'due-date' ? 'Task due today' : 'Overdue task reminder';
  const body = kind === 'day-before' ? `“${freshTask.title}” is due tomorrow.` : kind === 'due-date' ? `“${freshTask.title}” is due today.` : `“${freshTask.title}” is overdue. Open TaskMate to review it.`;
  try {
    const result = await sendToDevices(devices, { title, body, url: `${appBaseUrl()}/tasks?taskId=${encodeURIComponent(task.id)}`, tag: task.id });
    await logRef.set({ state: result.sent ? 'sent' : 'retry', sentCount: result.sent, failedCount: result.failed, sentAt: result.sent ? new Date() : null, retryAfter: result.sent ? null : new Date(Date.now() + 60 * 60 * 1000), leaseUntil: null, updatedAt: new Date() }, { merge: true });
    return result.sent > 0;
  } catch (error) {
    await logRef.set({ state: 'retry', retryAfter: new Date(Date.now() + 60 * 60 * 1000), leaseUntil: null, errorCode: String(error.code || 'send-failed').slice(0, 80), updatedAt: new Date() }, { merge: true }).catch(() => {});
    throw error;
  }
}

async function runReminders() {
  const now = new Date();
  let scanned = 0;
  let sent = 0;
  const enabledUsers = await adminDb.collection('users').where('pushNotificationsEnabled', '==', true).get();
  const users = enabledUsers.docs;
  for (let offset = 0; offset < users.length; offset += 20) {
    const batchResults = await Promise.all(users.slice(offset, offset + 20).map(async (userSnapshot) => {
      const uid = userSnapshot.id;
      const preferenceSnapshot = await adminDb.doc(`users/${uid}/notificationPreferences/settings`).get();
      if (!preferenceSnapshot.exists || !preferenceSnapshot.data().enabled) return { scanned: 0, sent: 0 };
      const preferences = preferenceSnapshot.data();
      const timezone = typeof preferences.timezone === 'string' ? preferences.timezone : 'UTC';
      const local = localParts(timezone, now);
      const today = `${local.year}-${local.month}-${local.day}`;
      const localTime = `${local.hour}:${local.minute}`;
      const reminderDate = reminderDateForWindow(today, localTime, preferences.reminderTime);
      if (!reminderDate) return { scanned: 0, sent: 0 };
      const taskSnapshot = await adminDb.collection('tasks').where('userId', '==', uid).get();
      const candidates = [];
      let userScanned = 0;
      for (const taskDoc of taskSnapshot.docs) {
        const task = { id: taskDoc.id, ...taskDoc.data() };
        if (!task.dueDate || task.status === 'Completed' || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) continue;
        const overdueDays = differenceDays(reminderDate, task.dueDate);
        const dayBefore = preferences.reminderDayBefore && shiftDate(task.dueDate, -1) === reminderDate;
        const dueToday = preferences.reminderDueDate && task.dueDate === reminderDate;
        const maxDays = [3, 7, 14, 30].includes(preferences.overdueMaxDays) ? preferences.overdueMaxDays : 7;
        const frequency = preferences.overdueFrequency === 'weekly' ? 'weekly' : 'daily';
        const dueOverdueReminder = frequency === 'daily' ? overdueDays > 0 : overdueDays > 0 && overdueDays % 7 === 1;
        const overdue = preferences.overdueEnabled && dueOverdueReminder && overdueDays <= maxDays;
        if (dayBefore || dueToday || overdue) candidates.push({ task, dayBefore, dueToday, overdue, overdueDays, frequency });
        userScanned += 1;
      }
      if (!candidates.length) return { scanned: userScanned, sent: 0 };
      const deviceSnapshot = await adminDb.collection(`users/${uid}/notificationDevices`).get();
      const devices = deviceSnapshot.docs.map((deviceDoc) => ({ ref: deviceDoc.ref, ...deviceDoc.data() })).filter((device) => device.token);
      if (!devices.length) return { scanned: userScanned, sent: 0 };
      let userSent = 0;
      for (const candidate of candidates) {
        const { task, dayBefore, dueToday, overdue, overdueDays, frequency } = candidate;
        if (dayBefore) userSent += Number(await deliver(uid, task, 'day-before', devices));
        if (dueToday) userSent += Number(await deliver(uid, task, 'due-date', devices));
        if (overdue) {
          const bucket = frequency === 'weekly' ? String(Math.floor((overdueDays - 1) / 7)) : reminderDate;
          userSent += Number(await deliver(uid, task, 'overdue', devices, bucket));
        }
      }
      return { scanned: userScanned, sent: userSent };
    }));
    batchResults.forEach((result) => { scanned += result.scanned; sent += result.sent; });
  }
  return { scanned, sent };
}

export const POST = handleSchedule(async (metadata) => {
  const result = await runReminders();
  console.info('TaskMate deadline reminder run completed.', { schedule: metadata.name, scanned: result.scanned, sent: result.sent });
});
