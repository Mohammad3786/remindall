import { AlarmClock, BellRing, Check, X } from 'lucide-react';
import type { ActiveAlert } from '../types/reminder';

interface AlertStackProps {
  alerts: ActiveAlert[];
  onComplete: (reminderId: string, alertKey: string) => void;
  onSnooze: (reminderId: string, alertKey: string, preset: '10m' | '1h' | 'tomorrow') => void;
  onDismiss: (alertKey: string) => void;
}

export function AlertStack({ alerts, onComplete, onSnooze, onDismiss }: AlertStackProps) {
  if (alerts.length === 0) return null;

  return (
    <div className="alert-stack" role="region" aria-label="Active reminder alerts">
      {alerts.slice(0, 3).map((alert) => (
        <div key={alert.alertKey} className={`alert-card ${alert.isNag ? 'nag' : ''}`}>
          <div className="alert-top">
            <div style={{ minWidth: 0 }}>
              <div className={`alert-badge ${alert.isNag ? 'nag' : ''}`}>
                {alert.isNag ? <BellRing size={12} /> : <AlarmClock size={12} />}
                <span>{alert.reason}</span>
              </div>
              <div className="alert-title">{alert.title}</div>
            </div>
            <button
              className="icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => onDismiss(alert.alertKey)}
              aria-label="Dismiss alert banner"
            >
              <X size={14} />
            </button>
          </div>
          <div className="alert-actions">
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onComplete(alert.reminderId, alert.alertKey)}
            >
              <Check size={13} /> Done
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onSnooze(alert.reminderId, alert.alertKey, '10m')}
            >
              +10m
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onSnooze(alert.reminderId, alert.alertKey, '1h')}
            >
              +1h
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onSnooze(alert.reminderId, alert.alertKey, 'tomorrow')}
            >
              Tomorrow
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
