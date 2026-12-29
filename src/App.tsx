import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Flame,
  Inbox,
  Menu,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react';
import { AlertStack } from './components/AlertStack';
import { CalendarView } from './components/CalendarView';
import { CommandPalette } from './components/CommandPalette';
import { FocusTimerView } from './components/FocusTimerView';
import { HabitsView } from './components/HabitsView';
import { InspectorDrawer } from './components/InspectorDrawer';
import { NewListModal, SettingsModal, ShortcutsModal } from './components/Modals';
import { QuickAddBar } from './components/QuickAddBar';
import { ReminderItem } from './components/ReminderItem';
import { Sidebar } from './components/Sidebar';
import {
  loadInitialState,
  saveCompletionLog,
  saveFocusSessions,
  saveFullState,
  saveLists,
  saveReminders,
  saveSettings,
} from './db/database';
import { DEFAULT_SETTINGS } from './db/seed';
import type {
  ActiveAlert,
  ActiveRoute,
  AppSettings,
  CompletionLogEntry,
  FocusSession,
  ListIconName,
  ParsedQuickAdd,
  Reminder,
  ReminderList,
} from './types/reminder';
import { playAlertTone } from './utils/audio';
import {
  calculateStreaks,
  formatAlertOffset,
  formatRelativeDate,
  getNextDueDate,
  getTimeBucket,
  isDueToday,
  isOverdue,
  parseDateTime,
  snoozeTarget,
  sortByUrgency,
  todayKey,
} from './utils/dateUtils';
import { downloadFile, generateIcs, validateBackup } from './utils/exportUtils';
import { createId } from './utils/id';

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [lists, setLists] = useState<ReminderList[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [completionLog, setCompletionLog] = useState<CompletionLogEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });

  const [route, setRoute] = useState<ActiveRoute>({ kind: 'smart', view: 'today' });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusLinkedId, setFocusLinkedId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [newListOpen, setNewListOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterNagOnly, setFilterNagOnly] = useState(false);
  const [quickAddDateOverride, setQuickAddDateOverride] = useState<string | null>(null);

  const [alerts, setAlerts] = useState<ActiveAlert[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const nagCountsRef = useRef<Map<string, number>>(new Map());
  const quickAddRef = useRef<HTMLInputElement | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Toast helper
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  // Hydrate from IndexedDB + support URL shortcut param (?view=...)
  useEffect(() => {
    loadInitialState().then((state) => {
      setReminders(state.reminders);
      setLists(state.lists);
      setFocusSessions(state.focusSessions);
      setCompletionLog(state.completionLog);
      setSettings(state.settings);
      setHydrated(true);
    });

    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    if (v === 'calendar' || v === 'focus' || v === 'habits' || v === 'upcoming' || v === 'inbox' || v === 'today') {
      setRoute({ kind: 'smart', view: v });
    }
  }, []);

  // Persist changes
  useEffect(() => {
    if (hydrated) saveReminders(reminders);
  }, [reminders, hydrated]);
  useEffect(() => {
    if (hydrated) saveLists(lists);
  }, [lists, hydrated]);
  useEffect(() => {
    if (hydrated) saveFocusSessions(focusSessions);
  }, [focusSessions, hydrated]);
  useEffect(() => {
    if (hydrated) saveCompletionLog(completionLog);
  }, [completionLog, hydrated]);
  useEffect(() => {
    if (hydrated) saveSettings(settings);
  }, [settings, hydrated]);

  // Theme resolution
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  // Handle SW notification click messages
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'REMINDER_NOTIFICATION_CLICK' && event.data.reminderId) {
        setSelectedId(event.data.reminderId);
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }

      if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false);
        else if (newListOpen) setNewListOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (selectedId) setSelectedId(null);
        return;
      }

      if (inInput) return;

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        quickAddRef.current?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      } else if (e.key === '1') setRoute({ kind: 'smart', view: 'today' });
      else if (e.key === '2') setRoute({ kind: 'smart', view: 'upcoming' });
      else if (e.key === '3') setRoute({ kind: 'smart', view: 'calendar' });
      else if (e.key === '4') setRoute({ kind: 'smart', view: 'habits' });
      else if (e.key === '5') setRoute({ kind: 'smart', view: 'focus' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, newListOpen, settingsOpen, shortcutsOpen, selectedId]);

  // Alert & Persistent Nag Scheduler
  const triggerAlert = useCallback(
    (reminder: Reminder, reason: string, isNag: boolean, nagCount: number, alertKey: string) => {
      const newAlert: ActiveAlert = {
        alertKey,
        reminderId: reminder.id,
        title: reminder.title,
        listId: reminder.listId,
        priority: reminder.priority,
        reason,
        isNag,
        nagCount,
        triggeredAt: new Date().toISOString(),
      };

      setAlerts((prev) => {
        const filtered = prev.filter((a) => a.reminderId !== reminder.id);
        return [newAlert, ...filtered];
      });

      playAlertTone(settings.alertTone);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          const notif = new Notification(`RemindAll · ${reason}`, {
            body: reminder.title,
            icon: '/icons/icon.svg',
            tag: `remindall-${reminder.id}`,
            requireInteraction: isNag,
            data: { reminderId: reminder.id, url: '/' },
          });
          notif.onclick = () => {
            window.focus();
            setSelectedId(reminder.id);
            notif.close();
          };
        } catch {
          // ignore if Notification constructor blocked
        }
      }
    },
    [settings.alertTone]
  );

  useEffect(() => {
    if (!hydrated) return;
    const check = () => {
      const now = new Date();
      const nowMs = now.getTime();

      const updates = new Map<string, Partial<Reminder>>();

      for (const r of reminders) {
        if (r.completed || !r.dueDate || !r.dueTime) continue;
        if (r.snoozedUntil) {
          const snoozeMs = parseISO(r.snoozedUntil).getTime();
          if (!Number.isNaN(snoozeMs) && nowMs < snoozeMs) continue;
          if (!Number.isNaN(snoozeMs) && nowMs >= snoozeMs) {
            const count = (nagCountsRef.current.get(r.id) || 0) + 1;
            nagCountsRef.current.set(r.id, count);
            triggerAlert(r, 'Snoozed alert due', r.nagEnabled, count, `${r.id}:snooze:${nowMs}`);
            updates.set(r.id, { snoozedUntil: null, lastAlertedAt: now.toISOString() });
            continue;
          }
        }

        const dueDt = parseDateTime(r.dueDate, r.dueTime);
        if (!dueDt) continue;
        const dueMs = dueDt.getTime();
        const offsets = r.alertOffsets?.length ? r.alertOffsets : [0];
        const fired = new Set(r.firedAlertKeys || []);
        let didFireOffset = false;

        for (const offsetMin of offsets) {
          const key = `${r.dueDate}@${r.dueTime}#${offsetMin}`;
          const triggerMs = dueMs - offsetMin * 60_000;
          // Trigger if within the past 20 minutes window to catch minor tab throttling
          if (nowMs >= triggerMs && nowMs - triggerMs <= 20 * 60_000 && !fired.has(key)) {
            fired.add(key);
            didFireOffset = true;
            const label = offsetMin === 0 ? 'Due now' : formatAlertOffset(offsetMin);
            triggerAlert(r, label, r.nagEnabled && offsetMin === 0, 1, `${r.id}:${key}`);
            updates.set(r.id, {
              firedAlertKeys: Array.from(fired),
              lastAlertedAt: now.toISOString(),
            });
            break;
          }
        }

        // Persistent Nag repeat check
        if (!didFireOffset && r.nagEnabled && nowMs >= dueMs) {
          const lastMs = r.lastAlertedAt ? parseISO(r.lastAlertedAt).getTime() : 0;
          const intervalMs = Math.max(1, r.nagIntervalMinutes || 5) * 60_000;
          if (!lastMs || nowMs - lastMs >= intervalMs) {
            // Only nag automatically for reminders due within the last 24h to avoid flooding old demos on load
            if (nowMs - dueMs <= 24 * 60 * 60_000) {
              const count = (nagCountsRef.current.get(r.id) || 0) + 1;
              nagCountsRef.current.set(r.id, count);
              triggerAlert(r, `Persistent Nag #${count}`, true, count, `${r.id}:nag:${nowMs}`);
              updates.set(r.id, { lastAlertedAt: now.toISOString() });
            }
          }
        }
      }

      if (updates.size > 0) {
        setReminders((prev) =>
          prev.map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id)! } : r))
        );
      }
    };

    const id = window.setInterval(check, 10_000);
    return () => window.clearInterval(id);
  }, [hydrated, reminders, triggerAlert]);

  // Actions
  const handleAddReminder = (parsed: ParsedQuickAdd) => {
    const nowIso = new Date().toISOString();
    const reminder: Reminder = {
      id: createId('rem'),
      title: parsed.title,
      notes: '',
      listId: parsed.listId || 'personal',
      dueDate: parsed.dueDate,
      dueTime: parsed.dueTime,
      priority: parsed.priority || 'p4',
      tags: parsed.tags,
      subtasks: [],
      recurrence: parsed.recurrence || { frequency: 'none', interval: 1 },
      alertOffsets: [0],
      nagEnabled: parsed.nagEnabled,
      nagIntervalMinutes: settings.defaultNagInterval,
      snoozedUntil: null,
      lastAlertedAt: null,
      firedAlertKeys: [],
      url: '',
      isHabit: parsed.isHabit || parsed.listId === 'habits',
      streak: 0,
      bestStreak: 0,
      completionDates: [],
      completed: false,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setReminders((prev) => [reminder, ...prev]);
    setQuickAddDateOverride(null);
    showToast(`Added "${reminder.title}"`);
  };

  const handleToggleComplete = (id: string) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const today = todayKey(now);
    const target = reminders.find((r) => r.id === id);
    if (!target) return;

    nagCountsRef.current.delete(id);
    setAlerts((prev) => prev.filter((a) => a.reminderId !== id));

    if (!target.completed) {
      // Log completion
      const logEntry: CompletionLogEntry = {
        id: createId('log'),
        reminderId: target.id,
        title: target.title,
        listId: target.listId,
        completedAt: nowIso,
        dateKey: today,
      };
      setCompletionLog((prev) => [logEntry, ...prev].slice(0, 500));

      if (target.recurrence.frequency !== 'none') {
        const nextDate = getNextDueDate(target.dueDate, target.recurrence, now);
        const dates = Array.from(new Set([...target.completionDates, today]));
        const { current, best } = calculateStreaks(dates, now);
        setReminders((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  dueDate: nextDate,
                  snoozedUntil: null,
                  lastAlertedAt: null,
                  firedAlertKeys: [],
                  completionDates: dates,
                  streak: current,
                  bestStreak: Math.max(r.bestStreak, best),
                  updatedAt: nowIso,
                }
              : r
          )
        );
        showToast(`Completed! Next occurrence: ${formatRelativeDate(nextDate)}`);
      } else {
        const dates = target.isHabit
          ? Array.from(new Set([...target.completionDates, today]))
          : target.completionDates;
        const { current, best } = calculateStreaks(dates, now);
        setReminders((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  completed: true,
                  completedAt: nowIso,
                  snoozedUntil: null,
                  completionDates: dates,
                  streak: current,
                  bestStreak: Math.max(r.bestStreak, best),
                  updatedAt: nowIso,
                }
              : r
          )
        );
        showToast(`Completed "${target.title}"`);
      }
    } else {
      setReminders((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, completed: false, completedAt: null, updatedAt: nowIso }
            : r
        )
      );
      showToast(`Restored "${target.title}"`);
    }
  };

  const handleToggleHabitDay = (reminderId: string, dateKey: string) => {
    const now = new Date();
    const today = todayKey(now);
    setReminders((prev) =>
      prev.map((r) => {
        if (r.id !== reminderId) return r;
        const exists = r.completionDates.includes(dateKey);
        const nextDates = exists
          ? r.completionDates.filter((d) => d !== dateKey)
          : [...r.completionDates, dateKey].sort();
        const { current, best } = calculateStreaks(nextDates, now);
        if (!exists && dateKey === today) {
          setCompletionLog((log) => [
            {
              id: createId('log'),
              reminderId: r.id,
              title: r.title,
              listId: r.listId,
              completedAt: now.toISOString(),
              dateKey: today,
            },
            ...log,
          ]);
        }
        return {
          ...r,
          completionDates: nextDates,
          streak: current,
          bestStreak: Math.max(r.bestStreak, best),
          updatedAt: now.toISOString(),
        };
      })
    );
  };

  const handleSnooze = (id: string, preset: '10m' | '30m' | '1h' | 'tonight' | 'tomorrow', alertKey?: string) => {
    const until = snoozeTarget(preset);
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, snoozedUntil: until, updatedAt: new Date().toISOString() } : r
      )
    );
    if (alertKey) setAlerts((prev) => prev.filter((a) => a.alertKey !== alertKey));
    const labels: Record<string, string> = {
      '10m': '10 minutes',
      '30m': '30 minutes',
      '1h': '1 hour',
      tonight: 'tonight at 8:00 PM',
      tomorrow: 'tomorrow at 9:00 AM',
    };
    showToast(`Snoozed for ${labels[preset]}`);
  };

  const handleUpdateReminder = (updated: Reminder) => {
    setReminders((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleDuplicateReminder = (id: string) => {
    const orig = reminders.find((r) => r.id === id);
    if (!orig) return;
    const nowIso = new Date().toISOString();
    const copy: Reminder = {
      ...orig,
      id: createId('rem'),
      title: `${orig.title} (copy)`,
      completed: false,
      completedAt: null,
      firedAlertKeys: [],
      snoozedUntil: null,
      lastAlertedAt: null,
      subtasks: orig.subtasks.map((s) => ({ ...s, id: createId('st'), completed: false })),
      createdAt: nowIso,
      updatedAt: nowIso,
      isSample: false,
    };
    setReminders((prev) => [copy, ...prev]);
    setSelectedId(copy.id);
    showToast('Duplicated reminder');
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
    setAlerts((prev) => prev.filter((a) => a.reminderId !== id));
    if (selectedId === id) setSelectedId(null);
    showToast('Deleted reminder');
  };

  const handleMoveAllOverdueToToday = () => {
    const today = todayKey();
    setReminders((prev) =>
      prev.map((r) =>
        isOverdue(r)
          ? { ...r, dueDate: today, snoozedUntil: null, firedAlertKeys: [], updatedAt: new Date().toISOString() }
          : r
      )
    );
    showToast('Moved overdue reminders to Today');
  };

  const handleCreateList = (name: string, color: string, icon: ListIconName) => {
    const newList: ReminderList = {
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) + '-' + Date.now().toString(36).slice(-3),
      name,
      color,
      icon,
      createdAt: new Date().toISOString(),
    };
    setLists((prev) => [...prev, newList]);
    setRoute({ kind: 'list', listId: newList.id });
    showToast(`Created list "${name}"`);
  };

  const handleDeleteList = (listId: string) => {
    if (lists.length <= 1) return;
    const fallbackId = lists.find((l) => l.id !== listId)?.id || 'personal';
    setLists((prev) => prev.filter((l) => l.id !== listId));
    setReminders((prev) =>
      prev.map((r) => (r.listId === listId ? { ...r, listId: fallbackId } : r))
    );
    setRoute({ kind: 'smart', view: 'today' });
    showToast('Deleted list and moved reminders to fallback list');
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported on this device.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      setSettings((s) => ({ ...s, browserNotificationsEnabled: true }));
      showToast('Browser notifications enabled!');
    } else {
      showToast('Notification permission declined. In-app banners stay active.');
    }
  };

  const handleExportJson = () => {
    const payload = {
      version: 1 as const,
      exportedAt: new Date().toISOString(),
      reminders,
      lists,
      focusSessions,
      completionLog,
      settings,
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `remindall-backup-${todayKey()}.json`,
      'application/json'
    );
    showToast('Downloaded JSON backup');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const valid = validateBackup(JSON.parse(text));
      if (!valid) {
        showToast('Invalid backup file format.');
        return;
      }
      const nextState = {
        reminders: valid.reminders,
        lists: valid.lists.length ? valid.lists : lists,
        focusSessions: valid.focusSessions,
        completionLog: valid.completionLog,
        settings: { ...settings, ...valid.settings },
      };
      setReminders(nextState.reminders);
      setLists(nextState.lists);
      setFocusSessions(nextState.focusSessions);
      setCompletionLog(nextState.completionLog);
      setSettings(nextState.settings);
      await saveFullState(nextState);
      showToast(`Imported ${valid.reminders.length} reminders!`);
    } catch {
      showToast('Could not read JSON backup file.');
    }
  };

  const handleExportAllIcs = () => {
    const scheduled = reminders.filter((r) => !r.completed && r.dueDate);
    if (scheduled.length === 0) {
      showToast('No scheduled reminders to export.');
      return;
    }
    downloadFile(
      generateIcs(scheduled),
      `remindall-calendar-${todayKey()}.ics`,
      'text/calendar;charset=utf-8'
    );
    showToast(`Exported ${scheduled.length} events to .ics`);
  };

  const handleCompleteFocusSession = (
    mode: 'focus' | 'shortBreak' | 'longBreak',
    durationMinutes: number,
    reminderId: string | null
  ) => {
    const r = reminderId ? reminders.find((item) => item.id === reminderId) : null;
    const session: FocusSession = {
      id: createId('foc'),
      reminderId,
      reminderTitle: r?.title || null,
      mode,
      durationMinutes,
      completedAt: new Date().toISOString(),
    };
    setFocusSessions((prev) => [session, ...prev].slice(0, 100));
    showToast(mode === 'focus' ? `Focus session complete (${durationMinutes}m)!` : 'Break finished — ready to focus!');
  };

  // Derived data & counts
  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);
  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const r of reminders) {
      if (!r.completed) r.tags.forEach((t) => set.add(t));
    }
    return Array.from(set).sort();
  }, [reminders]);

  const counts = useMemo(() => {
    const today = todayKey();
    const byList: Record<string, number> = {};
    let todayCount = 0;
    let todayOverdue = 0;
    let upcoming = 0;
    let inbox = 0;
    let habits = 0;
    let all = 0;
    let completed = 0;

    for (const r of reminders) {
      if (r.completed) {
        completed += 1;
        continue;
      }
      all += 1;
      byList[r.listId] = (byList[r.listId] || 0) + 1;
      const ov = isOverdue(r);
      const td = isDueToday(r);
      if (ov) todayOverdue += 1;
      if (ov || td) todayCount += 1;
      if (r.dueDate && r.dueDate > today) upcoming += 1;
      if (!r.dueDate) inbox += 1;
      if (r.isHabit || r.recurrence.frequency !== 'none') habits += 1;
    }

    const completedToday = completionLog.filter((l) => l.dateKey === today).length;
    return {
      today: todayCount,
      todayOverdue,
      upcoming,
      inbox,
      habits,
      all,
      completed,
      byList,
      completedToday,
    };
  }, [reminders, completionLog]);

  const selectedReminder = useMemo(
    () => reminders.find((r) => r.id === selectedId) || null,
    [reminders, selectedId]
  );

  // Header metadata
  const headerInfo = useMemo(() => {
    if (route.kind === 'list') {
      const list = listMap.get(route.listId);
      return {
        title: list?.name || 'List',
        subtitle: `${counts.byList[route.listId] || 0} active reminders`,
        color: list?.color,
      };
    }
    if (route.kind === 'tag') {
      return {
        title: `#${route.tag}`,
        subtitle: 'Filtered by tag',
      };
    }
    switch (route.view) {
      case 'today':
        return {
          title: 'Today',
          subtitle: format(new Date(), 'EEEE, MMMM d'),
        };
      case 'upcoming':
        return { title: 'Upcoming', subtitle: 'Next 14 days and scheduled reminders' };
      case 'inbox':
        return { title: 'Inbox', subtitle: 'Unscheduled captures ready to organize' };
      case 'calendar':
        return { title: 'Calendar', subtitle: 'Month and week schedule' };
      case 'habits':
        return { title: 'Habits & Streaks', subtitle: 'Recurring routines and consistency tracker' };
      case 'focus':
        return { title: 'Focus Timer', subtitle: 'Pomodoro sessions linked to your reminders' };
      case 'all':
        return { title: 'All Reminders', subtitle: `${counts.all} active across all lists` };
      case 'completed':
        return { title: 'Completed', subtitle: `${counts.completed} finished items` };
    }
  }, [route, listMap, counts]);

  const defaultQuickAddListId = route.kind === 'list' ? route.listId : undefined;
  const defaultQuickAddDate =
    quickAddDateOverride ||
    (route.kind === 'smart' && route.view === 'today' ? todayKey() : null);

  const renderReminderList = (items: Reminder[]) => (
    <div className="reminder-list">
      {items.map((r) => (
        <ReminderItem
          key={r.id}
          reminder={r}
          list={listMap.get(r.listId)}
          isSelected={selectedId === r.id}
          onSelect={() => setSelectedId(r.id)}
          onToggleComplete={() => handleToggleComplete(r.id)}
          onSnoozeHour={() => handleSnooze(r.id, '1h')}
          onStartFocus={() => {
            setFocusLinkedId(r.id);
            setRoute({ kind: 'smart', view: 'focus' });
          }}
          onDelete={() => handleDeleteReminder(r.id)}
        />
      ))}
    </div>
  );

  const renderMainContent = () => {
    if (!hydrated) {
      return (
        <div className="empty-state">
          <p>Loading your local workspace…</p>
        </div>
      );
    }

    if (route.kind === 'smart' && route.view === 'calendar') {
      return (
        <CalendarView
          reminders={reminders}
          lists={lists}
          selectedId={selectedId}
          onSelectReminder={setSelectedId}
          onToggleComplete={handleToggleComplete}
          onSnoozeHour={(id) => handleSnooze(id, '1h')}
          onStartFocus={(id) => {
            setFocusLinkedId(id);
            setRoute({ kind: 'smart', view: 'focus' });
          }}
          onDelete={handleDeleteReminder}
          onQuickAddForDate={(dateKey) => {
            setQuickAddDateOverride(dateKey);
            quickAddRef.current?.focus();
            showToast(`Quick add defaulted to ${formatRelativeDate(dateKey)}`);
          }}
        />
      );
    }

    if (route.kind === 'smart' && route.view === 'habits') {
      return (
        <HabitsView
          reminders={reminders}
          lists={lists}
          onToggleHabitDay={handleToggleHabitDay}
          onSelectReminder={setSelectedId}
        />
      );
    }

    if (route.kind === 'smart' && route.view === 'focus') {
      return (
        <FocusTimerView
          reminders={reminders}
          sessions={focusSessions}
          settings={settings}
          linkedReminderId={focusLinkedId}
          onChangeLinkedReminder={setFocusLinkedId}
          onCompleteSession={handleCompleteFocusSession}
          onCompleteReminder={handleToggleComplete}
          onUpdateSettings={(partial) => setSettings((s) => ({ ...s, ...partial }))}
          tone={settings.alertTone}
        />
      );
    }

    if (route.kind === 'smart' && route.view === 'today') {
      const todayItems = reminders
        .filter((r) => !r.completed && (isOverdue(r) || isDueToday(r)))
        .sort(sortByUrgency);

      const overdue = todayItems.filter((r) => getTimeBucket(r) === 'overdue');
      const morning = todayItems.filter((r) => getTimeBucket(r) === 'morning');
      const afternoon = todayItems.filter((r) => getTimeBucket(r) === 'afternoon');
      const evening = todayItems.filter((r) => getTimeBucket(r) === 'evening');
      const anytime = todayItems.filter((r) => getTimeBucket(r) === 'anytime');

      return (
        <div className="content-column">
          {notifPerm === 'default' && (
            <div className="banner-strip notif-bar">
              <div className="banner-left">
                <Bell size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <span>Turn on notifications so time-sensitive and nagging reminders alert you right on time.</span>
              </div>
              <div className="banner-actions">
                <button className="btn btn-primary btn-sm" onClick={handleRequestNotifications}>
                  Enable Alerts
                </button>
              </div>
            </div>
          )}

          {overdue.length > 0 && (
            <div className="banner-strip overdue-bar">
              <div className="banner-left">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>
                  <strong>{overdue.length}</strong> overdue reminder{overdue.length > 1 ? 's need' : ' needs'} attention
                </span>
              </div>
              <div className="banner-actions">
                <button className="btn btn-secondary btn-sm" onClick={handleMoveAllOverdueToToday}>
                  Move all to Today
                </button>
              </div>
            </div>
          )}

          {todayItems.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Sun size={24} />
              </div>
              <h3>All clear for today</h3>
              <p>Type a reminder above — try “Call dentist tomorrow at 2pm p1” or click the mic to speak it.</p>
            </div>
          ) : (
            <>
              {overdue.length > 0 && (
                <section className="reminder-group">
                  <div className="group-header">
                    <span className="group-title overdue">Overdue</span>
                    <span className="group-count">{overdue.length}</span>
                  </div>
                  {renderReminderList(overdue)}
                </section>
              )}
              {morning.length > 0 && (
                <section className="reminder-group">
                  <div className="group-header">
                    <span className="group-title">Morning</span>
                    <span className="group-count">{morning.length}</span>
                  </div>
                  {renderReminderList(morning)}
                </section>
              )}
              {afternoon.length > 0 && (
                <section className="reminder-group">
                  <div className="group-header">
                    <span className="group-title">Afternoon</span>
                    <span className="group-count">{afternoon.length}</span>
                  </div>
                  {renderReminderList(afternoon)}
                </section>
              )}
              {evening.length > 0 && (
                <section className="reminder-group">
                  <div className="group-header">
                    <span className="group-title">Evening</span>
                    <span className="group-count">{evening.length}</span>
                  </div>
                  {renderReminderList(evening)}
                </section>
              )}
              {anytime.length > 0 && (
                <section className="reminder-group">
                  <div className="group-header">
                    <span className="group-title">Anytime Today</span>
                    <span className="group-count">{anytime.length}</span>
                  </div>
                  {renderReminderList(anytime)}
                </section>
              )}
            </>
          )}
        </div>
      );
    }

    if (route.kind === 'smart' && route.view === 'upcoming') {
      const today = todayKey();
      const upcomingItems = reminders
        .filter((r) => !r.completed && r.dueDate && r.dueDate > today)
        .sort(sortByUrgency);

      const grouped = new Map<string, Reminder[]>();
      for (const r of upcomingItems) {
        const key = r.dueDate!;
        const arr = grouped.get(key) || [];
        arr.push(r);
        grouped.set(key, arr);
      }

      const sortedDates = Array.from(grouped.keys()).sort();

      return (
        <div className="content-column">
          {sortedDates.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <CalendarRange size={24} />
              </div>
              <h3>Nothing upcoming yet</h3>
              <p>Schedule reminders for tomorrow, next Monday, or monthly bills to see them lined up here.</p>
            </div>
          ) : (
            sortedDates.map((dk) => {
              const items = grouped.get(dk) || [];
              const dObj = parseISO(dk);
              const label =
                dk === format(addDays(new Date(), 1), 'yyyy-MM-dd')
                  ? `Tomorrow · ${format(dObj, 'MMM d')}`
                  : format(dObj, 'EEEE · MMM d');
              return (
                <section key={dk} className="reminder-group">
                  <div className="group-header">
                    <span className="group-title">{label}</span>
                    <span className="group-count">{items.length}</span>
                  </div>
                  {renderReminderList(items)}
                </section>
              );
            })
          )}
        </div>
      );
    }

    // Filtered list views: inbox, all, completed, custom list, tag
    let items: Reminder[] = [];
    if (route.kind === 'smart' && route.view === 'inbox') {
      items = reminders.filter((r) => !r.completed && !r.dueDate);
    } else if (route.kind === 'smart' && route.view === 'completed') {
      items = reminders
        .filter((r) => r.completed)
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    } else if (route.kind === 'smart' && route.view === 'all') {
      items = reminders.filter((r) => !r.completed);
    } else if (route.kind === 'list') {
      items = reminders.filter((r) => !r.completed && r.listId === route.listId);
    } else if (route.kind === 'tag') {
      items = reminders.filter((r) => !r.completed && r.tags.includes(route.tag));
    }

    if (route.kind === 'smart' && route.view === 'all') {
      if (filterPriority !== 'all') items = items.filter((r) => r.priority === filterPriority);
      if (filterNagOnly) items = items.filter((r) => r.nagEnabled);
    }

    if (!(route.kind === 'smart' && route.view === 'completed')) {
      items = [...items].sort(sortByUrgency);
    }

    return (
      <div className="content-column">
        {route.kind === 'smart' && route.view === 'all' && (
          <div className="filter-row">
            <select
              className="filter-select"
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              aria-label="Filter by priority"
            >
              <option value="all">All priorities</option>
              <option value="p1">P1 Urgent</option>
              <option value="p2">P2 High</option>
              <option value="p3">P3 Medium</option>
              <option value="p4">P4 Low</option>
            </select>
            <button
              type="button"
              className={`toggle-chip ${filterNagOnly ? 'active' : ''}`}
              onClick={() => setFilterNagOnly((v) => !v)}
            >
              Persistent Nag only
            </button>
          </div>
        )}

        {route.kind === 'smart' && route.view === 'completed' && items.length > 0 && (
          <div className="filter-row" style={{ justifyContent: 'flex-end' }}>
            <button
              className="btn btn-danger btn-sm"
              onClick={() => {
                setReminders((prev) => prev.filter((r) => !r.completed));
                showToast('Cleared completed reminders');
              }}
            >
              <Trash2 size={13} /> Clear completed
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              {route.kind === 'smart' && route.view === 'completed' ? (
                <CheckCircle2 size={24} />
              ) : (
                <Inbox size={24} />
              )}
            </div>
            <h3>
              {route.kind === 'smart' && route.view === 'inbox'
                ? 'Inbox is spotless'
                : 'No reminders here yet'}
            </h3>
            <p>Use the quick-add bar above to capture a reminder in plain English or by voice.</p>
          </div>
        ) : (
          renderReminderList(items)
        )}
      </div>
    );
  };

  return (
    <div className={`app-shell ${selectedReminder ? 'has-inspector' : ''}`}>
      <Sidebar
        route={route}
        lists={lists}
        tags={allTags}
        counts={counts}
        dailyGoal={settings.dailyGoal}
        resolvedTheme={resolvedTheme}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectRoute={(r) => {
          setRoute(r);
          setQuickAddDateOverride(null);
        }}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenNewList={() => setNewListOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onToggleTheme={() =>
          setSettings((s) => ({
            ...s,
            theme: resolvedTheme === 'dark' ? 'light' : 'dark',
          }))
        }
      />

      <main className="main-workspace">
        <header className="main-header">
          <div className="main-header-left">
            <button
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="view-title-group">
              <h1 className="view-title">
                {headerInfo.color && (
                  <span className="list-dot" style={{ width: 12, height: 12, background: headerInfo.color }} />
                )}
                <span>{headerInfo.title}</span>
              </h1>
              <div className="view-subtitle">{headerInfo.subtitle}</div>
            </div>
          </div>

          <div className="main-header-right">
            {route.kind === 'list' && !listMap.get(route.listId)?.isDefault && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => handleDeleteList(route.listId)}
                title="Delete custom list"
              >
                <Trash2 size={14} /> Delete list
              </button>
            )}
          </div>
        </header>

        {!(route.kind === 'smart' && route.view === 'focus') && (
          <QuickAddBar
            lists={lists}
            defaultListId={defaultQuickAddListId}
            defaultDate={defaultQuickAddDate}
            defaultHabit={route.kind === 'smart' && route.view === 'habits'}
            inputRef={quickAddRef}
            onAdd={handleAddReminder}
            onNotify={showToast}
          />
        )}

        <div className="main-scroll">{renderMainContent()}</div>
      </main>

      {selectedReminder && (
        <InspectorDrawer
          reminder={selectedReminder}
          lists={lists}
          onChange={handleUpdateReminder}
          onClose={() => setSelectedId(null)}
          onDuplicate={() => handleDuplicateReminder(selectedReminder.id)}
          onDelete={() => handleDeleteReminder(selectedReminder.id)}
          onStartFocus={() => {
            setFocusLinkedId(selectedReminder.id);
            setRoute({ kind: 'smart', view: 'focus' });
            setSelectedId(null);
          }}
          onNotify={showToast}
        />
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {[
          { view: 'today' as const, label: 'Today', icon: Sun },
          { view: 'upcoming' as const, label: 'Upcoming', icon: CalendarRange },
          { view: 'calendar' as const, label: 'Calendar', icon: CalendarDays },
          { view: 'habits' as const, label: 'Habits', icon: Flame },
          { view: 'focus' as const, label: 'Focus', icon: Timer },
        ].map(({ view, label, icon: Icon }) => {
          const active = route.kind === 'smart' && route.view === view;
          return (
            <button
              key={view}
              className={`mobile-nav-btn ${active ? 'active' : ''}`}
              onClick={() => setRoute({ kind: 'smart', view })}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <AlertStack
        alerts={alerts}
        onComplete={(remId, alertKey) => {
          handleToggleComplete(remId);
          setAlerts((prev) => prev.filter((a) => a.alertKey !== alertKey));
        }}
        onSnooze={(remId, alertKey, preset) => handleSnooze(remId, preset, alertKey)}
        onDismiss={(alertKey) => setAlerts((prev) => prev.filter((a) => a.alertKey !== alertKey))}
      />

      <CommandPalette
        open={paletteOpen}
        reminders={reminders}
        lists={lists}
        onClose={() => setPaletteOpen(false)}
        onSelectRoute={setRoute}
        onSelectReminder={setSelectedId}
        onToggleTheme={() =>
          setSettings((s) => ({
            ...s,
            theme: resolvedTheme === 'dark' ? 'light' : 'dark',
          }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <NewListModal
        open={newListOpen}
        onClose={() => setNewListOpen(false)}
        onCreate={handleCreateList}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        hasSampleReminders={reminders.some((r) => r.isSample)}
        notificationPermission={notifPerm}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={(partial) => setSettings((s) => ({ ...s, ...partial }))}
        onRequestNotifications={handleRequestNotifications}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onExportIcs={handleExportAllIcs}
        onClearSamples={() => {
          setReminders((prev) => prev.filter((r) => !r.isSample));
          showToast('Cleared sample reminders');
        }}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {toastMsg && (
        <div className="toast-notice" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
