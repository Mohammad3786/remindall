export type Priority = 'p1' | 'p2' | 'p3' | 'p4';

export type RecurrenceFrequency =
  | 'none'
  | 'daily'
  | 'weekdays'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'custom';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number; // e.g. every 2 days / 3 weeks
  daysOfWeek?: number[]; // 0=Sun..6=Sat
  dayOfMonth?: number; // 1..31
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export type AlertOffsetMinutes = 0 | 5 | 15 | 30 | 60 | 1440 | 10080;

export interface Reminder {
  id: string;
  title: string;
  notes: string;
  listId: string;
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:mm (24h)
  priority: Priority;
  tags: string[];
  subtasks: Subtask[];
  recurrence: RecurrenceRule;
  alertOffsets: AlertOffsetMinutes[];
  nagEnabled: boolean;
  nagIntervalMinutes: number; // 1, 5, 10, 15, 30
  snoozedUntil: string | null; // ISO timestamp
  lastAlertedAt: string | null; // ISO timestamp
  firedAlertKeys: string[]; // tracks offset alerts already triggered for current occurrence
  url: string;
  isHabit: boolean;
  streak: number;
  bestStreak: number;
  completionDates: string[]; // YYYY-MM-DD array for streaks & habit matrix
  completed: boolean;
  completedAt: string | null; // ISO timestamp
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export type ListIconName =
  | 'user'
  | 'briefcase'
  | 'heart'
  | 'receipt'
  | 'gift'
  | 'flame'
  | 'shopping-cart'
  | 'bookmark'
  | 'home'
  | 'car'
  | 'book'
  | 'star';

export interface ReminderList {
  id: string;
  name: string;
  color: string;
  icon: ListIconName;
  isDefault?: boolean;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  reminderId: string | null;
  reminderTitle: string | null;
  mode: 'focus' | 'shortBreak' | 'longBreak';
  durationMinutes: number;
  completedAt: string;
}

export interface CompletionLogEntry {
  id: string;
  reminderId: string;
  title: string;
  listId: string;
  completedAt: string; // ISO
  dateKey: string; // YYYY-MM-DD
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type AlertTone = 'bell' | 'ping' | 'marimba' | 'none';

export interface AppSettings {
  theme: ThemeMode;
  alertTone: AlertTone;
  browserNotificationsEnabled: boolean;
  defaultNagInterval: number;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  dailyGoal: number;
  seeded: boolean;
}

export type SmartView =
  | 'today'
  | 'upcoming'
  | 'inbox'
  | 'calendar'
  | 'habits'
  | 'focus'
  | 'all'
  | 'completed';

export type ActiveRoute =
  | { kind: 'smart'; view: SmartView }
  | { kind: 'list'; listId: string }
  | { kind: 'tag'; tag: string };

export interface ActiveAlert {
  alertKey: string;
  reminderId: string;
  title: string;
  listId: string;
  priority: Priority;
  reason: string; // e.g. "Due now", "In 15 min", "Persistent Nag #2"
  isNag: boolean;
  nagCount: number;
  triggeredAt: string;
}

export interface ParsedQuickAdd {
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: Priority | null;
  recurrence: RecurrenceRule | null;
  listId: string | null;
  tags: string[];
  nagEnabled: boolean;
  isHabit: boolean;
  detectedTokens: Array<{
    id: string;
    kind: 'date' | 'time' | 'recurrence' | 'priority' | 'list' | 'tag' | 'nag' | 'habit';
    label: string;
    raw: string;
  }>;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  reminders: Reminder[];
  lists: ReminderList[];
  focusSessions: FocusSession[];
  completionLog: CompletionLogEntry[];
  settings: Partial<AppSettings>;
}
