import { useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  Check,
  Copy,
  Flame,
  Link2,
  Plus,
  Repeat,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AlertOffsetMinutes,
  Priority,
  RecurrenceFrequency,
  Reminder,
  ReminderList,
} from '../types/reminder';
import { formatAlertOffset } from '../utils/dateUtils';
import { downloadFile, generateIcs } from '../utils/exportUtils';
import { createId } from '../utils/id';

interface InspectorDrawerProps {
  reminder: Reminder;
  lists: ReminderList[];
  onChange: (updated: Reminder) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onStartFocus: () => void;
  onNotify: (msg: string) => void;
}

const ALERT_OFFSETS: AlertOffsetMinutes[] = [0, 5, 15, 30, 60, 1440, 10080];
const NAG_INTERVALS = [1, 5, 10, 15, 30];

export function InspectorDrawer({
  reminder,
  lists,
  onChange,
  onClose,
  onDuplicate,
  onDelete,
  onStartFocus,
  onNotify,
}: InspectorDrawerProps) {
  const [newSubtask, setNewSubtask] = useState('');
  const [newTag, setNewTag] = useState('');

  const patch = (partial: Partial<Reminder>) => {
    onChange({
      ...reminder,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleOffset = (mins: AlertOffsetMinutes) => {
    const exists = reminder.alertOffsets.includes(mins);
    const next = exists
      ? reminder.alertOffsets.filter((m) => m !== mins)
      : [...reminder.alertOffsets, mins].sort((a, b) => a - b);
    patch({ alertOffsets: next });
  };

  const addSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    patch({
      subtasks: [
        ...reminder.subtasks,
        { id: createId('st'), title: newSubtask.trim(), completed: false },
      ],
    });
    setNewSubtask('');
  };

  const addTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTag.trim().replace(/^#/, '').toLowerCase();
    if (!clean || reminder.tags.includes(clean)) {
      setNewTag('');
      return;
    }
    patch({ tags: [...reminder.tags, clean] });
    setNewTag('');
  };

  const handleExportSingleIcs = () => {
    if (!reminder.dueDate) {
      onNotify('Add a due date before exporting to calendar (.ics).');
      return;
    }
    const safeName = reminder.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'reminder';
    downloadFile(generateIcs([reminder]), `${safeName}.ics`, 'text/calendar;charset=utf-8');
    onNotify('Exported .ics calendar file.');
  };

  return (
    <aside className="inspector" aria-label="Reminder details inspector">
      <div className="inspector-header">
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)' }}>
          Details
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className="icon-btn"
            onClick={onStartFocus}
            title="Start focus session on this reminder"
            aria-label="Focus on reminder"
          >
            <Timer size={16} />
          </button>
          <button
            className="icon-btn"
            onClick={handleExportSingleIcs}
            title="Export as .ics calendar event"
            aria-label="Export .ics"
          >
            <CalendarPlus size={16} />
          </button>
          <button
            className="icon-btn"
            onClick={onClose}
            title="Close inspector (Esc)"
            aria-label="Close inspector"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      <div className="inspector-scroll">
        <textarea
          className="inspector-title-input"
          rows={2}
          value={reminder.title}
          onChange={(e) => patch({ title: e.target.value })}
          placeholder="Reminder title"
          aria-label="Reminder title"
        />

        <textarea
          className="inspector-notes-input"
          value={reminder.notes}
          onChange={(e) => patch({ notes: e.target.value })}
          placeholder="Add notes, details, dosage, account number, or instructions…"
          aria-label="Notes"
        />

        <div className="field-grid">
          <div className="field">
            <label className="field-label" htmlFor="insp-date">Due Date</label>
            <input
              id="insp-date"
              type="date"
              className="input mono"
              value={reminder.dueDate || ''}
              onChange={(e) => patch({ dueDate: e.target.value || null, firedAlertKeys: [] })}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="insp-time">Time</label>
            <input
              id="insp-time"
              type="time"
              className="input mono"
              value={reminder.dueTime || ''}
              onChange={(e) => patch({ dueTime: e.target.value || null, firedAlertKeys: [] })}
            />
          </div>
        </div>

        <div className="field-grid">
          <div className="field">
            <label className="field-label" htmlFor="insp-list">List</label>
            <select
              id="insp-list"
              className="select"
              value={reminder.listId}
              onChange={(e) => patch({ listId: e.target.value })}
            >
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">Priority</span>
            <div className="segmented">
              {(['p1', 'p2', 'p3', 'p4'] as Priority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={reminder.priority === p ? 'active' : ''}
                  style={{
                    color:
                      reminder.priority === p
                        ? p === 'p1'
                          ? 'var(--p1)'
                          : p === 'p2'
                            ? 'var(--p2)'
                            : p === 'p3'
                              ? 'var(--p3)'
                              : undefined
                        : undefined,
                  }}
                  onClick={() => patch({ priority: p })}
                >
                  {p.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Recurrence */}
        <div className="field">
          <label className="field-label" htmlFor="insp-rec">
            <Repeat size={12} /> Repeat
          </label>
          <div className="field-grid">
            <select
              id="insp-rec"
              className="select"
              value={reminder.recurrence.frequency}
              onChange={(e) =>
                patch({
                  recurrence: {
                    ...reminder.recurrence,
                    frequency: e.target.value as RecurrenceFrequency,
                    interval: Math.max(1, reminder.recurrence.interval || 1),
                  },
                })
              }
            >
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays (Mon–Fri)</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="custom">Every N days</option>
            </select>
            {reminder.recurrence.frequency !== 'none' && reminder.recurrence.frequency !== 'weekdays' && (
              <input
                type="number"
                min={1}
                max={365}
                className="input mono"
                value={reminder.recurrence.interval || 1}
                onChange={(e) =>
                  patch({
                    recurrence: {
                      ...reminder.recurrence,
                      interval: Math.max(1, Number(e.target.value) || 1),
                    },
                  })
                }
                aria-label="Recurrence interval"
              />
            )}
          </div>
        </div>

        {/* Persistent Nag & Habit Toggles */}
        <div className="field" style={{ gap: 8 }}>
          <div className="switch-row">
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                <BellRing size={14} style={{ color: 'var(--p2)' }} />
                Persistent Nag
              </div>
              <div className="helper-text">Keep alerting until completed or snoozed</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminder.nagEnabled}
              className={`switch ${reminder.nagEnabled ? 'on' : ''}`}
              onClick={() => patch({ nagEnabled: !reminder.nagEnabled })}
            />
          </div>

          {reminder.nagEnabled && (
            <div className="chip-toggle-grid">
              {NAG_INTERVALS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`toggle-chip mono ${reminder.nagIntervalMinutes === m ? 'active' : ''}`}
                  onClick={() => patch({ nagIntervalMinutes: m })}
                >
                  Every {m}m
                </button>
              ))}
            </div>
          )}

          <div className="switch-row">
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Flame size={14} style={{ color: '#ea580c' }} />
                Track as Habit
              </div>
              <div className="helper-text">
                Show in Habits & track daily streak ({reminder.streak}d current · {reminder.bestStreak}d best)
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminder.isHabit}
              className={`switch ${reminder.isHabit ? 'on' : ''}`}
              onClick={() => patch({ isHabit: !reminder.isHabit })}
            />
          </div>
        </div>

        {/* Advance Alerts */}
        <div className="field">
          <span className="field-label">
            <Bell size={12} /> Alerts
          </span>
          <div className="chip-toggle-grid">
            {ALERT_OFFSETS.map((mins) => (
              <button
                key={mins}
                type="button"
                className={`toggle-chip ${reminder.alertOffsets.includes(mins) ? 'active' : ''}`}
                onClick={() => toggleOffset(mins)}
              >
                {formatAlertOffset(mins)}
              </button>
            ))}
          </div>
        </div>

        {/* Subtasks */}
        <div className="field">
          <span className="field-label">
            Subtasks ({reminder.subtasks.filter((s) => s.completed).length}/{reminder.subtasks.length})
          </span>
          <div className="subtask-list">
            {reminder.subtasks.map((st) => (
              <div key={st.id} className="subtask-row">
                <button
                  type="button"
                  className={`check-circle ${st.completed ? 'checked' : ''}`}
                  style={{ width: 17, height: 17, marginTop: 0 }}
                  onClick={() =>
                    patch({
                      subtasks: reminder.subtasks.map((item) =>
                        item.id === st.id ? { ...item, completed: !item.completed } : item
                      ),
                    })
                  }
                  aria-label={`Toggle subtask ${st.title}`}
                >
                  <Check size={10} strokeWidth={3} />
                </button>
                <span className={st.completed ? 'done' : ''}>{st.title}</span>
                <button
                  type="button"
                  className="icon-btn danger"
                  style={{ width: 24, height: 24 }}
                  onClick={() =>
                    patch({
                      subtasks: reminder.subtasks.filter((item) => item.id !== st.id),
                    })
                  }
                  aria-label="Remove subtask"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
          <form className="subtask-add-row" onSubmit={addSubtask}>
            <input
              type="text"
              className="input"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Add checklist item…"
              style={{ height: 32 }}
            />
            <button type="submit" className="btn btn-secondary btn-sm" style={{ height: 32 }}>
              <Plus size={14} />
            </button>
          </form>
        </div>

        {/* Tags */}
        <div className="field">
          <span className="field-label">Tags</span>
          {reminder.tags.length > 0 && (
            <div className="chip-toggle-grid" style={{ marginBottom: 4 }}>
              {reminder.tags.map((tag) => (
                <span key={tag} className="parsed-chip tag">
                  #{tag}
                  <button
                    type="button"
                    onClick={() => patch({ tags: reminder.tags.filter((t) => t !== tag) })}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <form className="subtask-add-row" onSubmit={addTag}>
            <input
              type="text"
              className="input"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder="Add tag (e.g. bills, travel)…"
              style={{ height: 32 }}
            />
            <button type="submit" className="btn btn-secondary btn-sm" style={{ height: 32 }}>
              Add
            </button>
          </form>
        </div>

        {/* URL Link */}
        <div className="field">
          <label className="field-label" htmlFor="insp-url">
            <Link2 size={12} /> Reference Link
          </label>
          <input
            id="insp-url"
            type="url"
            className="input"
            value={reminder.url}
            onChange={(e) => patch({ url: e.target.value })}
            placeholder="https://…"
          />
        </div>
      </div>

      <div className="inspector-footer">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDuplicate}>
          <Copy size={14} /> Duplicate
        </button>
        <button type="button" className="btn btn-danger btn-sm" onClick={onDelete}>
          <Trash2 size={14} /> Delete
        </button>
      </div>
    </aside>
  );
}
