/** Ненавязчивые синтезированные звуки отклика (Web Audio API) с сохранением настройки на устройстве. */
import { useSyncExternalStore } from 'react';

export const SOUND_KEY = 'slonolingo.sound';

function safeStorage(): Storage | undefined {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
}

function readInitial(): boolean {
  try {
    const v = safeStorage()?.getItem(SOUND_KEY);
    return v !== '0';
  } catch {
    return true;
  }
}

let enabled = typeof window === 'undefined' ? true : readInitial();
const subs = new Set<() => void>();

export const isSoundEnabled = (): boolean => enabled;
export function setSoundEnabled(next: boolean): void {
  if (next === enabled) return;
  enabled = next;
  try { safeStorage()?.setItem(SOUND_KEY, next ? '1' : '0'); } catch { /* хранилище недоступно */ }
  subs.forEach((f) => f());
}
export const useSoundEnabled = (): boolean => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, isSoundEnabled);

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try { ctx = new Ctor(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(c: AudioContext, freq: number, start: number, dur: number, vol = 0.08, type: OscillatorType = 'sine', endFreq?: number): void {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playTap(): void {
  const c = audio();
  if (!c) return;
  tone(c, 520, c.currentTime, 0.035, 0.04, 'sine', 620);
}

export function playFlip(): void {
  const c = audio();
  if (!c) return;
  tone(c, 360, c.currentTime, 0.055, 0.045, 'triangle', 560);
}

export function playOk(): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  tone(c, 523.25, t, 0.11, 0.075, 'triangle');
  tone(c, 659.25, t + 0.07, 0.14, 0.08, 'triangle');
  tone(c, 783.99, t + 0.14, 0.2, 0.075, 'sine');
}

export function playBad(): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  tone(c, 220, t, 0.12, 0.065, 'triangle', 196);
  tone(c, 185, t + 0.11, 0.18, 0.06, 'sine', 164.8);
}

export function playFinish(perfect: boolean): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const notes = perfect ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
  notes.forEach((f, i) => tone(c, f, t + i * 0.085, 0.22, 0.075, 'triangle'));
}
