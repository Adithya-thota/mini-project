export const HABIT_TIME_ZONE = 'Asia/Kolkata';

export function habitDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: HABIT_TIME_ZONE,
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function canModifyHabitDate(dateKey, now = new Date()) {
  return dateKey === habitDateKey(now);
}

export function habitDateFromKey(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey || '');
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

export function shiftHabitDate(dateKey, amount) {
  const date = habitDateFromKey(dateKey);
  if (!date) return '';
  date.setUTCDate(date.getUTCDate() + amount);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function formatHabitDate(dateKey, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const date = habitDateFromKey(dateKey);
  return date ? new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(date) : dateKey;
}

export function mondayIndexForHabitDate(dateKey) {
  const date = habitDateFromKey(dateKey);
  return date ? (date.getUTCDay() + 6) % 7 : -1;
}

export function habitMonthKey(dateKey = habitDateKey()) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey.slice(0, 7) : habitDateKey().slice(0, 7);
}

export function shiftHabitMonth(monthKey, offset) {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey || '');
  if (!match) return habitMonthKey();
  const [, year, month] = match.map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function habitMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 15, 12)));
}

export function habitMonthDates(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`);
}

export function habitMonthGrid(monthKey) {
  const dates = habitMonthDates(monthKey);
  const start = shiftHabitDate(dates[0], -mondayIndexForHabitDate(dates[0]));
  const cellCount = Math.ceil((mondayIndexForHabitDate(dates[0]) + dates.length) / 7) * 7;
  return Array.from({ length: cellCount }, (_, index) => shiftHabitDate(start, index));
}

function habitDateForTimestamp(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = value?.toDate?.() || (value instanceof Date ? value : null);
  return date ? habitDateKey(date) : '';
}

export function habitActiveOnDate(habit, dateKey) {
  const createdDate = habitDateForTimestamp(habit.createdAt);
  const deletedDate = habitDateForTimestamp(habit.deletedAt);
  if (createdDate && dateKey < createdDate) return false;
  if (deletedDate && dateKey > deletedDate) return false;
  if (habit.active === false && !deletedDate) return false;
  return true;
}

export function isHabitScheduled(habit, dateKey) {
  const historicalSchedules = [...(habit.scheduleHistory || [])].sort((a, b) => (a.effectiveFrom || '').localeCompare(b.effectiveFrom || ''));
  let schedule = habit;
  for (const item of historicalSchedules) {
    if (item.effectiveFrom && item.effectiveFrom <= dateKey) schedule = item;
  }
  return schedule.frequency === 'Daily' || (schedule.days || []).includes(mondayIndexForHabitDate(dateKey));
}

export function summarizeHabitDate(habits, completions, dateKey, today = habitDateKey()) {
  const upcoming = dateKey > today;
  const scheduled = habits.filter((habit) => habitActiveOnDate(habit, dateKey) && isHabitScheduled(habit, dateKey));
  const completed = upcoming ? [] : scheduled.filter((habit) => completions.some((entry) => entry.habitId === habit.id && entry.date === dateKey && entry.completed));
  const notCompleted = upcoming ? [] : scheduled.filter((habit) => !completions.some((entry) => entry.habitId === habit.id && entry.date === dateKey && entry.completed));
  return { upcoming, scheduled, completed, notCompleted, countLabel: upcoming || scheduled.length === 0 ? '' : `${completed.length}/${scheduled.length}` };
}

export function summarizeHabitMonth(habits, completions, monthKey, today = habitDateKey()) {
  const dates = habitMonthDates(monthKey);
  const perHabit = habits.map((habit) => {
    const eligibleDates = dates.filter((date) => date <= today && habitActiveOnDate(habit, date) && isHabitScheduled(habit, date));
    const completedDates = new Set(completions.filter((entry) => entry.habitId === habit.id && entry.completed).map((entry) => entry.date));
    const completed = eligibleDates.filter((date) => completedDates.has(date)).length;
    const total = eligibleDates.length;
    return { habit, total, completed, missed: total - completed, percent: total ? Math.round(completed / total * 100) : 0 };
  }).filter((item) => item.total > 0);
  const total = perHabit.reduce((sum, item) => sum + item.total, 0);
  const completed = perHabit.reduce((sum, item) => sum + item.completed, 0);
  return { habits: perHabit, total, completed, missed: total - completed, percent: total ? Math.round(completed / total * 100) : 0 };
}
