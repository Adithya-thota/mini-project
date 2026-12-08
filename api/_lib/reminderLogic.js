import { createHash } from 'node:crypto';
import { localDateKeyAt, taskDeadlineEpoch } from '../../src/utils/deadlines.js';

export const REMINDER_WINDOW_MS = 12 * 60 * 1000;
export const REMINDER_TYPES = [
  { kind: 'one-day-before', key: 'reminderOneDayBefore', label: 'one day' , leadMs: 24 * 60 * 60 * 1000 },
  { kind: 'one-hour-before', key: 'reminderOneHourBefore', label: 'one hour', leadMs: 60 * 60 * 1000 },
  { kind: 'fifteen-minutes-before', key: 'reminderFifteenMinutesBefore', label: '15 minutes', leadMs: 15 * 60 * 1000 },
  { kind: 'overdue', key: 'reminderOverdue', label: 'overdue', leadMs: 0 },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function reminderPreferences(data = {}) {
  return {
    reminderOneDayBefore: data.reminderOneDayBefore ?? data.reminderDayBefore ?? true,
    reminderOneHourBefore: data.reminderOneHourBefore ?? true,
    reminderFifteenMinutesBefore: data.reminderFifteenMinutesBefore ?? true,
    reminderOverdue: data.reminderOverdue ?? data.overdueEnabled ?? true,
  };
}

export function reminderTypeEnabled(kind, data = {}) {
  if (kind === 'legacy-due-date') return data.reminderDueDate === true;
  const key = {
    'one-day-before': 'reminderOneDayBefore',
    'one-hour-before': 'reminderOneHourBefore',
    'fifteen-minutes-before': 'reminderFifteenMinutesBefore',
    overdue: 'reminderOverdue',
  }[kind];
  return key ? reminderPreferences(data)[key] : false;
}

export function deadlineVersion(task, fallbackTimeZone = 'UTC') {
  return createHash('sha256').update([
    task.dueDate || '',
    TIME_RE.test(task.dueTime || '') ? task.dueTime : 'date-only',
    task.timezone || fallbackTimeZone || 'UTC',
  ].join('|')).digest('hex');
}

export function taskMatchesDelivery(task, uid, version, fallbackTimeZone = 'UTC') {
  return Boolean(task && task.userId === uid && task.status !== 'Completed' && deadlineVersion(task, fallbackTimeZone) === version);
}

export function deliveryId(uid, taskId, version, kind) {
  return createHash('sha256').update([uid, taskId, version, kind].join('|')).digest('hex');
}

function millis(value) { return value?.toMillis?.() ?? (value instanceof Date ? value.getTime() : Number(value) || 0); }

export function canClaimDelivery(record = {}, now = Date.now(), maxAttempts = 5) {
  return !['sent', 'cancelled', 'failed'].includes(record.state)
    && millis(record.leaseUntil) <= now
    && millis(record.retryAfter) <= now
    && (record.attempts || 0) < maxAttempts;
}

export function pendingDeviceIds(record = {}, availableIds = []) {
  return (Array.isArray(record.pendingDeviceIds) ? record.pendingDeviceIds : availableIds).filter((id) => availableIds.includes(id));
}

export function deliveryOutcome(result, attempts, maxAttempts = 5) {
  if (!result.failed) return { state: 'sent', pendingDeviceIds: [], retry: false };
  if (attempts >= maxAttempts) return { state: 'failed', pendingDeviceIds: [], retry: false };
  return { state: 'retry', pendingDeviceIds: result.failedDeviceIds || [], retry: true };
}

export function eligibleReminderKinds(task, rawPreferences, now = new Date(), fallbackTimeZone = 'UTC') {
  if (!DATE_RE.test(task?.dueDate || '') || task.status === 'Completed') return [];
  const preferences = reminderPreferences(rawPreferences);
  const timeZone = task.timezone || fallbackTimeZone || 'UTC';
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const kinds = [];
  const hasDueTime = TIME_RE.test(task.dueTime || '');

  if (hasDueTime) {
    const deadline = taskDeadlineEpoch(task, timeZone);
    if (deadline == null) return [];
    const remaining = deadline - nowMs;
    for (const type of REMINDER_TYPES.slice(0, 3)) {
      if (preferences[type.key] && remaining <= type.leadMs && remaining > type.leadMs - REMINDER_WINDOW_MS) kinds.push(type.kind);
    }
    if (preferences.reminderOverdue && nowMs >= deadline) kinds.push('overdue');
    return kinds;
  }

  // Date-only legacy tasks keep calendar-based reminders without assigning a
  // fabricated deadline time. They become overdue at the start of the next
  // local calendar date.
  const today = localDateKeyAt(nowMs, timeZone);
  const due = task.dueDate;
  const [year, month, day] = due.split('-').map(Number);
  const previous = new Date(Date.UTC(year, month - 1, day - 1));
  const dayBefore = `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, '0')}-${String(previous.getUTCDate()).padStart(2, '0')}`;
  if (preferences.reminderOneDayBefore && today === dayBefore) kinds.push('one-day-before');
  if (rawPreferences.reminderDueDate === true && today === due) kinds.push('legacy-due-date');
  if (preferences.reminderOverdue && today > due) kinds.push('overdue');
  return kinds;
}

export function notificationContent(kind, task) {
  const title = String(task.title || 'Your task').trim().slice(0, 100) || 'Your task';
  const messages = {
    'one-day-before': [`Deadline tomorrow · ${title}`, `Your ${title} is due tomorrow. Start preparing!`],
    'one-hour-before': [`Due in 1 hour · ${title}`, `Your ${title} is due in 1 hour. Make sure you finish it!`],
    'fifteen-minutes-before': [`Due in 15 minutes · ${title}`, `Only 15 minutes left to complete ${title}!`],
    'legacy-due-date': [`Deadline today · ${title}`, `Your ${title} is due today. Open TaskMate to review it.`],
    overdue: [`Overdue · ${title}`, `${title} is overdue. Update its status or deadline.`],
  };
  return messages[kind] || [`${title} deadline reminder`, 'Open TaskMate to review this task.'];
}
