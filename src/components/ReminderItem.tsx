import {
  AlarmClock,
  BellRing,
  Calendar,
  Check,
  CheckSquare,
  Flame,
  Link2,
  Repeat,
  Timer,
  Trash2,
} from 'lucide-react';
import type { Reminder, ReminderList } from '../types/reminder';
import {
  formatRecurrence,
  formatRelativeDate,
  formatTimeDisplay,
  isDueToday,
  isOverdue,
} from '../utils/dateUtils';

interface ReminderItemProps {
  reminder: Reminder;
  list?: ReminderList;
  isSelected: boolean;
  onSelect: () => void;
  onToggleComplete: () => void;
  onSnoozeHour: () => void;
  onStartFocus: () => void;
  onDelete: () => void;
}

export function ReminderItem({
  reminder,
  list,
  isSelected,
  onSelect,
  onToggleComplete,
  onSnoozeHour,
  onStartFocus,
  onDelete,
}: ReminderItemProps) {
  const overdue = isOverdue(reminder);
  const dueToday = isDueToday(reminder);
  const recLabel = formatRecurrence(reminder.recurrence);
  const doneSubs = reminder.subtasks.filter((s) => s.completed).length;

  return (
    <div
      className={`reminder-item ${isSelected ? 'selected' : ''} ${reminder.completed ? 'completed' : ''}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <button
        type="button"
        className={`check-circle ${reminder.completed ? 'checked' : reminder.priority}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
        aria-label={reminder.completed ? `Restore ${reminder.title}` : `Complete ${reminder.title}`}
      >
        <Check size={12} strokeWidth={3} />
      </button>

      <div className="reminder-body">
        <div className="reminder-title-row">
          <span className="reminder-title">{reminder.title}</span>
        </div>

        {reminder.notes && (
          <div className="reminder-notes-preview">{reminder.notes}</div>
        )}

        <div className="reminder-meta">
          {reminder.dueDate && (
            <span className={`meta-item ${overdue ? 'overdue' : dueToday ? 'today' : ''}`}>
              <Calendar size={12} />
              <span>
                {formatRelativeDate(reminder.dueDate)}
                {reminder.dueTime ? ` · ${formatTimeDisplay(reminder.dueTime)}` : ''}
              </span>
            </span>
          )}

          {recLabel && (
            <span className="meta-item">
              <Repeat size={12} />
              <span>{recLabel}</span>
            </span>
          )}

          {reminder.nagEnabled && !reminder.completed && (
            <span className="meta-item nag" title={`Repeats every ${reminder.nagIntervalMinutes} min until done`}>
              <BellRing size={12} />
              <span>Nag {reminder.nagIntervalMinutes}m</span>
            </span>
          )}

          {reminder.isHabit && reminder.streak > 0 && (
            <span className="meta-item streak">
              <Flame size={12} />
              <span>{reminder.streak}d</span>
            </span>
          )}

          {reminder.subtasks.length > 0 && (
            <span className="meta-item mono">
              <CheckSquare size={12} />
              <span>
                {doneSubs}/{reminder.subtasks.length}
              </span>
            </span>
          )}

          {reminder.url && (
            <a
              href={reminder.url}
              target="_blank"
              rel="noreferrer"
              className="meta-item inline-link"
              onClick={(e) => e.stopPropagation()}
            >
              <Link2 size={12} />
              <span>Link</span>
            </a>
          )}

          {list && (
            <span className="meta-item">
              <span className="list-dot" style={{ background: list.color }} />
              <span>{list.name}</span>
            </span>
          )}

          {reminder.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="meta-item">
              #{tag}
            </span>
          ))}
        </div>
      </div>

      <div className="reminder-actions" onClick={(e) => e.stopPropagation()}>
        {!reminder.completed && (
          <>
            <button
              className="icon-btn"
              onClick={onStartFocus}
              title="Focus on this reminder"
              aria-label="Start focus timer"
            >
              <Timer size={15} />
            </button>
            <button
              className="icon-btn"
              onClick={onSnoozeHour}
              title="Snooze 1 hour"
              aria-label="Snooze 1 hour"
            >
              <AlarmClock size={15} />
            </button>
          </>
        )}
        <button
          className="icon-btn danger"
          onClick={onDelete}
          title="Delete reminder"
          aria-label="Delete reminder"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
