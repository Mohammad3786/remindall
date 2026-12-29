import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Flame,
  Inbox,
  Layers,
  Moon,
  Search,
  Settings,
  Sun,
  Timer,
} from 'lucide-react';
import type { ActiveRoute, Reminder, ReminderList } from '../types/reminder';
import { formatRelativeDate } from '../utils/dateUtils';
import { ListIcon } from './ListIcon';

interface CommandPaletteProps {
  open: boolean;
  reminders: Reminder[];
  lists: ReminderList[];
  onClose: () => void;
  onSelectRoute: (route: ActiveRoute) => void;
  onSelectReminder: (id: string) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function CommandPalette({
  open,
  reminders,
  lists,
  onClose,
  onSelectRoute,
  onSelectReminder,
  onToggleTheme,
  onOpenSettings,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const matchingReminders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reminders
      .filter((r) => {
        if (!q) return !r.completed;
        return (
          r.title.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.tags.some((t) => t.includes(q))
        );
      })
      .slice(0, 8);
  }, [reminders, query]);

  const views = useMemo(() => {
    const all = [
      { label: 'Go to Today', route: { kind: 'smart', view: 'today' } as ActiveRoute, icon: Sun },
      { label: 'Go to Inbox', route: { kind: 'smart', view: 'inbox' } as ActiveRoute, icon: Inbox },
      { label: 'Go to Calendar', route: { kind: 'smart', view: 'calendar' } as ActiveRoute, icon: CalendarDays },
      { label: 'Go to Habits & Streaks', route: { kind: 'smart', view: 'habits' } as ActiveRoute, icon: Flame },
      { label: 'Go to Focus Timer', route: { kind: 'smart', view: 'focus' } as ActiveRoute, icon: Timer },
      { label: 'Go to All Reminders', route: { kind: 'smart', view: 'all' } as ActiveRoute, icon: Layers },
      { label: 'Go to Completed', route: { kind: 'smart', view: 'completed' } as ActiveRoute, icon: CheckCircle2 },
    ];
    const q = query.trim().toLowerCase();
    return q ? all.filter((v) => v.label.toLowerCase().includes(q)) : all.slice(0, 4);
  }, [query]);

  const matchingLists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return lists.filter((l) => l.name.toLowerCase().includes(q));
  }, [lists, query]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search and command palette"
    >
      <div className="palette-card" onClick={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <Search size={17} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            className="palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reminders, tags, lists, or jump to a view…"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
          />
          <kbd className="kbd">ESC</kbd>
        </div>

        <div className="palette-results">
          {matchingReminders.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div className="nav-section-header">Reminders</div>
              {matchingReminders.map((r) => (
                <button
                  key={r.id}
                  className="palette-item"
                  onClick={() => {
                    onSelectReminder(r.id);
                    onClose();
                  }}
                >
                  <span className="palette-item-left">
                    <span
                      className="list-dot"
                      style={{
                        background: r.completed
                          ? 'var(--text-muted)'
                          : r.priority === 'p1'
                            ? 'var(--p1)'
                            : r.priority === 'p2'
                              ? 'var(--p2)'
                              : 'var(--accent)',
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.title}
                    </span>
                  </span>
                  <span className="helper-text mono">{formatRelativeDate(r.dueDate)}</span>
                </button>
              ))}
            </div>
          )}

          {matchingLists.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div className="nav-section-header">Lists</div>
              {matchingLists.map((l) => (
                <button
                  key={l.id}
                  className="palette-item"
                  onClick={() => {
                    onSelectRoute({ kind: 'list', listId: l.id });
                    onClose();
                  }}
                >
                  <span className="palette-item-left">
                    <ListIcon name={l.icon} size={15} color={l.color} />
                    <span>{l.name}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {views.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div className="nav-section-header">Navigation</div>
              {views.map(({ label, route, icon: Icon }) => (
                <button
                  key={label}
                  className="palette-item"
                  onClick={() => {
                    onSelectRoute(route);
                    onClose();
                  }}
                >
                  <span className="palette-item-left">
                    <Icon size={15} style={{ color: 'var(--text-secondary)' }} />
                    <span>{label}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="nav-section-header">Actions</div>
            <button
              className="palette-item"
              onClick={() => {
                onToggleTheme();
                onClose();
              }}
            >
              <span className="palette-item-left">
                <Moon size={15} />
                <span>Toggle Light / Dark theme</span>
              </span>
            </button>
            <button
              className="palette-item"
              onClick={() => {
                onOpenSettings();
                onClose();
              }}
            >
              <span className="palette-item-left">
                <Settings size={15} />
                <span>Open Settings & Backup</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
