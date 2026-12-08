import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlineVersion, deliveryId, deliveryOutcome, canClaimDelivery, eligibleReminderKinds, notificationContent, pendingDeviceIds, reminderPreferences, taskMatchesDelivery } from '../api/_lib/reminderLogic.js';
import { localDateTimeToEpoch } from '../src/utils/deadlines.js';

const enabled = {
  reminderOneDayBefore: true,
  reminderOneHourBefore: true,
  reminderFifteenMinutesBefore: true,
  reminderOverdue: true,
};
const timedTask = (dueTime = '12:00', overrides = {}) => ({
  id: 'test-task', userId: 'test-user', dueDate: '2026-04-11', dueTime, timezone: 'UTC', status: 'Pending', title: 'DBMS Assignment', ...overrides,
});
const instant = (value) => new Date(value);

test('one-day reminders tolerate 15-minute cadence plus 15-minute jitter', () => {
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-10T11:29:00Z')), ['one-day-before']);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-10T11:30:00Z')), ['one-day-before']);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-10T12:00:00Z')), []);
});

test('one-hour reminder delivery window accounts for Vercel jitter', () => {
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T10:29:00Z')), ['one-hour-before']);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T10:30:00Z')), ['one-hour-before']);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T11:00:00Z')), []);
});

test('15-minute reminders widen before the deadline without firing after it', () => {
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T11:29:00Z')), ['fifteen-minutes-before']);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T11:15:00Z')), []);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T11:59:00Z')), ['fifteen-minutes-before']);
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T12:00:00Z')), ['overdue']);
});

test('selects one overdue reminder after a timed deadline', () => {
  assert.deepEqual(eligibleReminderKinds(timedTask(), enabled, instant('2026-04-11T12:00:00Z')), ['overdue']);
});

test('completed tasks are excluded from every reminder type', () => {
  assert.deepEqual(eligibleReminderKinds(timedTask('12:00', { status: 'Completed' }), enabled, instant('2026-04-10T12:00:00Z')), []);
});

test('date-only legacy tasks keep local-day reminders without hour or minute reminders', () => {
  const task = timedTask('', { dueDate: '2026-04-11', dueTime: undefined, timezone: 'America/Los_Angeles' });
  assert.deepEqual(eligibleReminderKinds(task, enabled, instant('2026-04-10T18:00:00Z')), ['one-day-before']);
  assert.deepEqual(eligibleReminderKinds(task, enabled, instant('2026-04-11T18:00:00Z')), []);
  assert.deepEqual(eligibleReminderKinds(task, { ...enabled, reminderDueDate: true }, instant('2026-04-11T18:00:00Z')), ['legacy-due-date']);
  assert.deepEqual(eligibleReminderKinds(task, enabled, instant('2026-04-12T08:00:00Z')), ['overdue']);
});

test('interprets the same wall-clock deadline in each task timezone', () => {
  const indiaDeadline = localDateTimeToEpoch('2026-04-11', '09:00', 'Asia/Kolkata');
  const laDeadline = localDateTimeToEpoch('2026-04-11', '09:00', 'America/Los_Angeles');
  assert.equal(new Date(indiaDeadline).toISOString(), '2026-04-11T03:30:00.000Z');
  assert.equal(new Date(laDeadline).toISOString(), '2026-04-11T16:00:00.000Z');
});

test('pre-deadline notification copy reflects actual delivery time', () => {
  assert.deepEqual(notificationContent('fifteen-minutes-before', timedTask(), instant('2026-04-11T11:29:00Z'), 'UTC'), [
    '15-minute reminder · DBMS Assignment', 'DBMS Assignment is due in about 31 minutes.',
  ]);
});

test('disabled reminder types are skipped and old explicit choices are retained', () => {
  const cases = [
    ['reminderOneDayBefore', instant('2026-04-10T11:30:00Z')],
    ['reminderOneHourBefore', instant('2026-04-11T10:30:00Z')],
    ['reminderFifteenMinutesBefore', instant('2026-04-11T11:45:00Z')],
    ['reminderOverdue', instant('2026-04-11T12:00:00Z')],
  ];
  for (const [key, time] of cases) assert.deepEqual(eligibleReminderKinds(timedTask(), { ...enabled, [key]: false }, time), []);
  assert.deepEqual(reminderPreferences({ reminderDayBefore: false, overdueEnabled: false }), {
    reminderOneDayBefore: false, reminderOneHourBefore: true, reminderFifteenMinutesBefore: true, reminderOverdue: false,
  });
});

test('deadline changes produce a new delivery identity and invalidate old candidates', () => {
  const original = timedTask('12:00');
  const changed = timedTask('13:00');
  const oldVersion = deadlineVersion(original, 'UTC');
  const newVersion = deadlineVersion(changed, 'UTC');
  assert.notEqual(oldVersion, newVersion);
  assert.notEqual(deliveryId('u1', original.id, oldVersion, 'one-hour-before'), deliveryId('u1', changed.id, newVersion, 'one-hour-before'));
  assert.deepEqual(eligibleReminderKinds(changed, enabled, instant('2026-04-11T11:00:00Z')), []);
  assert.equal(taskMatchesDelivery(changed, 'test-user', oldVersion, 'UTC'), false);
  assert.equal(taskMatchesDelivery(original, 'test-user', oldVersion, 'UTC'), true);
});

test('deleted or completed tasks cannot pass the final delivery claim check', () => {
  const task = timedTask();
  const version = deadlineVersion(task, 'UTC');
  assert.equal(taskMatchesDelivery(null, 'test-user', version, 'UTC'), false);
  assert.equal(taskMatchesDelivery({ ...task, status: 'Completed' }, 'test-user', version, 'UTC'), false);
  assert.equal(taskMatchesDelivery(task, 'another-user', version, 'UTC'), false);
});

test('delivery identity and claim policy suppress duplicate scheduler executions', () => {
  const id = deliveryId('u1', 'task1', 'version1', 'overdue');
  assert.equal(deliveryId('u1', 'task1', 'version1', 'overdue'), id);
  assert.equal(canClaimDelivery({ state: 'sent' }), false);
  assert.equal(canClaimDelivery({ state: 'sending', leaseUntil: new Date(2000) }, 1000), false);
  assert.equal(canClaimDelivery({ state: 'retry', retryAfter: new Date(2000) }, 1000), false);
  assert.equal(canClaimDelivery({ state: 'retry', retryAfter: new Date(500) }, 1000), true);
});

test('multiple devices use one logical delivery and retries target only failed devices', () => {
  const ids = pendingDeviceIds({}, ['desktop', 'phone']);
  assert.deepEqual(ids, ['desktop', 'phone']);
  const outcome = deliveryOutcome({ sent: 1, failed: 1, failedDeviceIds: ['phone'] }, 1);
  assert.deepEqual(outcome, { state: 'retry', pendingDeviceIds: ['phone'], retry: true });
  assert.deepEqual(pendingDeviceIds({ pendingDeviceIds: outcome.pendingDeviceIds }, ['desktop', 'phone']), ['phone']);
  assert.deepEqual(deliveryOutcome({ sent: 0, failed: 1, failedDeviceIds: ['phone'] }, 5), { state: 'failed', pendingDeviceIds: [], retry: false });
});
