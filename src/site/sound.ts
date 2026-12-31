/** Ненавязчивые синтезированные звуки отклика (Web Audio API) с сохранением настройки на устройстве. */
import { useSyncExternalStore } from 'react';

export const SOUND_KEY = 'slonolingo.sound';

/** Типы коротких тактильных звуков интерфейса (30–70 мс, без внешних аудиофайлов). */
export type UiSoundKind = 'button' | 'tab' | 'plaque' | 'close';

/** Глобальный интервал между любыми UI-кликами, чтобы быстрые нажатия не сливались в кашу. */
export const UI_SOUND_COOLDOWN_MS = 68;
/** Дополнительный дедуп на повторный клик по одному и тому же элементу. */
export const UI_SOUND_DEDUP_MS = 120;

export const UI_SOUND_CLICK_SELECTOR = 'button, a[href], summary, [role="button"], [role="tab"]';

export interface SoundStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface UiClickElementLike {
  matches?: (selector: string) => boolean;
  closest?: (selector: string) => UiClickElementLike | null;
  hasAttribute?: (name: string) => boolean;
  getAttribute?: (name: string) => string | null;
  classList?: { contains: (cls: string) => boolean };
  disabled?: boolean;
}

/** Разбирает значение из `localStorage`: звук включён по умолчанию, выключается значением `'0'`. */
export function resolveSoundEnabledFromValue(raw: string | null | undefined): boolean {
  return raw !== '0';
}

function safeStorage(): SoundStorageLike | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function readSoundSetting(storage: SoundStorageLike | undefined = safeStorage()): boolean {
  try {
    return resolveSoundEnabledFromValue(storage?.getItem(SOUND_KEY));
  } catch {
    return true;
  }
}

export function writeSoundSetting(next: boolean, storage: SoundStorageLike | undefined = safeStorage()): void {
  try {
    storage?.setItem(SOUND_KEY, next ? '1' : '0');
  } catch {
    /* хранилище недоступно */
  }
}

/** Чистая проверка: можно ли проиграть звук сейчас (mute, глобальный троттлинг, дедуп по цели). */
export function shouldPlayUiSound(opts: {
  enabled: boolean;
  nowMs: number;
  lastAnyMs: number;
  lastTargetMs?: number;
  sameTarget?: boolean;
  cooldownMs?: number;
  dedupMs?: number;
}): boolean {
  if (!opts.enabled) return false;
  if (!Number.isFinite(opts.nowMs)) return false;
  const cooldown = opts.cooldownMs ?? UI_SOUND_COOLDOWN_MS;
  const dedup = opts.dedupMs ?? UI_SOUND_DEDUP_MS;
  if (opts.nowMs - opts.lastAnyMs < cooldown) return false;
  if (opts.sameTarget && opts.lastTargetMs !== undefined && opts.nowMs - opts.lastTargetMs < dedup) {
    return false;
  }
  return true;
}

/**
 * Определяет тип UI-звука для нажатого элемента.
 * Возвращает `null` для disabled/locked, кнопки выключения звука, элементов с `data-no-ui-sound`
 * и обычных контролов внутри урока (там звуки уже управляются логикой упражнений).
 */
export function resolveUiClickSoundKind(start: UiClickElementLike | null | undefined): UiSoundKind | null {
  if (!start || typeof start.closest !== 'function') return null;
  const el = start.closest(UI_SOUND_CLICK_SELECTOR);
  if (!el) return null;
  if (el.disabled) return null;
  if (el.hasAttribute?.('disabled')) return null;
  if (el.getAttribute?.('aria-disabled') === 'true') return null;
  if (el.getAttribute?.('data-no-ui-sound') === '1') return null;
  if (el.getAttribute?.('data-sound-toggle') === 'off') return null;
  if (el.classList?.contains('locked') || el.classList?.contains('locked-btn')) return null;

  // Закрытие всплывающей карточки Sheet всегда получает мягкий бумажный звук (в том числе в уроках).
  if (el.classList?.contains('notes-close')) return 'close';

  // Внутри урока не дублируем звуки, которые уже проигрывают LessonPage и SortExerciseView.
  if (el.closest?.('.lessonview')) return null;

  if (el.classList?.contains('is-plaque-btn') || el.closest?.('.nodebox.is-plaque')) {
    return 'plaque';
  }
  if (el.matches?.('[role="tab"]') || el.closest?.('.tabbar')) {
    return 'tab';
  }
  return 'button';
}

/** Задержка перед suspend() при выключении звука, чтобы короткий fade-out не обрывался щелчком. */
export const SHARED_AUDIO_SUSPEND_DELAY_MS = 180;

/** Проверяет, нужно ли вызывать `resume()` для данного состояния AudioContext (включая iOS `'interrupted'`). */
export function isAudioContextResumableState(state: string | null | undefined): boolean {
  return state === 'suspended' || state === 'interrupted';
}

/** Проверяет, нужно ли пересоздать AudioContext (отсутствует или перешёл в `'closed'`). */
export function shouldRecreateAudioContext(state: string | null | undefined): boolean {
  return !state || state === 'closed';
}

let enabled = typeof window === 'undefined' ? true : readSoundSetting();
const subs = new Set<() => void>();

export const isSoundEnabled = (): boolean => enabled;

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseCache: { ctx: AudioContext; buf: AudioBuffer } | null = null;
let sharedUnlocked = false;
let pageHidden = false;
let resumeInFlight: Promise<boolean> | null = null;
let suspendTimer: ReturnType<typeof setTimeout> | null = null;
let lastAnyAt = -Infinity;
let lastTargetAt = -Infinity;
let lastTargetRef: object | null = null;

function notifyEnabledSubscribers(): void {
  subs.forEach((f) => f());
}

function clearSuspendTimer(): void {
  if (suspendTimer !== null) {
    clearTimeout(suspendTimer);
    suspendTimer = null;
  }
}

function isDocumentHidden(): boolean {
  if (typeof document !== 'undefined' && typeof document.hidden === 'boolean') {
    return document.hidden;
  }
  return pageHidden;
}

function setMasterGainLevel(c: AudioContext, level: number, rampSec = 0): void {
  if (!masterGain) return;
  try {
    const param = masterGain.gain;
    const now = c.currentTime;
    if (typeof param.cancelScheduledValues === 'function') {
      param.cancelScheduledValues(now);
    }
    const target = Math.max(0.0001, level);
    if (rampSec > 0 && typeof param.linearRampToValueAtTime === 'function') {
      const current =
        typeof param.value === 'number' && Number.isFinite(param.value) ? Math.max(0.0001, param.value) : target;
      param.setValueAtTime(current, now);
      param.linearRampToValueAtTime(target, now + rampSec);
    } else {
      param.setValueAtTime(target, now);
    }
  } catch {
    /* AudioParam недоступен */
  }
}

function suspendSharedAudioNow(): void {
  clearSuspendTimer();
  resumeInFlight = null;
  if (!ctx || shouldRecreateAudioContext(ctx.state)) return;
  if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
    try {
      const p = ctx.suspend();
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch {
      /* ignore */
    }
  }
}

function scheduleSuspendSharedAudio(delayMs = SHARED_AUDIO_SUSPEND_DELAY_MS): void {
  clearSuspendTimer();
  if (!ctx || shouldRecreateAudioContext(ctx.state)) return;
  if (delayMs <= 0) {
    suspendSharedAudioNow();
    return;
  }
  suspendTimer = setTimeout(() => {
    suspendTimer = null;
    if (!enabled || isDocumentHidden()) {
      suspendSharedAudioNow();
    }
  }, delayMs);
}

function dropClosedContextIfNeeded(): void {
  if (ctx && shouldRecreateAudioContext(ctx.state)) {
    ctx = null;
    masterGain = null;
    noiseCache = null;
    resumeInFlight = null;
    clearSuspendTimer();
  }
}

/** Приглушает и переводит общий контекст в suspend при mute или скрытой вкладке. */
function syncSharedContextPower(immediateSuspend = false): void {
  dropClosedContextIfNeeded();
  if (!ctx) return;
  if (!enabled || isDocumentHidden()) {
    setMasterGainLevel(ctx, 0.0001, immediateSuspend ? 0 : 0.1);
    scheduleSuspendSharedAudio(immediateSuspend ? 0 : SHARED_AUDIO_SUSPEND_DELAY_MS);
    return;
  }
  clearSuspendTimer();
  setMasterGainLevel(ctx, 1, 0);
  if (sharedUnlocked && isAudioContextResumableState(ctx.state)) {
    void resumeSharedAudio();
  }
}

export function setSoundEnabled(next: boolean): void {
  if (next === enabled) return;
  enabled = next;
  writeSoundSetting(next);
  syncSharedContextPower(false);
  notifyEnabledSubscribers();
}

export const useSoundEnabled = (): boolean =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
    isSoundEnabled,
  );

function nowClock(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function getAudioCtor(): (new () => AudioContext) | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: new () => AudioContext }).webkitAudioContext
  );
}

/** Возвращает общий мастер-узел (gain = 1 при включённом звуке), чтобы все слои шли через единую шину. */
export function getAudioDestination(c: AudioContext): AudioNode {
  if (ctx === c && masterGain) return masterGain;
  if (typeof c.createGain !== 'function') return c.destination;
  try {
    const g = c.createGain();
    g.gain.setValueAtTime(enabled ? 1 : 0.0001, c.currentTime);
    g.connect(c.destination);
    if (ctx === c) {
      masterGain = g;
    }
    return g;
  } catch {
    return c.destination;
  }
}

/** Возвращает `true`, если общий AudioContext уже был разблокирован пользовательским жестом. */
export function isSharedAudioUnlocked(): boolean {
  return sharedUnlocked;
}

/** Пробуждает общий AudioContext из состояний `'suspended'` и `'interrupted'` (iOS Safari). */
export function resumeSharedAudio(): Promise<boolean> {
  dropClosedContextIfNeeded();
  if (!enabled || isDocumentHidden() || !ctx) return Promise.resolve(false);
  const activeCtx = ctx;
  if (!isAudioContextResumableState(activeCtx.state)) {
    return Promise.resolve(activeCtx.state === 'running');
  }
  if (typeof activeCtx.resume !== 'function') return Promise.resolve(false);
  if (resumeInFlight) return resumeInFlight;
  clearSuspendTimer();
  setMasterGainLevel(activeCtx, 1, 0);
  let rawResume: Promise<void>;
  try {
    rawResume = Promise.resolve(activeCtx.resume());
  } catch {
    return Promise.resolve(false);
  }
  const attempt = rawResume
    .then(() => ctx === activeCtx && !shouldRecreateAudioContext(activeCtx.state))
    .catch(() => false);
  attempt.then(
    () => {
      if (resumeInFlight === attempt) resumeInFlight = null;
    },
    () => {
      if (resumeInFlight === attempt) resumeInFlight = null;
    },
  );
  resumeInFlight = attempt;
  return attempt;
}

/**
 * Создаёт или возвращает единый общий AudioContext (безопасно пересоздаёт при `'closed'`,
 * пробуждает при `'suspended'` / `'interrupted'`). При выключенном звуке или скрытой вкладке
 * новый контекст не создаётся.
 */
export function acquireSharedAudioContext(opts?: { fromUserGesture?: boolean }): AudioContext | null {
  if (!enabled || isDocumentHidden()) return null;
  dropClosedContextIfNeeded();
  const Ctor = getAudioCtor();
  if (!Ctor) return null;
  if (opts?.fromUserGesture) sharedUnlocked = true;
  if (!ctx) {
    try {
      ctx = new Ctor();
      masterGain = null;
      noiseCache = null;
      if (typeof ctx.createGain === 'function') {
        getAudioDestination(ctx);
      }
      if ('onstatechange' in ctx) {
        const createdCtx = ctx;
        createdCtx.onstatechange = () => {
          if (ctx === createdCtx && shouldRecreateAudioContext(createdCtx.state)) {
            dropClosedContextIfNeeded();
          }
        };
      }
    } catch {
      return null;
    }
  }
  clearSuspendTimer();
  setMasterGainLevel(ctx, 1, 0);
  if (isAudioContextResumableState(ctx.state)) {
    void resumeSharedAudio();
  }
  return ctx;
}

/** Создаёт или пробуждает общий AudioContext строго по пользовательскому жесту; безопасно молчит без аудио. */
function audio(): AudioContext | null {
  return acquireSharedAudioContext({ fromUserGesture: true });
}

function getNoiseBuffer(c: AudioContext): AudioBuffer | null {
  if (noiseCache && noiseCache.ctx === c) return noiseCache.buf;
  if (typeof c.createBuffer !== 'function') return null;
  try {
    const rate = c.sampleRate || 44100;
    const len = Math.max(128, Math.floor(rate * 0.08));
    const buf = c.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    // Короткий затухающий импульс даёт естественный щелчок дерева/бумаги/камня.
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    noiseCache = { ctx: c, buf };
    return buf;
  } catch {
    return null;
  }
}

function safeDisconnect(node: { disconnect?: () => void } | null | undefined): void {
  if (!node || typeof node.disconnect !== 'function') return;
  try {
    node.disconnect();
  } catch {
    /* ignore */
  }
}

function tone(
  c: AudioContext,
  freq: number,
  start: number,
  dur: number,
  vol = 0.04,
  type: OscillatorType = 'sine',
  endFreq?: number,
  attack = 0.005,
): void {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + Math.min(attack, dur * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(getAudioDestination(c));
  if ('onended' in osc) {
    osc.onended = () => {
      safeDisconnect(osc);
      safeDisconnect(gain);
    };
  }
  osc.start(start);
  osc.stop(start + dur + 0.01);
}

function noiseBurst(
  c: AudioContext,
  start: number,
  dur: number,
  vol: number,
  freq: number,
  q: number,
  endFreq?: number,
): void {
  if (typeof c.createBufferSource !== 'function' || typeof c.createBiquadFilter !== 'function') return;
  const buf = getNoiseBuffer(c);
  if (!buf) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), start + dur);
  filter.Q.setValueAtTime(q, start);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(getAudioDestination(c));
  if ('onended' in src) {
    src.onended = () => {
      safeDisconnect(src);
      safeDisconnect(filter);
      safeDisconnect(gain);
    };
  }
  src.start(start);
  src.stop(start + dur + 0.01);
}

function synthesizeUiSound(c: AudioContext, kind: UiSoundKind): void {
  const t = c.currentTime;
  switch (kind) {
    case 'button':
      // Деревянный короткий щелчок (~42 мс).
      noiseBurst(c, t, 0.022, 0.024, 1250, 2.4);
      tone(c, 290, t, 0.042, 0.036, 'triangle', 130, 0.004);
      break;
    case 'tab':
      // Мягкий бумажный/деревянный сдвиг вкладки (~36 мс).
      noiseBurst(c, t, 0.036, 0.024, 1850, 1.6, 1200);
      tone(c, 420, t, 0.028, 0.015, 'sine', 260, 0.003);
      break;
    case 'plaque':
      // Каменный приглушённый стук по табличке пути (~56 мс).
      noiseBurst(c, t, 0.018, 0.028, 950, 3.0);
      tone(c, 330, t, 0.052, 0.042, 'triangle', 155, 0.003);
      tone(c, 580, t, 0.03, 0.014, 'sine', 440, 0.002);
      break;
    case 'close':
      // Тихий шелест закрытия листа/карточки Sheet (~48 мс).
      noiseBurst(c, t, 0.048, 0.026, 1600, 1.4, 720);
      tone(c, 220, t, 0.032, 0.012, 'sine', 145, 0.004);
      break;
  }
}

/**
 * Проигрывает короткий UI-звук (30–70 мс) с троттлингом и дедупом.
 * Безопасен в окружениях без AudioContext и при выключенном звуке.
 */
export function playUiSound(kind: UiSoundKind, targetRef?: object | null): boolean {
  const now = nowClock();
  const sameTarget = Boolean(targetRef && targetRef === lastTargetRef);
  if (
    !shouldPlayUiSound({
      enabled,
      nowMs: now,
      lastAnyMs: lastAnyAt,
      lastTargetMs: lastTargetAt,
      sameTarget,
    })
  ) {
    return false;
  }
  const c = audio();
  if (!c) return false;
  try {
    synthesizeUiSound(c, kind);
    lastAnyAt = now;
    if (targetRef) {
      lastTargetRef = targetRef;
      lastTargetAt = now;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Подключает глобальные звуки только на доверенные клики (`e.isTrusted`), а также синхронизацию
 * жизненного цикла общего AudioContext (`visibilitychange`, `pageshow`, `storage`, восстановление по жесту).
 */
export function installUiClickSounds(): () => void {
  if (typeof document === 'undefined') return () => {};
  pageHidden = Boolean(document.hidden);

  const onClick = (e: MouseEvent) => {
    if (!e.isTrusted) return;
    if (typeof Element === 'undefined' || !(e.target instanceof Element)) return;
    const kind = resolveUiClickSoundKind(e.target);
    if (!kind) return;
    const targetEl = e.target.closest(UI_SOUND_CLICK_SELECTOR) ?? e.target;
    playUiSound(kind, targetEl);
  };

  const onVisibilityChange = () => {
    pageHidden = Boolean(document.hidden);
    syncSharedContextPower(pageHidden);
  };

  const onPageShow = () => {
    pageHidden = Boolean(document.hidden);
    if (!pageHidden && enabled && sharedUnlocked) {
      syncSharedContextPower(false);
    }
  };

  const onRecoveryGesture = (e: Event) => {
    if (!e.isTrusted || !enabled || isDocumentHidden()) return;
    if (ctx && isAudioContextResumableState(ctx.state)) {
      void resumeSharedAudio();
    }
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key !== SOUND_KEY) return;
    const next = resolveSoundEnabledFromValue(e.newValue);
    if (next === enabled) return;
    enabled = next;
    syncSharedContextPower(false);
    notifyEnabledSubscribers();
  };

  document.addEventListener('click', onClick, { passive: true, capture: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('pointerdown', onRecoveryGesture, { passive: true, capture: true });
  document.addEventListener('keydown', onRecoveryGesture, { passive: true, capture: true });
  const win = typeof window !== 'undefined' ? window : undefined;
  win?.addEventListener('pageshow', onPageShow);
  win?.addEventListener('storage', onStorage);

  return () => {
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('pointerdown', onRecoveryGesture, true);
    document.removeEventListener('keydown', onRecoveryGesture, true);
    win?.removeEventListener('pageshow', onPageShow);
    win?.removeEventListener('storage', onStorage);
  };
}

/** Сбрасывает внутреннее состояние аудио-модуля (только для модульных тестов). */
export function resetSoundStateForTests(opts?: { enabled?: boolean }): void {
  clearSuspendTimer();
  enabled = opts?.enabled ?? readSoundSetting();
  ctx = null;
  masterGain = null;
  noiseCache = null;
  sharedUnlocked = false;
  pageHidden = false;
  resumeInFlight = null;
  lastAnyAt = -Infinity;
  lastTargetAt = -Infinity;
  lastTargetRef = null;
}

export function playTap(): void {
  const now = nowClock();
  if (!shouldPlayUiSound({ enabled, nowMs: now, lastAnyMs: lastAnyAt, cooldownMs: 42 })) return;
  const c = audio();
  if (!c) return;
  try {
    synthesizeUiSound(c, 'button');
    lastAnyAt = now;
  } catch {
    /* ignore */
  }
}

export function playFlip(): void {
  const now = nowClock();
  if (!shouldPlayUiSound({ enabled, nowMs: now, lastAnyMs: lastAnyAt, cooldownMs: 42 })) return;
  const c = audio();
  if (!c) return;
  try {
    synthesizeUiSound(c, 'tab');
    lastAnyAt = now;
  } catch {
    /* ignore */
  }
}

export function playOk(): void {
  const c = audio();
  if (!c) return;
  try {
    const t = c.currentTime;
    tone(c, 523.25, t, 0.11, 0.07, 'triangle');
    tone(c, 659.25, t + 0.07, 0.14, 0.075, 'triangle');
    tone(c, 783.99, t + 0.14, 0.2, 0.07, 'sine');
  } catch {
    /* ignore */
  }
}

export function playBad(): void {
  const c = audio();
  if (!c) return;
  try {
    const t = c.currentTime;
    tone(c, 220, t, 0.12, 0.06, 'triangle', 196);
    tone(c, 185, t + 0.11, 0.18, 0.055, 'sine', 164.8);
  } catch {
    /* ignore */
  }
}

export function playFinish(perfect: boolean): void {
  const c = audio();
  if (!c) return;
  try {
    const t = c.currentTime;
    const notes = perfect ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, i) => tone(c, f, t + i * 0.085, 0.22, 0.07, 'triangle'));
  } catch {
    /* ignore */
  }
}
