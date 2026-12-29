import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Flame,
  Inbox,
  Keyboard,
  Layers,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
} from 'lucide-react';
import type { ActiveRoute, ReminderList, SmartView } from '../types/reminder';
import { ListIcon } from './ListIcon';

interface SidebarCounts {
  today: number;
  todayOverdue: number;
  upcoming: number;
  inbox: number;
  habits: number;
  all: number;
  completed: number;
  byList: Record<string, number>;
  completedToday: number;
}

interface SidebarProps {
  route: ActiveRoute;
  lists: ReminderList[];
  tags: string[];
  counts: SidebarCounts;
  dailyGoal: number;
  resolvedTheme: 'light' | 'dark';
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectRoute: (route: ActiveRoute) => void;
  onOpenCommandPalette: () => void;
  onOpenNewList: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onToggleTheme: () => void;
}

const SMART_ITEMS: Array<{ view: SmartView; label: string; icon: typeof Sun }> = [
  { view: 'today', label: 'Today', icon: Sun },
  { view: 'upcoming', label: 'Upcoming', icon: CalendarRange },
  { view: 'inbox', label: 'Inbox', icon: Inbox },
  { view: 'calendar', label: 'Calendar', icon: CalendarDays },
  { view: 'habits', label: 'Habits & Streaks', icon: Flame },
  { view: 'focus', label: 'Focus Timer', icon: Timer },
  { view: 'all', label: 'All Reminders', icon: Layers },
  { view: 'completed', label: 'Completed', icon: CheckCircle2 },
];

export function Sidebar({
  route,
  lists,
  tags,
  counts,
  dailyGoal,
  resolvedTheme,
  isOpenMobile,
  onCloseMobile,
  onSelectRoute,
  onOpenCommandPalette,
  onOpenNewList,
  onOpenSettings,
  onOpenShortcuts,
  onToggleTheme,
}: SidebarProps) {
  const goalPct = Math.min(100, Math.round((counts.completedToday / Math.max(1, dailyGoal)) * 100));
  const ringR = 16;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - goalPct / 100);

  const pick = (r: ActiveRoute) => {
    onSelectRoute(r);
    onCloseMobile();
  };

  const countForSmart = (view: SmartView): number | null => {
    switch (view) {
      case 'today':
        return counts.today;
      case 'upcoming':
        return counts.upcoming;
      case 'inbox':
        return counts.inbox;
      case 'habits':
        return counts.habits;
      case 'all':
        return counts.all;
      case 'completed':
        return counts.completed;
      default:
        return null;
    }
  };

  return (
    <>
      <div
        className={`sidebar-scrim ${isOpenMobile ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpenMobile ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="brand-row">
          <div className="brand-logo">
            <div className="brand-mark" aria-hidden="true">
              <CheckCircle2 size={18} strokeWidth={2.5} />
            </div>
            <span className="brand-name">RemindAll</span>
          </div>
          <div className="brand-actions">
            <button
              id="btn-toggle-theme"
              className="icon-btn"
              onClick={onToggleTheme}
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              id="btn-open-settings"
              className="icon-btn"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              title="Settings & Backup"
              aria-label="Settings and backup"
            >
              <Settings size={16} />
            </button>
          </div>
        </div>

        <button
          id="btn-command-palette"
          className="sidebar-search-btn"
          onClick={() => {
            onOpenCommandPalette();
            onCloseMobile();
          }}
        >
          <span className="sidebar-search-left">
            <Search size={14} />
            <span>Search or jump…</span>
          </span>
          <kbd className="kbd">⌘K</kbd>
        </button>

        <nav className="nav-section" aria-label="Smart views">
          <div className="nav-section-header">
            <span>Workspace</span>
          </div>
          {SMART_ITEMS.map(({ view, label, icon: Icon }) => {
            const active = route.kind === 'smart' && route.view === view;
            const num = countForSmart(view);
            const hasOverdue = view === 'today' && counts.todayOverdue > 0;
            return (
              <button
                key={view}
                id={`nav-smart-${view}`}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => pick({ kind: 'smart', view })}
              >
                <span className="nav-item-left">
                  <Icon
                    size={16}
                    style={{ color: active ? 'var(--accent)' : undefined }}
                  />
                  <span className="nav-item-label">{label}</span>
                </span>
                {num !== null && num > 0 && (
                  <span className={`nav-item-count ${hasOverdue ? 'overdue' : ''}`}>
                    {num}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <nav className="nav-section" aria-label="Categories and lists">
          <div className="nav-section-header">
            <span>Lists</span>
            <button
              id="btn-new-list"
              className="icon-btn"
              style={{ width: 22, height: 22 }}
              onClick={onOpenNewList}
              title="Create new list"
              aria-label="Create new list"
            >
              <Plus size={14} />
            </button>
          </div>
          {lists.map((list) => {
            const active = route.kind === 'list' && route.listId === list.id;
            const num = counts.byList[list.id] || 0;
            return (
              <button
                key={list.id}
                id={`nav-list-${list.id}`}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => pick({ kind: 'list', listId: list.id })}
              >
                <span className="nav-item-left">
                  <ListIcon name={list.icon} size={15} color={list.color} />
                  <span className="nav-item-label">{list.name}</span>
                </span>
                {num > 0 && <span className="nav-item-count">{num}</span>}
              </button>
            );
          })}
        </nav>

        {tags.length > 0 && (
          <div className="nav-section">
            <div className="nav-section-header">
              <span>Tags</span>
            </div>
            <div className="tags-wrap">
              {tags.slice(0, 12).map((tag) => {
                const active = route.kind === 'tag' && route.tag === tag;
                return (
                  <button
                    key={tag}
                    className={`tag-pill-btn ${active ? 'active' : ''}`}
                    onClick={() => pick({ kind: 'tag', tag })}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="sidebar-footer">
          <div className="daily-goal-card">
            <svg width="40" height="40" viewBox="0 0 40 40" style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
              <circle
                cx="20"
                cy="20"
                r={ringR}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="3.5"
              />
              <circle
                cx="20"
                cy="20"
                r={ringR}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
                style={{ transition: 'stroke-dashoffset 320ms ease' }}
              />
            </svg>
            <div className="goal-meta">
              <div className="goal-title mono">
                {counts.completedToday} / {dailyGoal} done today
              </div>
              <div className="goal-sub">
                {counts.completedToday >= dailyGoal
                  ? 'Daily goal reached!'
                  : `${dailyGoal - counts.completedToday} more to hit goal`}
              </div>
            </div>
          </div>

          <button
            id="btn-open-shortcuts"
            className="nav-item"
            style={{ fontSize: 12.5, padding: '6px 10px' }}
            onClick={() => {
              onOpenShortcuts();
              onCloseMobile();
            }}
          >
            <span className="nav-item-left">
              <Keyboard size={14} />
              <span>Keyboard shortcuts</span>
            </span>
            <kbd className="kbd">?</kbd>
          </button>
        </div>
      </aside>
    </>
  );
}
