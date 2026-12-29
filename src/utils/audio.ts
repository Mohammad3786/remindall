import type { AlertTone } from '../types/reminder';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playAlertTone(tone: AlertTone): void {
  if (tone === 'none') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playNote = (freq: number, start: number, duration: number, type: OscillatorType, gainPeak: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  };

  if (tone === 'bell') {
    playNote(880, now, 0.55, 'sine', 0.14);
    playNote(1318.5, now + 0.08, 0.65, 'sine', 0.09);
  } else if (tone === 'ping') {
    playNote(1046.5, now, 0.25, 'triangle', 0.16);
    playNote(1396.9, now + 0.12, 0.35, 'triangle', 0.12);
  } else if (tone === 'marimba') {
    playNote(523.25, now, 0.28, 'sine', 0.16);
    playNote(659.25, now + 0.1, 0.28, 'sine', 0.14);
    playNote(783.99, now + 0.2, 0.42, 'sine', 0.12);
  }
}
