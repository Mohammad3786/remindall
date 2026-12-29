import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  format,
  isBefore,
  isSameDay,
  parseISO,
  setHours,
  setMinutes,
  startOfDay,
  subDays,
} from 'date-fns';
import type { RecurrenceRule, Reminder } from '../types/reminder';

export function todayKey(now = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

export function toDateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function parseDateTime(dueDate: string | null, dueTime: string | null): Date | null {
  if (!dueDate) return null;
  const base = parseISO(dueDate);
  if (Number.isNaN(base.getTime())) return null;
  if (!dueTime) return startOfDay(base);
  const [hStr, mStr] = dueTime.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return startOfDay(base);
  return setMinutes(setHours(startOfDay(base), h), m);
}

export function formatTimeDisplay(dueTime: string | null): string {
  if (!dueTime) return '';
  const [hStr, mStr] = dueTime.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return dueTime;
  const d = setMinutes(setHours(new Date(), h), m);
  return format(d, 'h:mm a');
}

export function formatRelativeDate(dueDate: string | null, now = new Date()): string {
  if (!dueDate) return '';
  const parsed = parseISO(dueDate);
  if (Number.isNaN(parsed.getTime())) return dueDate;
  const diff = differenceInCalendarDays(startOfDay(parsed), startOfDay(now));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return format(parsed, 'EEEE');
  if (parsed.getFullYear() === now.getFullYear()) return format(parsed, 'MMM d');
  return format(parsed, 'MMM d, yyyy');
}

export function isOverdue(reminder: Reminder, now = new Date()): boolean {
  if (reminder.completed || !reminder.dueDate) return false;
  if (reminder.snoozedUntil) {
    const snooze = parseISO(reminder.snoozedUntil);
    if (!Number.isNaN(snooze.getTime()) && isBefore(now, snooze)) {
      return false;
    }
  }
  const dueDateObj = startOfDay(parseISO(reminder.dueDate));
  const todayObj = startOfDay(now);
  if (isBefore(dueDateObj, todayObj)) return true;
  if (isSameDay(dueDateObj, todayObj) && reminder.dueTime) {
    const dueDt = parseDateTime(reminder.dueDate, reminder.dueTime);
    return dueDt ? isBefore(dueDt, now) : false;
  }
  return false;
}

export function isDueToday(reminder: Reminder, now = new Date()): boolean {
  if (reminder.completed || !reminder.dueDate) return false;
  return reminder.dueDate === todayKey(now);
}

export type TimeBucket = 'overdue' | 'morning' | 'afternoon' | 'evening' | 'anytime';

export function getTimeBucket(reminder: Reminder, now = new Date()): TimeBucket {
  if (isOverdue(reminder, now)) return 'overdue';
  if (!reminder.dueTime) return 'anytime';
  const [hStr] = reminder.dueTime.split(':');
  const h = Number(hStr);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export function formatRecurrence(rule: RecurrenceRule): string {
  if (!rule || rule.frequency === 'none') return '';
  const interval = rule.interval || 1;
  switch (rule.frequency) {
    case 'daily':
      return interval === 1 ? 'Daily' : `Every ${interval} days`;
    case 'weekdays':
      return 'Weekdays';
    case 'weekly': {
      if (rule.daysOfWeek && rule.daysOfWeek.length === 1) {
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        return interval === 1
          ? `Every ${dayNames[rule.daysOfWeek[0]]}`
          : `Every ${interval} wks (${dayNames[rule.daysOfWeek[0]]})`;
      }
      return interval === 1 ? 'Weekly' : `Every ${interval} weeks`;
    }
    case 'monthly':
      if (rule.dayOfMonth) {
        return interval === 1
          ? `Monthly (${ordinal(rule.dayOfMonth)})`
          : `Every ${interval} mos (${ordinal(rule.dayOfMonth)})`;
      }
      return interval === 1 ? 'Monthly' : `Every ${interval} months`;
    case 'yearly':
      return interval === 1 ? 'Yearly' : `Every ${interval} years`;
    case 'custom':
      return interval === 1 ? 'Every day' : `Every ${interval} days`;
    default:
      return '';
  }
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function getNextDueDate(
  currentDate: string | null,
  rule: RecurrenceRule,
  now = new Date()
): string {
  const base = currentDate ? startOfDay(parseISO(currentDate)) : startOfDay(now);
  const start = isBefore(base, startOfDay(now)) ? startOfDay(now) : base;
  const interval = Math.max(1, rule.interval || 1);

  switch (rule.frequency) {
    case 'daily':
    case 'custom':
      return toDateKey(addDays(start, interval));
    case 'weekdays': {
      let next = addDays(start, 1);
      while (next.getDay() === 0 || next.getDay() === 6) {
        next = addDays(next, 1);
      }
      return toDateKey(next);
    }
    case 'weekly': {
      if (rule.daysOfWeek && rule.daysOfWeek.length > 0) {
        const sorted = [...rule.daysOfWeek].sort((a, b) => a - b);
        for (let offset = 1; offset <= 7 * interval; offset++) {
          const candidate = addDays(start, offset);
          if (sorted.includes(candidate.getDay())) {
            if (interval === 1 || offset >= 7 * (interval - 1)) {
              return toDateKey(candidate);
            }
          }
        }
      }
      return toDateKey(addWeeks(start, interval));
    }
    case 'monthly': {
      let next = addMonths(start, interval);
      if (rule.dayOfMonth) {
        const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
        next = new Date(next.getFullYear(), next.getMonth(), Math.min(rule.dayOfMonth, lastDay));
      }
      return toDateKey(next);
    }
    case 'yearly':
      return toDateKey(addYears(start, interval));
    default:
      return toDateKey(start);
  }
}

export function calculateStreaks(
  completionDates: string[],
  now = new Date()
): { current: number; best: number } {
  const unique = Array.from(new Set(completionDates)).sort();
  if (unique.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    const prev = parseISO(unique[i - 1]);
    const curr = parseISO(unique[i]);
    if (differenceInCalendarDays(curr, prev) === 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  const todayStr = todayKey(now);
  const yesterdayStr = toDateKey(subDays(now, 1));
  const dateSet = new Set(unique);

  let current = 0;
  let cursor = dateSet.has(todayStr)
    ? startOfDay(now)
    : dateSet.has(yesterdayStr)
      ? startOfDay(subDays(now, 1))
      : null;

  while (cursor && dateSet.has(toDateKey(cursor))) {
    current += 1;
    cursor = subDays(cursor, 1);
  }

  return { current, best: Math.max(best, current) };
}

export function getLast7Days(now = new Date()): Array<{ key: string; label: string; isToday: boolean }> {
  const days: Array<{ key: string; label: string; isToday: boolean }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = subDays(now, i);
    days.push({
      key: toDateKey(d),
      label: format(d, 'EEEEE'),
      isToday: i === 0,
    });
  }
  return days;
}

export function formatAlertOffset(minutes: number): string {
  if (minutes === 0) return 'At due time';
  if (minutes === 5) return '5 min before';
  if (minutes === 15) return '15 min before';
  if (minutes === 30) return '30 min before';
  if (minutes === 60) return '1 hour before';
  if (minutes === 1440) return '1 day before';
  if (minutes === 10080) return '1 week before';
  return `${minutes}m before`;
}

export function snoozeTarget(preset: '10m' | '30m' | '1h' | 'tonight' | 'tomorrow'): string {
  const now = new Date();
  switch (preset) {
    case '10m':
      return new Date(now.getTime() + 10 * 60_000).toISOString();
    case '30m':
      return new Date(now.getTime() + 30 * 60_000).toISOString();
    case '1h':
      return new Date(now.getTime() + 60 * 60_000).toISOString();
    case 'tonight': {
      const evening = setMinutes(setHours(startOfDay(now), 20), 0);
      return (isBefore(evening, now) ? addDays(evening, 1) : evening).toISOString();
    }
    case 'tomorrow': {
      const nextMorning = setMinutes(setHours(addDays(startOfDay(now), 1), 9), 0);
      return nextMorning.toISOString();
    }
  }
}

export function sortByUrgency(a: Reminder, b: Reminder, now = new Date()): number {
  const aOver = isOverdue(a, now) ? 0 : 1;
  const bOver = isOverdue(b, now) ? 0 : 1;
  if (aOver !== bOver) return aOver - bOver;

  const pOrder: Record<string, number> = { p1: 0, p2: 1, p3: 2, p4: 3 };
  if (a.dueDate && b.dueDate) {
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueTime && b.dueTime && a.dueTime !== b.dueTime) return a.dueTime.localeCompare(b.dueTime);
    if (a.dueTime && !b.dueTime) return -1;
    if (!a.dueTime && b.dueTime) return 1;
  } else if (a.dueDate && !b.dueDate) {
    return -1;
  } else if (!a.dueDate && b.dueDate) {
    return 1;
  }

  if (pOrder[a.priority] !== pOrder[b.priority]) {
    return pOrder[a.priority] - pOrder[b.priority];
  }
  return b.createdAt.localeCompare(a.createdAt);
}
