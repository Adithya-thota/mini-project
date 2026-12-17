import assert from 'node:assert/strict';
import test from 'node:test';
import { canModifyHabitDate, formatHabitDate, habitActiveOnDate, habitDateFromKey, habitDateKey, habitMonthGrid, habitMonthKey, mondayIndexForHabitDate, shiftHabitDate, shiftHabitMonth, summarizeHabitDate, summarizeHabitMonth } from '../src/utils/habitDates.js';

test('habit day key follows Asia/Kolkata across UTC date boundaries', () => {
  assert.equal(habitDateKey(new Date('2026-12-16T18:45:00.000Z')), '2026-12-17');
  assert.equal(habitDateKey(new Date('2026-12-17T18:30:00.000Z')), '2026-12-18');
});

test('habit date navigation handles month, year, and leap-year transitions', () => {
  assert.equal(shiftHabitDate('2024-02-28', 1), '2024-02-29');
  assert.equal(shiftHabitDate('2024-02-29', 1), '2024-03-01');
  assert.equal(shiftHabitDate('2025-12-31', 1), '2026-01-01');
  assert.equal(habitDateFromKey('2025-02-29'), null);
});

test('only the Asia/Kolkata current date can be modified', () => {
  const now = new Date('2026-12-16T18:45:00.000Z');
  assert.equal(canModifyHabitDate('2026-12-17', now), true);
  assert.equal(canModifyHabitDate('2026-12-16', now), false);
  assert.equal(canModifyHabitDate('2026-12-18', now), false);
});

test('habit weekday and display helpers use the stored calendar date', () => {
  assert.equal(mondayIndexForHabitDate('2026-12-14'), 0);
  assert.equal(mondayIndexForHabitDate('2026-12-20'), 6);
  assert.match(formatHabitDate('2026-12-17'), /17/);
});

test('month navigation and grids cover full months Monday first, including leap day', () => {
  assert.equal(shiftHabitMonth('2026-01', -1), '2025-12');
  assert.equal(shiftHabitMonth('2026-12', 1), '2027-01');
  const grid = habitMonthGrid('2024-02');
  assert.equal(grid[0], '2024-01-29');
  assert.equal(mondayIndexForHabitDate(grid[0]), 0);
  assert.equal(grid.includes('2024-02-29'), true);
  assert.equal(grid.length % 7, 0);
  assert.equal(habitMonthKey('2024-02-29'), '2024-02');
});

test('monthly summaries count only scheduled dates during a habit active period and through today', () => {
  const habits = [
    { id: 'daily', name: 'Daily', frequency: 'Daily', createdAt: new Date('2026-11-30T18:30:00.000Z') },
    { id: 'archived', name: 'Archived', frequency: 'Daily', active: false, createdAt: new Date('2026-11-30T18:30:00.000Z'), deletedAt: new Date('2026-12-02T10:00:00.000Z') },
    { id: 'future', name: 'Future', frequency: 'Daily', createdAt: new Date('2026-12-04T18:30:00.000Z') },
  ];
  assert.equal(habitActiveOnDate(habits[1], '2026-12-02'), true);
  assert.equal(habitActiveOnDate(habits[1], '2026-12-03'), false);
  const completions = [
    { habitId: 'daily', date: '2026-12-01', completed: true },
    { habitId: 'daily', date: '2026-12-03', completed: true },
    { habitId: 'archived', date: '2026-12-01', completed: true },
  ];
  const summary = summarizeHabitMonth(habits, completions, '2026-12', '2026-12-03');
  assert.deepEqual({ total: summary.total, completed: summary.completed, missed: summary.missed, percent: summary.percent }, { total: 5, completed: 3, missed: 2, percent: 60 });
  assert.deepEqual(summary.habits.map(({ habit }) => habit.id).sort(), ['archived', 'daily']);
});

test('monthly summaries follow recorded schedule changes', () => {
  const habit = { id: 'schedule', frequency: 'Selected weekdays', days: [0], scheduleHistory: [
    { effectiveFrom: '2026-12-01', frequency: 'Daily', days: [0, 1, 2, 3, 4, 5, 6] },
    { effectiveFrom: '2026-12-03', frequency: 'Selected weekdays', days: [3] },
  ] };
  const result = summarizeHabitMonth([habit], [], '2026-12', '2026-12-05');
  assert.equal(result.total, 3);
});

test('past, current, and future day summaries preserve counts without marking future habits missed', () => {
  const habits = [{ id: 'wake', frequency: 'Daily' }, { id: 'study', frequency: 'Daily' }];
  const today = '2026-12-17';
  const pastEntries = [{ habitId: 'wake', date: '2026-12-16', completed: true }];
  const past = summarizeHabitDate(habits, pastEntries, '2026-12-16', today);
  assert.equal(past.countLabel, '1/2');
  assert.deepEqual(past.completed.map((habit) => habit.id), ['wake']);
  assert.deepEqual(past.notCompleted.map((habit) => habit.id), ['study']);

  assert.equal(summarizeHabitDate(habits, [], today, today).countLabel, '0/2');
  assert.equal(summarizeHabitDate(habits, [{ habitId: 'wake', date: today, completed: true }], today, today).countLabel, '1/2');
  assert.equal(summarizeHabitDate(habits, [{ habitId: 'wake', date: today, completed: true }, { habitId: 'study', date: today, completed: true }], today, today).countLabel, '2/2');

  const future = summarizeHabitDate(habits, [], '2026-12-18', today);
  assert.equal(future.upcoming, true);
  assert.equal(future.countLabel, '');
  assert.equal(future.scheduled.length, 2);
  assert.deepEqual(future.notCompleted, []);
});
