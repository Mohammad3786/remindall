import type {
  AppSettings,
  CompletionLogEntry,
  FocusSession,
  Reminder,
  ReminderList,
} from '../types/reminder';
import { DEFAULT_SETTINGS, createDefaultLists } from './seed';

const DB_NAME = 'remindall_db';
const DB_VERSION = 1;
const FALLBACK_KEY = 'remindall_fallback_state_v1';

export interface PersistedState {
  reminders: Reminder[];
  lists: ReminderList[];
  focusSessions: FocusSession[];
  completionLog: CompletionLogEntry[];
  settings: AppSettings;
}

const STORES = ['reminders', 'lists', 'focusSessions', 'completionLog', 'meta'] as const;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: storeName === 'meta' ? 'key' : 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

function readMeta<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('meta', 'readonly');
    const store = tx.objectStore('meta');
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
    req.onerror = () => reject(req.error);
  });
}

function replaceStore<T>(db: IDBDatabase, storeName: string, items: T[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function writeMeta<T>(db: IDBDatabase, key: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('meta', 'readwrite');
    const store = tx.objectStore('meta');
    store.put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function stripLegacyDemoReminders(items: Reminder[]): { cleaned: Reminder[]; removedAny: boolean } {
  const cleaned = items.filter((r) => {
    const legacy = r as Reminder & { isSample?: boolean };
    return !legacy.isSample && !r.id.startsWith('sample_');
  });
  return { cleaned, removedAny: cleaned.length !== items.length };
}

export async function loadInitialState(): Promise<PersistedState> {
  const defaultState = (): PersistedState => ({
    reminders: [],
    lists: createDefaultLists(),
    focusSessions: [],
    completionLog: [],
    settings: { ...DEFAULT_SETTINGS },
  });

  try {
    const db = await openDb();
    const [settings, reminders, lists, focusSessions, completionLog] = await Promise.all([
      readMeta<AppSettings>(db, 'settings'),
      readAll<Reminder>(db, 'reminders'),
      readAll<ReminderList>(db, 'lists'),
      readAll<FocusSession>(db, 'focusSessions'),
      readAll<CompletionLogEntry>(db, 'completionLog'),
    ]);

    if (!settings) {
      const initial = defaultState();
      await saveFullState(initial);
      db.close();
      return initial;
    }

    const { cleaned, removedAny } = stripLegacyDemoReminders(reminders);
    if (removedAny) {
      await replaceStore(db, 'reminders', cleaned);
    }

    db.close();
    return {
      reminders: cleaned,
      lists: lists.length ? lists : createDefaultLists(),
      focusSessions,
      completionLog,
      settings: { ...DEFAULT_SETTINGS, ...settings },
    };
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        const { cleaned, removedAny } = stripLegacyDemoReminders(parsed.reminders || []);
        const next: PersistedState = {
          ...defaultState(),
          ...parsed,
          reminders: cleaned,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        };
        if (removedAny) {
          localStorage.setItem(FALLBACK_KEY, JSON.stringify(next));
        }
        return next;
      }
    } catch {
      // ignore storage errors
    }
    const initial = defaultState();
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(initial));
    } catch {
      // ignore storage errors
    }
    return initial;
  }
}

export async function saveFullState(state: PersistedState): Promise<void> {
  try {
    const db = await openDb();
    await Promise.all([
      replaceStore(db, 'reminders', state.reminders),
      replaceStore(db, 'lists', state.lists),
      replaceStore(db, 'focusSessions', state.focusSessions),
      replaceStore(db, 'completionLog', state.completionLog),
      writeMeta(db, 'settings', state.settings),
    ]);
    db.close();
  } catch {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }
}

export async function saveReminders(reminders: Reminder[]): Promise<void> {
  try {
    const db = await openDb();
    await replaceStore(db, 'reminders', reminders);
    db.close();
  } catch {
    updateFallback((s) => ({ ...s, reminders }));
  }
}

export async function saveLists(lists: ReminderList[]): Promise<void> {
  try {
    const db = await openDb();
    await replaceStore(db, 'lists', lists);
    db.close();
  } catch {
    updateFallback((s) => ({ ...s, lists }));
  }
}

export async function saveFocusSessions(focusSessions: FocusSession[]): Promise<void> {
  try {
    const db = await openDb();
    await replaceStore(db, 'focusSessions', focusSessions);
    db.close();
  } catch {
    updateFallback((s) => ({ ...s, focusSessions }));
  }
}

export async function saveCompletionLog(completionLog: CompletionLogEntry[]): Promise<void> {
  try {
    const db = await openDb();
    await replaceStore(db, 'completionLog', completionLog);
    db.close();
  } catch {
    updateFallback((s) => ({ ...s, completionLog }));
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    const db = await openDb();
    await writeMeta(db, 'settings', settings);
    db.close();
  } catch {
    updateFallback((s) => ({ ...s, settings }));
  }
}

function updateFallback(updater: (prev: PersistedState) => PersistedState): void {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return;
    const next = updater(JSON.parse(raw) as PersistedState);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}
