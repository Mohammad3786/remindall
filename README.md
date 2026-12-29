# RemindAll

A calm, local-first universal reminder app for everything — built with **Vite + React + TypeScript + IndexedDB** as an installable Progressive Web App (PWA).

## Features

- **Natural-Language Quick Capture** — Type plain English like `Pay electricity bill every 5th at 9am #bills p1` or `Take vitamins daily 8:30am #meds nag`. Live parsed chips appear below the bar and can be individually dismissed.
  - Guards against common false positives (negations like *"not on Monday"*, past references like *"last Tuesday"*, durations like *"takes 2 weeks"*, and bare words like *"may"*).
- **Voice Input** — Hands-free capture via the Web Speech API with graceful fallback when unsupported.
- **Smart Views** — **Today** (Overdue triage + Morning / Afternoon / Evening / Anytime), **Upcoming**, **Inbox**, **Calendar** (Month & Week), **Habits & Streaks**, **Focus Timer**, **All Reminders**, and **Completed**.
- **Life Category Lists & Custom Tags** — Pre-seeded lists for Personal, Work, Health & Meds, Bills & Renewals, Events & Birthdays, Habits, and Errands & Shopping, plus unlimited custom lists with colors and icons.
- **Rich Reminder Details** — Notes, priority (`P1`–`P4`), flexible recurrence (daily, weekdays, weekly, monthly, yearly, custom every N days), multiple advance alert offsets, subtasks/checklists, tags, and reference URLs.
- **Persistent "Nag" Alerts & Quick Snooze** — Browser Notification API alerts, Web Audio synthesized chimes (*Soft Bell*, *Crisp Ping*, *Gentle Marimba*), quick snooze (`+10m`, `+1h`, `Tomorrow`), and optional repeating nag alerts until completed or snoozed.
- **Habits & Streak Tracker** — Dedicated streak tracking, best streak, 7-day consistency percentage, and an interactive 7-day completion matrix.
- **Built-in Focus / Pomodoro Timer** — Animated circular timer with Focus / Short Break / Long Break modes, custom durations, linked reminder selection, and persisted session history.
- **Local-First & Offline Ready** — Private `IndexedDB` persistence (with `localStorage` fallback), service worker app-shell caching, installable PWA manifest, **JSON backup/import**, and **RFC 5545 `.ics` calendar export**.
- **Light & Dark Themes + Keyboard Shortcuts** — Press `⌘K` / `Ctrl+K` for command palette, `N` for quick add, `1–5` for views, `?` for shortcuts.

> **Note on Web Notifications**: Browser-scheduled alerts and persistent nag intervals fire automatically while RemindAll is open. For OS-level alarms when the browser is closed, export scheduled reminders as `.ics` directly into Apple Calendar, Google Calendar, or Outlook.

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Android APK (Capacitor)

Download the pre-built APK directly from this repository: [RemindAll-v1.0.1.apk](https://github.com/Mohammad3786/remindall/raw/main/releases/RemindAll-v1.0.1.apk) (4.1 MB, Android 7.0+).

To rebuild the APK locally:

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

The generated APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## Tech Stack

- **React 19 + TypeScript + Vite + Capacitor 8 (Android)**
- **Vanilla CSS** design system with CSS custom properties (Light & Dark themes)
- **IndexedDB** local-first storage (no backend or login required)
- **date-fns** & **lucide-react**
