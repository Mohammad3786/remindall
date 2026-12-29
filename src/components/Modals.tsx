import { useRef, useState } from 'react';
import { Bell, Calendar, Download, Trash2, Upload, Volume2, X } from 'lucide-react';
import type { AlertTone, AppSettings, ListIconName, ThemeMode } from '../types/reminder';
import { playAlertTone } from '../utils/audio';
import { ListIcon } from './ListIcon';

const LIST_COLORS = [
  '#0D9488',
  '#2563EB',
  '#059669',
  '#D97706',
  '#EA580C',
  '#E11D48',
  '#475569',
  '#0891B2',
];

const LIST_ICONS: ListIconName[] = [
  'bookmark',
  'home',
  'briefcase',
  'heart',
  'receipt',
  'gift',
  'flame',
  'shopping-cart',
  'car',
  'book',
  'star',
  'user',
];

interface NewListModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, color: string, icon: ListIconName) => void;
}

export function NewListModal({ open, onClose, onCreate }: NewListModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(LIST_COLORS[0]);
  const [icon, setIcon] = useState<ListIconName>('bookmark');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), color, icon);
    setName('');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Create new list">
      <form className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-header">
          <h2>Create New List</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">
          <div className="field">
            <label className="field-label" htmlFor="new-list-name">List Name</label>
            <input
              id="new-list-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Travel, Pets, Subscriptions, Fitness"
              autoFocus
            />
          </div>
          <div className="field">
            <span className="field-label">Color</span>
            <div className="swatch-row">
              {LIST_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch ${color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Icon</span>
            <div className="chip-toggle-grid">
              {LIST_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  className={`icon-btn ${icon === ic ? 'active' : ''}`}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    background: icon === ic ? 'var(--accent-soft)' : 'var(--bg-input)',
                  }}
                  onClick={() => setIcon(ic)}
                  aria-label={`Icon ${ic}`}
                >
                  <ListIcon name={ic} size={16} color={icon === ic ? color : undefined} />
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
            Create List
          </button>
        </div>
      </form>
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  hasSampleReminders: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  onClose: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onRequestNotifications: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onExportIcs: () => void;
  onClearSamples: () => void;
}

export function SettingsModal({
  open,
  settings,
  hasSampleReminders,
  notificationPermission,
  onClose,
  onUpdateSettings,
  onRequestNotifications,
  onExportJson,
  onImportJson,
  onExportIcs,
  onClearSamples,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Settings and backup">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Settings & Backup</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">
          <div className="field">
            <span className="field-label">Appearance</span>
            <div className="segmented">
              {(['system', 'light', 'dark'] as ThemeMode[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={settings.theme === t ? 'active' : ''}
                  onClick={() => onUpdateSettings({ theme: t })}
                >
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="field-grid">
            <div className="field">
              <label className="field-label" htmlFor="set-tone">Alert Sound</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <select
                  id="set-tone"
                  className="select"
                  value={settings.alertTone}
                  onChange={(e) => onUpdateSettings({ alertTone: e.target.value as AlertTone })}
                >
                  <option value="bell">Soft Bell</option>
                  <option value="ping">Crisp Ping</option>
                  <option value="marimba">Gentle Marimba</option>
                  <option value="none">Muted</option>
                </select>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => playAlertTone(settings.alertTone)}
                  title="Preview sound"
                  aria-label="Preview sound"
                >
                  <Volume2 size={15} />
                </button>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="set-goal">Daily Goal</label>
              <input
                id="set-goal"
                type="number"
                min={1}
                max={50}
                className="input mono"
                value={settings.dailyGoal}
                onChange={(e) =>
                  onUpdateSettings({ dailyGoal: Math.max(1, Math.min(50, Number(e.target.value) || 5)) })
                }
              />
            </div>
          </div>

          <div className="switch-row">
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Bell size={15} style={{ color: 'var(--accent)' }} />
                Browser Notifications
              </div>
              <div className="helper-text">
                {notificationPermission === 'granted'
                  ? 'Granted — alerts fire while RemindAll is open. Export .ics for closed-app OS calendar alarms.'
                  : notificationPermission === 'denied'
                    ? 'Blocked in browser settings. In-app banners and chimes still work.'
                    : notificationPermission === 'unsupported'
                      ? 'Not supported in this browser. In-app banners still work.'
                      : 'Enable desktop/mobile alerts for due and nagging reminders.'}
              </div>
            </div>
            {notificationPermission === 'default' && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onRequestNotifications}>
                Enable
              </button>
            )}
          </div>

          <div className="field">
            <span className="field-label">Local-First Data & Export</span>
            <p className="helper-text" style={{ margin: '0 0 6px' }}>
              All reminders, lists, streaks, and focus sessions are stored privately on this device via IndexedDB — no account required.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onExportJson}>
                <Download size={14} /> Export JSON Backup
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> Import JSON
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onExportIcs}>
                <Calendar size={14} /> Export Calendar (.ics)
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportJson(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {hasSampleReminders && (
            <div className="switch-row">
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Sample Starter Reminders</div>
                <div className="helper-text">Remove the demo reminders to start with a clean slate.</div>
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={onClearSamples}>
                <Trash2 size={13} /> Clear Samples
              </button>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;
  const rows: Array<[string, string]> = [
    ['Quick add reminder', 'N'],
    ['Search / Command palette', '⌘K / Ctrl+K'],
    ['Go to Today', '1'],
    ['Go to Upcoming', '2'],
    ['Go to Calendar', '3'],
    ['Go to Habits & Streaks', '4'],
    ['Go to Focus Timer', '5'],
    ['Close inspector / modal', 'Esc'],
    ['Show this cheatsheet', '?'],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
      <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Keyboard Shortcuts</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">
          <div className="shortcut-grid">
            {rows.map(([desc, key]) => (
              <div key={desc} style={{ display: 'contents' }}>
                <span>{desc}</span>
                <kbd className="kbd" style={{ fontSize: 12, padding: '2px 8px' }}>
                  {key}
                </kbd>
              </div>
            ))}
          </div>
          <p className="helper-text" style={{ marginTop: 8 }}>
            NLP examples: <code>Pay rent every 1st 9am #bills p1</code> · <code>Meds daily 8am nag</code> · <code>Call mom tomorrow afternoon</code>
          </p>
        </div>
      </div>
    </div>
  );
}
