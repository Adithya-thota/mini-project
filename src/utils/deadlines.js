const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

function partsAt(timeZone, epochMs) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(epochMs));
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
}

export function localDateTimeToEpoch(dateKey, time, timeZone = 'UTC') {
  const dateMatch = DATE_RE.exec(dateKey || '');
  const timeMatch = TIME_RE.exec(time || '');
  if (!dateMatch || !timeMatch) return null;
  const [, year, month, day] = dateMatch.map(Number);
  const [, hour, minute] = timeMatch.map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const normalizedDate = new Date(Date.UTC(year, month - 1, day));
  if (normalizedDate.getUTCFullYear() !== year || normalizedDate.getUTCMonth() !== month - 1 || normalizedDate.getUTCDate() !== day) return null;
  const wallTime = Date.UTC(year, month - 1, day, hour, minute);
  const validZone = (() => { try { new Intl.DateTimeFormat('en', { timeZone }).format(); return timeZone; } catch { return 'UTC'; } })();
  const offsets = new Set();
  for (const delta of [-36, -24, -12, 0, 12, 24, 36]) {
    const instant = wallTime + delta * 60 * 60 * 1000;
    const local = partsAt(validZone, instant);
    offsets.add(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second) - instant);
  }
  const candidates = [...offsets].map((offset) => wallTime - offset).map((instant) => {
    const local = partsAt(validZone, instant);
    const localWallTime = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute);
    return { instant, localWallTime };
  });
  const exact = candidates.filter((candidate) => candidate.localWallTime === wallTime).sort((a, b) => a.instant - b.instant);
  if (exact.length) return exact[0].instant;
  // A requested wall time can fall inside a daylight-saving gap. Use the first
  // representable local minute after it instead of shifting the calendar date.
  const after = candidates.filter((candidate) => candidate.localWallTime > wallTime).sort((a, b) => a.localWallTime - b.localWallTime || a.instant - b.instant);
  if (after.length) return after[0].instant;
  return candidates.sort((a, b) => b.localWallTime - a.localWallTime)[0]?.instant ?? null;
}

export function localDateKeyAt(epochMs = Date.now(), timeZone = 'UTC') {
  try {
    const parts = partsAt(timeZone, epochMs);
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  } catch {
    const parts = partsAt('UTC', epochMs);
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  }
}

export function taskDeadlineEpoch(task, fallbackTimeZone = 'UTC') {
  if (!DATE_RE.test(task?.dueDate || '')) return null;
  const [dueYear, dueMonth, dueDay] = task.dueDate.split('-').map(Number);
  const normalizedDueDate = new Date(Date.UTC(dueYear, dueMonth - 1, dueDay));
  if (normalizedDueDate.getUTCFullYear() !== dueYear || normalizedDueDate.getUTCMonth() !== dueMonth - 1 || normalizedDueDate.getUTCDate() !== dueDay) return null;
  const timeZone = task.timezone || fallbackTimeZone || 'UTC';
  if (TIME_RE.test(task.dueTime || '')) return localDateTimeToEpoch(task.dueDate, task.dueTime, timeZone);
  const nextDate = new Date(Date.UTC(dueYear, dueMonth - 1, dueDay + 1));
  const nextKey = `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, '0')}-${String(nextDate.getUTCDate()).padStart(2, '0')}`;
  return localDateTimeToEpoch(nextKey, '00:00', timeZone);
}

export function formatDeadline(task, formatDate) {
  const date = formatDate(task?.dueDate);
  return task?.dueTime ? `${date} · ${task.dueTime}` : date;
}
