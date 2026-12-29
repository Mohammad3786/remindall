import { addDays, addHours, addMinutes, addWeeks, endOfMonth, format, nextDay, startOfDay } from 'date-fns';
import type { ParsedQuickAdd, Priority, RecurrenceRule, ReminderList } from '../types/reminder';
import { formatRecurrence, formatRelativeDate, formatTimeDisplay, ordinal, toDateKey } from './dateUtils';

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const WEEKDAY_MAP: Record<string, 0 | 1 | 2 | 3 | 4 | 5 | 6> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

function hasNegationBefore(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 28), index).toLowerCase().trimEnd();
  return /\b(?:not|no|except|skip|without|unless|don't|dont|last|since|ago)(?:\s+(?:on|for|the|this|next))?$/i.test(before);
}

function hasDurationBefore(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 24), index).toLowerCase().trimEnd();
  return /\b(?:takes?|for|spend|lasts?|within|about|around)$/i.test(before);
}

function normalizeTime(hour: number, minute: number, meridiem?: string): string | null {
  let h = hour;
  const m = minute;
  if (m < 0 || m > 59) return null;
  if (meridiem) {
    const mer = meridiem.toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
  }
  if (h < 0 || h > 23) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseQuickAdd(
  input: string,
  lists: ReminderList[],
  now = new Date(),
  dismissedIds: Set<string> = new Set()
): ParsedQuickAdd {
  let working = ` ${input} `;
  const detectedTokens: ParsedQuickAdd['detectedTokens'] = [];

  let dueDate: string | null = null;
  let dueTime: string | null = null;
  let priority: Priority | null = null;
  let recurrence: RecurrenceRule | null = null;
  let listId: string | null = null;
  const tags: string[] = [];
  let nagEnabled = false;
  let isHabit = false;

  const stripMatch = (raw: string) => {
    const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$|[.,;])`, 'i'), '$1 ');
  };

  // 1. Priority: p1..p4, !high, !med, !low, urgent
  const prioRegex = /(?:^|\s)(p[1-4]|!high|!urgent|!med(?:ium)?|!low|urgent)(?=\s|$|[.,;])/i;
  const prioMatch = working.match(prioRegex);
  if (prioMatch) {
    const raw = prioMatch[1];
    const tokenId = `prio:${raw.toLowerCase()}`;
    const map: Record<string, Priority> = {
      p1: 'p1', '!high': 'p1', '!urgent': 'p1', urgent: 'p1',
      p2: 'p2', '!med': 'p2', '!medium': 'p2',
      p3: 'p3', '!low': 'p3',
      p4: 'p4',
    };
    const labelMap: Record<Priority, string> = {
      p1: 'P1 Urgent',
      p2: 'P2 High',
      p3: 'P3 Medium',
      p4: 'P4 Low',
    };
    const parsedP = map[raw.toLowerCase()];
    if (parsedP && !dismissedIds.has(tokenId)) {
      priority = parsedP;
      detectedTokens.push({ id: tokenId, kind: 'priority', label: labelMap[parsedP], raw });
      stripMatch(raw);
    }
  }

  // 2. Persistent Nag flag
  const nagRegex = /(?:^|\s)(!nag|\bnag\b|keep reminding)(?=\s|$|[.,;])/i;
  const nagMatch = working.match(nagRegex);
  if (nagMatch) {
    const raw = nagMatch[1];
    const tokenId = `nag:${raw.toLowerCase()}`;
    if (!dismissedIds.has(tokenId)) {
      nagEnabled = true;
      detectedTokens.push({ id: tokenId, kind: 'nag', label: 'Persistent Nag', raw });
      stripMatch(raw);
    }
  }

  // 3. Habit flag
  const habitRegex = /(?:^|\s)(!habit|#habits?)(?=\s|$|[.,;])/i;
  const habitMatch = working.match(habitRegex);
  if (habitMatch) {
    const raw = habitMatch[1];
    const tokenId = `habit:${raw.toLowerCase()}`;
    if (!dismissedIds.has(tokenId)) {
      isHabit = true;
      detectedTokens.push({ id: tokenId, kind: 'habit', label: 'Habit', raw });
      if (raw.toLowerCase() === '!habit') stripMatch(raw);
    }
  }

  // 4. Tags & Category Lists (#bills, #meds, #work, etc.)
  const hashMatches = Array.from(working.matchAll(/(?:^|\s)#([a-zA-Z0-9_-]+)/g));
  for (const m of hashMatches) {
    const raw = `#${m[1]}`;
    const slug = m[1].toLowerCase();
    const tokenId = `tag:${slug}`;
    if (dismissedIds.has(tokenId)) continue;

    // Match against existing lists by id, name word, or aliases
    const aliasMap: Record<string, string> = {
      bill: 'bills', bills: 'bills', rent: 'bills', sub: 'bills', renewal: 'bills',
      med: 'health', meds: 'health', medicine: 'health', pill: 'health', health: 'health', doctor: 'health',
      work: 'work', job: 'work', office: 'work', meeting: 'work',
      personal: 'personal', life: 'personal', home: 'personal',
      event: 'events', events: 'events', birthday: 'events', bday: 'events',
      habit: 'habits', habits: 'habits', routine: 'habits',
      shop: 'shopping', shopping: 'shopping', groceries: 'shopping', errand: 'shopping', errands: 'shopping',
    };

    const matchedList = lists.find((l) => {
      const lId = l.id.toLowerCase();
      const lName = l.name.toLowerCase();
      return (
        lId === slug ||
        lId === aliasMap[slug] ||
        lName === slug ||
        lName.split(/[\s&]+/).includes(slug)
      );
    });

    if (matchedList && !listId) {
      listId = matchedList.id;
      detectedTokens.push({ id: tokenId, kind: 'list', label: matchedList.name, raw });
    } else if (!tags.includes(slug)) {
      tags.push(slug);
      detectedTokens.push({ id: tokenId, kind: 'tag', label: `#${slug}`, raw });
    }
    stripMatch(raw);
  }

  // 5. Recurrence rules
  const recPatterns: Array<{
    regex: RegExp;
    build: (m: RegExpMatchArray) => { rule: RecurrenceRule; impliedDate?: string } | null;
  }> = [
    {
      regex: /(?:^|\s)(every\s+weekday|on\s+weekdays|weekdays)(?=\s|$|[.,;])/i,
      build: () => ({ rule: { frequency: 'weekdays', interval: 1 } }),
    },
    {
      regex: /(?:^|\s)(every\s+day|daily)(?=\s|$|[.,;])/i,
      build: () => ({ rule: { frequency: 'daily', interval: 1 }, impliedDate: toDateKey(now) }),
    },
    {
      regex: /(?:^|\s)(every\s+(\d+)\s+days?)(?=\s|$|[.,;])/i,
      build: (m) => ({ rule: { frequency: 'daily', interval: Math.max(1, Number(m[2])) } }),
    },
    {
      regex: /(?:^|\s)(every\s+(\d+)\s+weeks?)(?=\s|$|[.,;])/i,
      build: (m) => ({ rule: { frequency: 'weekly', interval: Math.max(1, Number(m[2])) } }),
    },
    {
      regex: /(?:^|\s)(every\s+(\d+)\s+months?)(?=\s|$|[.,;])/i,
      build: (m) => ({ rule: { frequency: 'monthly', interval: Math.max(1, Number(m[2])) } }),
    },
    {
      regex: /(?:^|\s)(every\s+(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?))(?=\s|$|[.,;])/i,
      build: (m) => {
        const dow = WEEKDAY_MAP[m[2].toLowerCase()];
        const next = now.getDay() === dow ? startOfDay(now) : nextDay(startOfDay(now), dow);
        return {
          rule: { frequency: 'weekly', interval: 1, daysOfWeek: [dow] },
          impliedDate: toDateKey(next),
        };
      },
    },
    {
      regex: /(?:^|\s)(every\s+(\d{1,2})(?:st|nd|rd|th))(?=\s|$|[.,;])/i,
      build: (m) => {
        const dom = Number(m[2]);
        if (dom < 1 || dom > 31) return null;
        let candidate = new Date(now.getFullYear(), now.getMonth(), dom);
        if (candidate < startOfDay(now)) {
          candidate = new Date(now.getFullYear(), now.getMonth() + 1, dom);
        }
        return {
          rule: { frequency: 'monthly', interval: 1, dayOfMonth: dom },
          impliedDate: toDateKey(candidate),
        };
      },
    },
    {
      regex: /(?:^|\s)(every\s+week|weekly)(?=\s|$|[.,;])/i,
      build: () => ({ rule: { frequency: 'weekly', interval: 1 } }),
    },
    {
      regex: /(?:^|\s)(every\s+month|monthly)(?=\s|$|[.,;])/i,
      build: () => ({ rule: { frequency: 'monthly', interval: 1 } }),
    },
    {
      regex: /(?:^|\s)(every\s+year|yearly|annually)(?=\s|$|[.,;])/i,
      build: () => ({ rule: { frequency: 'yearly', interval: 1 } }),
    },
  ];

  let recurrenceImpliedDate = false;
  for (const pat of recPatterns) {
    const match = working.match(pat.regex);
    if (!match || match.index === undefined) continue;
    if (hasNegationBefore(working, match.index)) continue;
    const raw = match[1];
    const tokenId = `rec:${raw.toLowerCase()}`;
    if (dismissedIds.has(tokenId)) continue;
    const res = pat.build(match);
    if (res) {
      recurrence = res.rule;
      if (res.impliedDate && !dueDate) {
        dueDate = res.impliedDate;
        recurrenceImpliedDate = true;
      }
      detectedTokens.push({
        id: tokenId,
        kind: 'recurrence',
        label: formatRecurrence(res.rule),
        raw,
      });
      stripMatch(raw);
      break;
    }
  }

  // 6. Relative time offset ("in 20 mins", "in 2 hours", "in 3 days")
  const relMatch = working.match(/(?:^|\s)(in\s+(\d+)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks))(?=\s|$|[.,;])/i);
  if (relMatch && relMatch.index !== undefined && !hasNegationBefore(working, relMatch.index) && !hasDurationBefore(working, relMatch.index)) {
    const raw = relMatch[1];
    const amount = Number(relMatch[2]);
    const unit = relMatch[3].toLowerCase();
    const tokenId = `rel:${raw.toLowerCase()}`;
    if (!dismissedIds.has(tokenId)) {
      let target = now;
      if (unit.startsWith('m')) target = addMinutes(now, amount);
      else if (unit.startsWith('h')) target = addHours(now, amount);
      else if (unit.startsWith('d')) target = addDays(now, amount);
      else if (unit.startsWith('w')) target = addWeeks(now, amount);

      dueDate = toDateKey(target);
      recurrenceImpliedDate = false;
      if (unit.startsWith('m') || unit.startsWith('h')) {
        dueTime = format(target, 'HH:mm');
        detectedTokens.push({ id: tokenId, kind: 'date', label: `${formatRelativeDate(dueDate, now)} ${formatTimeDisplay(dueTime)}`, raw });
      } else {
        detectedTokens.push({ id: tokenId, kind: 'date', label: formatRelativeDate(dueDate, now), raw });
      }
      stripMatch(raw);
    }
  }

  // 7. Explicit Dates (only if not already set by relative offset)
  if (!dueDate || recurrenceImpliedDate) {
    // ISO date YYYY-MM-DD
    const isoMatch = working.match(/(?:^|\s)(?:on\s+)?(\d{4}-\d{2}-\d{2})(?=\s|$|[.,;])/i);
    if (isoMatch && isoMatch.index !== undefined && !hasNegationBefore(working, isoMatch.index)) {
      const raw = isoMatch[0].trim();
      const tokenId = `date:${isoMatch[1]}`;
      if (!dismissedIds.has(tokenId)) {
        dueDate = isoMatch[1];
        detectedTokens.push({ id: tokenId, kind: 'date', label: formatRelativeDate(dueDate, now), raw });
        stripMatch(raw);
      }
    }

    // "today", "tonight", "tomorrow", "tmr", "next week", "end of month"
    if (!detectedTokens.some((t) => t.kind === 'date')) {
      const kwMatch = working.match(/(?:^|\s)(today|tonight|tomorrow|tmrw|tmr|next\s+week|end\s+of\s+month|eom)(?=\s|$|[.,;])/i);
      if (kwMatch && kwMatch.index !== undefined && !hasNegationBefore(working, kwMatch.index)) {
        const raw = kwMatch[1];
        const lower = raw.toLowerCase();
        const tokenId = `date:${lower}`;
        if (!dismissedIds.has(tokenId)) {
          if (lower === 'today') {
            dueDate = toDateKey(now);
          } else if (lower === 'tonight') {
            dueDate = toDateKey(now);
            if (!dueTime) dueTime = '20:00';
          } else if (lower === 'tomorrow' || lower === 'tmr' || lower === 'tmrw') {
            dueDate = toDateKey(addDays(now, 1));
          } else if (lower.startsWith('next')) {
            dueDate = toDateKey(addWeeks(now, 1));
          } else {
            dueDate = toDateKey(endOfMonth(now));
          }
          detectedTokens.push({ id: tokenId, kind: 'date', label: formatRelativeDate(dueDate, now), raw });
          stripMatch(raw);
        }
      }
    }

    // Weekday names ("next friday", "on monday", "tuesday")
    if (!detectedTokens.some((t) => t.kind === 'date')) {
      const wdMatch = working.match(/(?:^|\s)((?:on\s+|next\s+|this\s+)?(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat))(?=\s|$|[.,;])/i);
      if (wdMatch && wdMatch.index !== undefined) {
        const raw = wdMatch[1];
        const rawStart = wdMatch.index + (wdMatch[0].length - raw.length);
        const dow = WEEKDAY_MAP[wdMatch[2].toLowerCase()];
        const tokenId = `date:${wdMatch[2].toLowerCase()}`;
        if (!hasNegationBefore(working, rawStart) && !dismissedIds.has(tokenId)) {
          let target = nextDay(startOfDay(now), dow);
          if (/^next\s+/i.test(raw) && (dow - now.getDay() + 7) % 7 <= 2) {
            target = addWeeks(target, 1);
          }
          dueDate = toDateKey(target);
          detectedTokens.push({ id: tokenId, kind: 'date', label: formatRelativeDate(dueDate, now), raw });
          stripMatch(raw);
        }
      }
    }

    // Month + day ("jan 15", "15 jan", "december 31st")
    // Guard against verb "may" / "march" without an adjacent day number
    if (!detectedTokens.some((t) => t.kind === 'date')) {
      const mdMatch = working.match(/(?:^|\s)(?:on\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?=\s|$|[.,;])/i);
      const dmMatch = working.match(/(?:^|\s)(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?=\s|$|[.,;])/i);
      const chosen = mdMatch || dmMatch;
      if (chosen && chosen.index !== undefined && !hasNegationBefore(working, chosen.index)) {
        const monthStr = (mdMatch ? mdMatch[1] : dmMatch![2]).toLowerCase();
        const dayNum = Number(mdMatch ? mdMatch[2] : dmMatch![1]);
        const monthIdx = MONTH_MAP[monthStr];
        if (monthIdx !== undefined && dayNum >= 1 && dayNum <= 31) {
          const raw = chosen[0].trim();
          const tokenId = `date:${monthIdx}-${dayNum}`;
          if (!dismissedIds.has(tokenId)) {
            let candidate = new Date(now.getFullYear(), monthIdx, dayNum);
            if (candidate < startOfDay(now)) {
              candidate = new Date(now.getFullYear() + 1, monthIdx, dayNum);
            }
            dueDate = toDateKey(candidate);
            detectedTokens.push({ id: tokenId, kind: 'date', label: formatRelativeDate(dueDate, now), raw });
            stripMatch(raw);
          }
        }
      }
    }

    // Bare ordinal ("on the 5th", "by 15th")
    if (!detectedTokens.some((t) => t.kind === 'date')) {
      const ordMatch = working.match(/(?:^|\s)((?:on\s+the\s+|by\s+the\s+|on\s+|by\s+)?(\d{1,2})(?:st|nd|rd|th))(?=\s|$|[.,;])/i);
      if (ordMatch && ordMatch.index !== undefined && !hasNegationBefore(working, ordMatch.index)) {
        const dayNum = Number(ordMatch[2]);
        if (dayNum >= 1 && dayNum <= 31) {
          const raw = ordMatch[1];
          const tokenId = `date:ord-${dayNum}`;
          if (!dismissedIds.has(tokenId)) {
            let candidate = new Date(now.getFullYear(), now.getMonth(), dayNum);
            if (candidate < startOfDay(now)) {
              candidate = new Date(now.getFullYear(), now.getMonth() + 1, dayNum);
            }
            dueDate = toDateKey(candidate);
            detectedTokens.push({ id: tokenId, kind: 'date', label: ordinal(dayNum) + ' (' + format(candidate, 'MMM d') + ')', raw });
            stripMatch(raw);
          }
        }
      }
    }
  }

  // 8. Explicit Times ("at 2:30pm", "9am", "14:00", "at noon", "morning", "evening")
  if (!dueTime) {
    const timeMatch = working.match(/(?:^|\s)((?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)|at\s+(\d{1,2})(?::(\d{2}))?|(\d{1,2}):(\d{2}))(?=\s|$|[.,;])/i);
    if (timeMatch) {
      const raw = timeMatch[1];
      let parsedTime: string | null = null;
      if (timeMatch[2] && timeMatch[4]) {
        parsedTime = normalizeTime(Number(timeMatch[2]), Number(timeMatch[3] || 0), timeMatch[4]);
      } else if (timeMatch[5]) {
        parsedTime = normalizeTime(Number(timeMatch[5]), Number(timeMatch[6] || 0));
      } else if (timeMatch[7] && timeMatch[8]) {
        parsedTime = normalizeTime(Number(timeMatch[7]), Number(timeMatch[8]));
      }
      if (parsedTime) {
        const tokenId = `time:${parsedTime}`;
        if (!dismissedIds.has(tokenId)) {
          dueTime = parsedTime;
          if (!dueDate) {
            dueDate = toDateKey(now);
          }
          detectedTokens.push({ id: tokenId, kind: 'time', label: formatTimeDisplay(parsedTime), raw });
          stripMatch(raw);
        }
      }
    } else {
      const wordTimeMatch = working.match(/(?:^|\s)((?:at\s+|in\s+the\s+)?(noon|midnight|morning|afternoon|evening))(?=\s|$|[.,;])/i);
      if (wordTimeMatch && wordTimeMatch.index !== undefined && !hasNegationBefore(working, wordTimeMatch.index)) {
        const raw = wordTimeMatch[1];
        const kw = wordTimeMatch[2].toLowerCase();
        const kwTimes: Record<string, string> = {
          noon: '12:00',
          midnight: '00:00',
          morning: '09:00',
          afternoon: '14:00',
          evening: '19:00',
        };
        const t = kwTimes[kw];
        const tokenId = `time:${kw}`;
        if (t && !dismissedIds.has(tokenId)) {
          dueTime = t;
          if (!dueDate) dueDate = toDateKey(now);
          detectedTokens.push({ id: tokenId, kind: 'time', label: formatTimeDisplay(t), raw });
          stripMatch(raw);
        }
      }
    }
  }

  // Clean stray filler words around edges and collapse whitespace
  const cleanedTitle = working
    .replace(/\s+(?:at|on|by|for)\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    title: cleanedTitle || input.trim(),
    dueDate,
    dueTime,
    priority,
    recurrence,
    listId,
    tags,
    nagEnabled,
    isHabit,
    detectedTokens,
  };
}
