import { useMemo } from 'react';
import { Check, Flame, Trophy } from 'lucide-react';
import type { Reminder, ReminderList } from '../types/reminder';
import { formatRecurrence, getLast7Days, todayKey } from '../utils/dateUtils';

interface HabitsViewProps {
  reminders: Reminder[];
  lists: ReminderList[];
  onToggleHabitDay: (reminderId: string, dateKey: string) => void;
  onSelectReminder: (id: string) => void;
}

export function HabitsView({
  reminders,
  lists,
  onToggleHabitDay,
  onSelectReminder,
}: HabitsViewProps) {
  const habits = useMemo(
    () => reminders.filter((r) => r.isHabit || r.recurrence.frequency !== 'none'),
    [reminders]
  );
  const last7 = useMemo(() => getLast7Days(), []);
  const today = todayKey();
  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  const stats = useMemo(() => {
    const doneToday = habits.filter((h) => h.completionDates.includes(today)).length;
    const longestStreak = habits.reduce((acc, h) => Math.max(acc, h.bestStreak), 0);
    const totalPossible = Math.max(1, habits.length * 7);
    const completedWeek = habits.reduce(
      (acc, h) => acc + last7.filter((d) => h.completionDates.includes(d.key)).length,
      0
    );
    return {
      doneToday,
      longestStreak,
      weeklyPct: Math.round((completedWeek / totalPossible) * 100),
    };
  }, [habits, last7, today]);

  if (habits.length === 0) {
    return (
      <div className="content-column">
        <div className="empty-state">
          <div className="empty-icon">
            <Flame size={22} />
          </div>
          <h3>No recurring habits yet</h3>
          <p>
            Add a reminder like “Drink water every day 9am #habits” or toggle “Track as Habit” in any reminder’s details.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="content-column">
      <div className="habit-summary-row">
        <div className="stat-tile">
          <div className="stat-label">Completed Today</div>
          <div className="stat-value">
            {stats.doneToday}
            <span style={{ fontSize: 15, color: 'var(--text-muted)', fontWeight: 500 }}>
              /{habits.length}
            </span>
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">7-Day Consistency</div>
          <div className="stat-value">{stats.weeklyPct}%</div>
          <div className="progress-bar-track" style={{ marginTop: 8 }}>
            <div className="progress-bar-fill" style={{ width: `${stats.weeklyPct}%` }} />
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Best Streak</div>
          <div className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Trophy size={18} style={{ color: '#ea580c' }} />
            {stats.longestStreak}d
          </div>
        </div>
      </div>

      <div className="habit-list">
        {habits.map((h) => {
          const doneToday = h.completionDates.includes(today);
          const list = listMap.get(h.listId);
          return (
            <div key={h.id} className="habit-row">
              <div
                className="habit-left"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectReminder(h.id)}
              >
                <button
                  type="button"
                  className={`check-circle ${doneToday ? 'checked' : h.priority}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleHabitDay(h.id, today);
                  }}
                  aria-label={`Check in ${h.title} for today`}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <div style={{ minWidth: 0 }}>
                  <div className="habit-info-title">{h.title}</div>
                  <div className="habit-info-sub">
                    {list && (
                      <span className="meta-item">
                        <span className="list-dot" style={{ background: list.color, width: 7, height: 7 }} />
                        {list.name}
                      </span>
                    )}
                    {h.recurrence.frequency !== 'none' && (
                      <span>{formatRecurrence(h.recurrence)}</span>
                    )}
                    <span className="meta-item streak">
                      <Flame size={12} /> {h.streak}d
                    </span>
                    <span>Best {h.bestStreak}d</span>
                  </div>
                </div>
              </div>

              <div className="habit-days" aria-label="Last 7 days">
                {last7.map((d) => {
                  const isDone = h.completionDates.includes(d.key);
                  return (
                    <button
                      type="button"
                      key={d.key}
                      className={`habit-day-dot ${isDone ? 'done' : ''} ${d.isToday ? 'today' : ''}`}
                      onClick={() => onToggleHabitDay(h.id, d.key)}
                      title={`${d.key}: ${isDone ? 'Completed (click to undo)' : 'Click to mark done'}`}
                      aria-label={`${h.title} ${d.key}`}
                    >
                      {isDone ? <Check size={12} strokeWidth={3} /> : d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
