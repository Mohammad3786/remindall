import { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Reminder, ReminderList } from '../types/reminder';
import { formatTimeDisplay, toDateKey, todayKey } from '../utils/dateUtils';
import { ReminderItem } from './ReminderItem';

interface CalendarViewProps {
  reminders: Reminder[];
  lists: ReminderList[];
  selectedId: string | null;
  onSelectReminder: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onSnoozeHour: (id: string) => void;
  onStartFocus: (id: string) => void;
  onDelete: (id: string) => void;
  onQuickAddForDate: (dateKey: string) => void;
}

export function CalendarView({
  reminders,
  lists,
  selectedId,
  onSelectReminder,
  onToggleComplete,
  onSnoozeHour,
  onStartFocus,
  onDelete,
  onQuickAddForDate,
}: CalendarViewProps) {
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState<Date>(new Date());
  const [selectedDay, setSelectedDay] = useState<string>(todayKey());

  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  const days = useMemo(() => {
    if (mode === 'week') {
      const start = startOfWeek(cursor, { weekStartsOn: 0 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
    const result: Date[] = [];
    let d = start;
    while (d <= end) {
      result.push(d);
      d = addDays(d, 1);
    }
    return result;
  }, [cursor, mode]);

  const byDate = useMemo(() => {
    const map = new Map<string, Reminder[]>();
    for (const r of reminders) {
      if (!r.dueDate) continue;
      const existing = map.get(r.dueDate) || [];
      existing.push(r);
      map.set(r.dueDate, existing);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99'));
    }
    return map;
  }, [reminders]);

  const today = todayKey();
  const dayReminders = byDate.get(selectedDay) || [];

  const shift = (dir: -1 | 1) => {
    if (mode === 'month') {
      setCursor((c) => (dir === 1 ? addMonths(c, 1) : subMonths(c, 1)));
    } else {
      setCursor((c) => (dir === 1 ? addWeeks(c, 1) : subWeeks(c, 1)));
    }
  };

  return (
    <div className="content-column wide">
      <div className="calendar-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 className="calendar-month-label">{format(cursor, mode === 'month' ? 'MMMM yyyy' : "'Week of' MMM d, yyyy")}</h2>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous period">
              <ChevronLeft size={17} />
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setCursor(new Date());
                setSelectedDay(today);
              }}
            >
              Today
            </button>
            <button className="icon-btn" onClick={() => shift(1)} aria-label="Next period">
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <div className="segmented" style={{ width: 160 }}>
          <button
            type="button"
            className={mode === 'month' ? 'active' : ''}
            onClick={() => setMode('month')}
          >
            Month
          </button>
          <button
            type="button"
            className={mode === 'week' ? 'active' : ''}
            onClick={() => setMode('week')}
          >
            Week
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dow) => (
          <div key={dow} className="calendar-dow">
            {dow}
          </div>
        ))}
        {days.map((d) => {
          const key = toDateKey(d);
          const items = byDate.get(key) || [];
          const isOutside = mode === 'month' && !isSameMonth(d, cursor);
          const isSelected = key === selectedDay;
          const isToday = key === today;
          const maxVisible = mode === 'week' ? 8 : 3;

          return (
            <button
              type="button"
              key={key}
              className={`calendar-cell ${isOutside ? 'outside' : ''} ${isSelected ? 'selected' : ''}`}
              style={mode === 'week' ? { minHeight: 200 } : undefined}
              onClick={() => setSelectedDay(key)}
            >
              <span className={`calendar-day-num ${isToday ? 'today' : ''}`}>
                {format(d, 'd')}
              </span>
              {items.slice(0, maxVisible).map((r) => {
                const list = listMap.get(r.listId);
                return (
                  <span
                    key={r.id}
                    className={`calendar-event-pill ${r.completed ? 'done' : ''}`}
                  >
                    <span
                      className="list-dot"
                      style={{ width: 6, height: 6, background: list?.color || 'var(--accent)' }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {r.dueTime ? `${formatTimeDisplay(r.dueTime).replace(':00 ', '').replace(' ', '')} ` : ''}
                      {r.title}
                    </span>
                  </span>
                );
              })}
              {items.length > maxVisible && (
                <span className="calendar-more">+{items.length - maxVisible} more</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="calendar-day-panel">
        <div className="group-header" style={{ marginBottom: 10 }}>
          <span className="group-title" style={{ fontSize: 14, color: 'var(--text-primary)' }}>
            {format(new Date(`${selectedDay}T00:00:00`), 'EEEE, MMMM d')}
            <span className="group-count">({dayReminders.length})</span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onQuickAddForDate(selectedDay)}
          >
            <Plus size={13} /> Add to this day
          </button>
        </div>

        {dayReminders.length === 0 ? (
          <p className="helper-text" style={{ margin: '10px 0 4px' }}>
            Nothing scheduled on this day yet.
          </p>
        ) : (
          <div className="reminder-list">
            {dayReminders.map((r) => (
              <ReminderItem
                key={r.id}
                reminder={r}
                list={listMap.get(r.listId)}
                isSelected={selectedId === r.id}
                onSelect={() => onSelectReminder(r.id)}
                onToggleComplete={() => onToggleComplete(r.id)}
                onSnoozeHour={() => onSnoozeHour(r.id)}
                onStartFocus={() => onStartFocus(r.id)}
                onDelete={() => onDelete(r.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
