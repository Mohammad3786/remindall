import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { CheckCircle2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import type { AlertTone, AppSettings, FocusSession, Reminder } from '../types/reminder';
import { playAlertTone } from '../utils/audio';

type FocusMode = 'focus' | 'shortBreak' | 'longBreak';

interface FocusTimerViewProps {
  reminders: Reminder[];
  sessions: FocusSession[];
  settings: AppSettings;
  linkedReminderId: string | null;
  onChangeLinkedReminder: (id: string | null) => void;
  onCompleteSession: (mode: FocusMode, durationMinutes: number, reminderId: string | null) => void;
  onCompleteReminder: (id: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  tone: AlertTone;
}

export function FocusTimerView({
  reminders,
  sessions,
  settings,
  linkedReminderId,
  onChangeLinkedReminder,
  onCompleteSession,
  onCompleteReminder,
  onUpdateSettings,
  tone,
}: FocusTimerViewProps) {
  const [mode, setMode] = useState<FocusMode>('focus');
  const [isRunning, setIsRunning] = useState(false);

  const durationForMode = (m: FocusMode) =>
    m === 'focus'
      ? settings.focusMinutes
      : m === 'shortBreak'
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes;

  const [secondsLeft, setSecondsLeft] = useState(durationForMode('focus') * 60);

  const totalSeconds = Math.max(60, durationForMode(mode) * 60);
  const progress = 1 - secondsLeft / totalSeconds;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const activeReminders = useMemo(
    () => reminders.filter((r) => !r.completed),
    [reminders]
  );

  const linkedReminder = activeReminders.find((r) => r.id === linkedReminderId) || null;

  useEffect(() => {
    if (!isRunning) {
      setSecondsLeft(durationForMode(mode) * 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, settings.focusMinutes, settings.shortBreakMinutes, settings.longBreakMinutes]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          playAlertTone(tone);
          onCompleteSession(mode, durationForMode(mode), linkedReminderId);
          const nextMode: FocusMode = mode === 'focus' ? 'shortBreak' : 'focus';
          setMode(nextMode);
          return durationForMode(nextMode) * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, mode, linkedReminderId, tone]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const todayFocusSessions = sessions.filter(
    (s) => s.mode === 'focus' && s.completedAt.startsWith(format(new Date(), 'yyyy-MM-dd'))
  );
  const todayMinutes = todayFocusSessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  const switchMode = (next: FocusMode) => {
    setIsRunning(false);
    setMode(next);
    setSecondsLeft(durationForMode(next) * 60);
  };

  return (
    <div className="content-column wide">
      <div className="focus-layout">
        <div className="focus-card">
          <div className="segmented" style={{ width: '100%', maxWidth: 340 }}>
            <button
              type="button"
              className={mode === 'focus' ? 'active' : ''}
              onClick={() => switchMode('focus')}
            >
              Focus
            </button>
            <button
              type="button"
              className={mode === 'shortBreak' ? 'active' : ''}
              onClick={() => switchMode('shortBreak')}
            >
              Short Break
            </button>
            <button
              type="button"
              className={mode === 'longBreak' ? 'active' : ''}
              onClick={() => switchMode('longBreak')}
            >
              Long Break
            </button>
          </div>

          <div className="timer-ring-wrap">
            <svg width="240" height="240" viewBox="0 0 240 240" className="timer-ring-svg">
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="10"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke={mode === 'focus' ? 'var(--accent)' : 'var(--p3)'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 500ms linear' }}
              />
            </svg>
            <div className="timer-center">
              <div className="timer-digits">
                {mins}:{secs}
              </div>
              <div className="timer-mode-label">
                {mode === 'focus' ? 'Deep Focus' : mode === 'shortBreak' ? 'Recharge' : 'Long Break'}
              </div>
            </div>
          </div>

          <div className="field" style={{ width: '100%', maxWidth: 360 }}>
            <label className="field-label" htmlFor="focus-task-select">
              Focusing On
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select
                id="focus-task-select"
                className="select"
                value={linkedReminderId || ''}
                onChange={(e) => onChangeLinkedReminder(e.target.value || null)}
              >
                <option value="">Free focus session (no reminder linked)</option>
                {activeReminders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
              {linkedReminder && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  title="Mark linked reminder complete"
                  onClick={() => {
                    onCompleteReminder(linkedReminder.id);
                    onChangeLinkedReminder(null);
                  }}
                >
                  <CheckCircle2 size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="timer-controls">
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setIsRunning(false);
                setSecondsLeft(durationForMode(mode) * 60);
              }}
              title="Reset timer"
              aria-label="Reset timer"
            >
              <RotateCcw size={18} />
            </button>
            <button
              type="button"
              id="btn-focus-toggle"
              className="timer-play-btn"
              onClick={() => setIsRunning((r) => !r)}
            >
              {isRunning ? <Pause size={18} /> : <Play size={18} />}
              {isRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => switchMode(mode === 'focus' ? 'shortBreak' : 'focus')}
              title="Skip to next phase"
              aria-label="Skip phase"
            >
              <SkipForward size={18} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="focus-side-card">
            <h3 style={{ fontSize: 14, fontWeight: 600 }}>Today’s Focus</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span className="stat-value" style={{ fontSize: 28 }}>{todayMinutes} min</span>
              <span className="helper-text mono">{todayFocusSessions.length} sessions</span>
            </div>
            <div className="field-grid" style={{ marginTop: 4 }}>
              <div className="field">
                <label className="field-label" htmlFor="dur-focus">Focus (m)</label>
                <input
                  id="dur-focus"
                  type="number"
                  min={1}
                  max={120}
                  className="input mono"
                  value={settings.focusMinutes}
                  onChange={(e) =>
                    onUpdateSettings({ focusMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 25)) })
                  }
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="dur-break">Break (m)</label>
                <input
                  id="dur-break"
                  type="number"
                  min={1}
                  max={60}
                  className="input mono"
                  value={settings.shortBreakMinutes}
                  onChange={(e) =>
                    onUpdateSettings({ shortBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 5)) })
                  }
                />
              </div>
            </div>
          </div>

          <div className="focus-side-card">
            <h3 style={{ fontSize: 14, fontWeight: 600 }}>Recent Sessions</h3>
            {sessions.length === 0 ? (
              <p className="helper-text" style={{ margin: 0 }}>
                Completed focus sessions will appear here and persist locally.
              </p>
            ) : (
              <div>
                {sessions.slice(0, 6).map((s) => (
                  <div key={s.id} className="session-log-item">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.reminderTitle || (s.mode === 'focus' ? 'Focus session' : 'Break')}
                      </div>
                      <div className="helper-text">
                        {format(new Date(s.completedAt), 'MMM d, h:mm a')}
                      </div>
                    </div>
                    <span className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>
                      {s.durationMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
