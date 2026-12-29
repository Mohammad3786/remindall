import type { BackupPayload, RecurrenceRule, Reminder } from '../types/reminder';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function formatIcsDate(date: string, time: string | null): string {
  const cleanDate = date.replace(/-/g, '');
  if (!time) return cleanDate;
  const [h, m] = time.split(':');
  return `${cleanDate}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
}

function ruleToRRule(rule: RecurrenceRule): string | null {
  if (!rule || rule.frequency === 'none') return null;
  const interval = Math.max(1, rule.interval || 1);
  const byDayNames = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  switch (rule.frequency) {
    case 'daily':
    case 'custom':
      return `FREQ=DAILY;INTERVAL=${interval}`;
    case 'weekdays':
      return 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
    case 'weekly': {
      const days = rule.daysOfWeek?.length
        ? `;BYDAY=${rule.daysOfWeek.map((d) => byDayNames[d]).join(',')}`
        : '';
      return `FREQ=WEEKLY;INTERVAL=${interval}${days}`;
    }
    case 'monthly': {
      const dom = rule.dayOfMonth ? `;BYMONTHDAY=${rule.dayOfMonth}` : '';
      return `FREQ=MONTHLY;INTERVAL=${interval}${dom}`;
    }
    case 'yearly':
      return `FREQ=YEARLY;INTERVAL=${interval}`;
    default:
      return null;
  }
}

export function generateIcs(reminders: Reminder[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RemindAll//Universal Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const r of reminders) {
    if (!r.dueDate) continue;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${r.id}@remindall.local`);
    lines.push(`DTSTAMP:${stamp}`);
    if (r.dueTime) {
      lines.push(`DTSTART:${formatIcsDate(r.dueDate, r.dueTime)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(r.dueDate, null)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(r.title)}`);
    const descParts = [r.notes, r.url ? `Link: ${r.url}` : ''].filter(Boolean);
    if (descParts.length) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    }
    const rrule = ruleToRRule(r.recurrence);
    if (rrule) lines.push(`RRULE:${rrule}`);
    const offsets = r.alertOffsets?.length ? r.alertOffsets : [0];
    for (const mins of offsets) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(r.title)}`);
      lines.push(`TRIGGER:-PT${Math.max(0, mins)}M`);
      lines.push('END:VALARM');
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateBackup(data: unknown): BackupPayload | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Partial<BackupPayload>;
  if (!Array.isArray(obj.reminders) || !Array.isArray(obj.lists)) return null;
  return {
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    reminders: obj.reminders,
    lists: obj.lists,
    focusSessions: Array.isArray(obj.focusSessions) ? obj.focusSessions : [],
    completionLog: Array.isArray(obj.completionLog) ? obj.completionLog : [],
    settings: obj.settings && typeof obj.settings === 'object' ? obj.settings : {},
  };
}
