import type { AppSettings, ReminderList } from '../types/reminder';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  alertTone: 'bell',
  browserNotificationsEnabled: false,
  defaultNagInterval: 5,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  dailyGoal: 5,
  seeded: true,
};

export function createDefaultLists(): ReminderList[] {
  const now = new Date().toISOString();
  return [
    { id: 'personal', name: 'Personal', color: '#0D9488', icon: 'user', isDefault: true, createdAt: now },
    { id: 'work', name: 'Work', color: '#2563EB', icon: 'briefcase', createdAt: now },
    { id: 'health', name: 'Health & Meds', color: '#E11D48', icon: 'heart', createdAt: now },
    { id: 'bills', name: 'Bills & Renewals', color: '#D97706', icon: 'receipt', createdAt: now },
    { id: 'events', name: 'Events & Birthdays', color: '#059669', icon: 'gift', createdAt: now },
    { id: 'habits', name: 'Habits', color: '#EA580C', icon: 'flame', createdAt: now },
    { id: 'shopping', name: 'Errands & Shopping', color: '#475569', icon: 'shopping-cart', createdAt: now },
  ];
}
