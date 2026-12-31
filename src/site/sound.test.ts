import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SOUND_KEY,
  SHARED_AUDIO_SUSPEND_DELAY_MS,
  UI_SOUND_COOLDOWN_MS,
  UI_SOUND_DEDUP_MS,
  acquireSharedAudioContext,
  installUiClickSounds,
  isAudioContextResumableState,
  isSharedAudioUnlocked,
  isSoundEnabled,
  playBad,
  playFinish,
  playFlip,
  playOk,
  playTap,
  playUiSound,
  readSoundSetting,
  resetSoundStateForTests,
  resolveSoundEnabledFromValue,
  resolveUiClickSoundKind,
  setSoundEnabled,
  shouldPlayUiSound,
  shouldRecreateAudioContext,
  writeSoundSetting,
  type SoundStorageLike,
  type UiClickElementLike,
  type UiSoundKind,
} from './sound';

function makeMemoryStorage(initial?: Record<string, string>): SoundStorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function makeEl(opts: {
  selectorHits?: Record<string, UiClickElementLike | null>;
  matches?: string[];
  classes?: string[];
  attrs?: Record<string, string>;
  disabled?: boolean;
}): UiClickElementLike {
  const classSet = new Set(opts.classes ?? []);
  const matchSet = new Set(opts.matches ?? []);
  const el: UiClickElementLike = {
    disabled: opts.disabled,
    matches: (sel) => matchSet.has(sel),
    hasAttribute: (name) => Boolean(opts.attrs && name in opts.attrs),
    getAttribute: (name) => (opts.attrs && name in opts.attrs ? opts.attrs[name]! : null),
    classList: { contains: (cls) => classSet.has(cls) },
    closest: (sel) => {
      if (opts.selectorHits && sel in opts.selectorHits) return opts.selectorHits[sel]!;
      return null;
    },
  };
  return el;
}

interface RecordedNode {
  kind: 'osc' | 'noise';
  startedAt: number;
  stoppedAt: number;
  peakGain: number;
}

function createFakeAudioContextClass(records: RecordedNode[], onConstruct?: () => void) {
  return class FakeAudioContext {
    state: AudioContextState = 'suspended';
    currentTime = 1.0;
    sampleRate = 44100;
    destination = {};
    resumed = false;

    constructor() {
      onConstruct?.();
    }

    resume() {
      this.resumed = true;
      this.state = 'running';
      return Promise.resolve();
    }

    createBuffer(_ch: number, len: number, _rate: number) {
      const arr = new Float32Array(len);
      return { getChannelData: () => arr };
    }

    createGain() {
      const node = { peak: 0 };
      return {
        gain: {
          setValueAtTime: (v: number) => {
            if (v > node.peak) node.peak = v;
          },
          linearRampToValueAtTime: (v: number) => {
            if (v > node.peak) node.peak = v;
          },
          exponentialRampToValueAtTime: (v: number) => {
            if (v > node.peak) node.peak = v;
          },
        },
        connect: () => {},
        __node: node,
      };
    }

    createBiquadFilter() {
      return {
        type: 'bandpass',
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        Q: { setValueAtTime: () => {} },
        connect: () => {},
      };
    }

    createOscillator() {
      let peakGain = 0;
      let startedAt = 0;
      return {
        type: 'sine',
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: (target: { __node?: { peak: number } }) => {
          if (target?.__node) {
            Object.defineProperty(this, '_lastGainNode', { value: target.__node, configurable: true });
          }
          void peakGain;
        },
        start: (t: number) => {
          startedAt = t;
        },
        stop: (t: number) => {
          const g = (this as unknown as { _lastGainNode?: { peak: number } })._lastGainNode?.peak ?? 0;
          records.push({ kind: 'osc', startedAt, stoppedAt: t, peakGain: g });
        },
      };
    }

    createBufferSource() {
      let startedAt = 0;
      let gainRef: { peak: number } | undefined;
      return {
        buffer: null,
        connect: () => ({
          connect: (target: { __node?: { peak: number } }) => {
            gainRef = target?.__node;
          },
        }),
        start: (t: number) => {
          startedAt = t;
        },
        stop: (t: number) => {
          records.push({ kind: 'noise', startedAt, stoppedAt: t, peakGain: gainRef?.peak ?? 0 });
        },
      };
    }
  };
}

test('resolveSoundEnabledFromValue and storage helpers persist slonolingo.sound and survive storage errors', () => {
  assert.equal(SOUND_KEY, 'slonolingo.sound');
  assert.equal(resolveSoundEnabledFromValue(null), true);
  assert.equal(resolveSoundEnabledFromValue(undefined), true);
  assert.equal(resolveSoundEnabledFromValue('1'), true);
  assert.equal(resolveSoundEnabledFromValue('0'), false);
  assert.equal(resolveSoundEnabledFromValue('other'), true);

  const mem = makeMemoryStorage();
  assert.equal(readSoundSetting(mem), true);
  writeSoundSetting(false, mem);
  assert.equal(mem.data.get(SOUND_KEY), '0');
  assert.equal(readSoundSetting(mem), false);
  writeSoundSetting(true, mem);
  assert.equal(mem.data.get(SOUND_KEY), '1');
  assert.equal(readSoundSetting(mem), true);

  const broken: SoundStorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.equal(readSoundSetting(broken), true);
  assert.doesNotThrow(() => writeSoundSetting(false, broken));
});

test('setSoundEnabled updates mute state and persists to global localStorage when available', () => {
  const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const mem = makeMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true });
  try {
    resetSoundStateForTests({ enabled: true });
    assert.equal(isSoundEnabled(), true);
    setSoundEnabled(false);
    assert.equal(isSoundEnabled(), false);
    assert.equal(mem.data.get(SOUND_KEY), '0');
    setSoundEnabled(true);
    assert.equal(isSoundEnabled(), true);
    assert.equal(mem.data.get(SOUND_KEY), '1');
  } finally {
    if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetSoundStateForTests({ enabled: true });
  }
});

test('shouldPlayUiSound enforces mute, global cooldown, and same-target dedup', () => {
  assert.equal(shouldPlayUiSound({ enabled: false, nowMs: 1000, lastAnyMs: -Infinity }), false);
  assert.equal(shouldPlayUiSound({ enabled: true, nowMs: 1000, lastAnyMs: -Infinity }), true);
  assert.equal(shouldPlayUiSound({ enabled: true, nowMs: 1000, lastAnyMs: 1000 - UI_SOUND_COOLDOWN_MS + 1 }), false);
  assert.equal(shouldPlayUiSound({ enabled: true, nowMs: 1000, lastAnyMs: 1000 - UI_SOUND_COOLDOWN_MS }), true);

  // Повторный клик по той же кнопке блокируется до истечения UI_SOUND_DEDUP_MS
  assert.equal(
    shouldPlayUiSound({
      enabled: true,
      nowMs: 1000,
      lastAnyMs: 900,
      lastTargetMs: 1000 - UI_SOUND_DEDUP_MS + 5,
      sameTarget: true,
    }),
    false,
  );
  assert.equal(
    shouldPlayUiSound({
      enabled: true,
      nowMs: 1000,
      lastAnyMs: 900,
      lastTargetMs: 1000 - UI_SOUND_DEDUP_MS,
      sameTarget: true,
    }),
    true,
  );
  // Другой элемент после глобального cooldown проходит
  assert.equal(
    shouldPlayUiSound({
      enabled: true,
      nowMs: 1000,
      lastAnyMs: 1000 - UI_SOUND_COOLDOWN_MS - 1,
      lastTargetMs: 990,
      sameTarget: false,
    }),
    true,
  );
});

test('resolveUiClickSoundKind classifies buttons, tabs, plaques, and Sheet close while skipping invalid targets', () => {
  const mkClick = (btn: UiClickElementLike) =>
    makeEl({ selectorHits: { 'button, a[href], summary, [role="button"], [role="tab"]': btn } });

  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({}))), 'button');
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ classes: ['notes-close'] }))), 'close');
  assert.equal(
    resolveUiClickSoundKind(mkClick(makeEl({ selectorHits: { '.tabbar': makeEl({}) } }))),
    'tab',
  );
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ matches: ['[role="tab"]'] }))), 'tab');
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ classes: ['is-plaque-btn'] }))), 'plaque');
  assert.equal(
    resolveUiClickSoundKind(mkClick(makeEl({ selectorHits: { '.nodebox.is-plaque': makeEl({}) } }))),
    'plaque',
  );

  // Игнорируем disabled, locked, mute-кнопку и data-no-ui-sound
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ disabled: true }))), null);
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ attrs: { 'aria-disabled': 'true' } }))), null);
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ classes: ['locked'] }))), null);
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ classes: ['locked-btn'] }))), null);
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ attrs: { 'data-sound-toggle': 'off' } }))), null);
  assert.equal(resolveUiClickSoundKind(mkClick(makeEl({ attrs: { 'data-no-ui-sound': '1' } }))), null);

  // Внутри урока обычные кнопки молчат, но закрытие Sheet (.notes-close) звучит
  assert.equal(
    resolveUiClickSoundKind(mkClick(makeEl({ selectorHits: { '.lessonview': makeEl({}) } }))),
    null,
  );
  assert.equal(
    resolveUiClickSoundKind(
      mkClick(makeEl({ classes: ['notes-close'], selectorHits: { '.lessonview': makeEl({}) } })),
    ),
    'close',
  );
  // Закрытые таблички-узлы (обычный урок и повторение) всегда имеют класс locked и не воспроизводят звук клика
  assert.equal(
    resolveUiClickSoundKind(
      mkClick(makeEl({ classes: ['node', 'locked', 'is-plaque-btn', 'is-savanna'] })),
    ),
    null,
  );
  assert.equal(
    resolveUiClickSoundKind(
      mkClick(makeEl({ classes: ['node', 'review', 'locked', 'is-plaque-btn', 'is-jungle'] })),
    ),
    null,
  );
  assert.equal(
    resolveUiClickSoundKind(
      mkClick(makeEl({ classes: ['node', 'todo', 'locked', 'is-plaque-btn', 'is-savanna'] })),
    ),
    null,
  );
  assert.equal(
    resolveUiClickSoundKind(
      mkClick(makeEl({ classes: ['node', 'cur', 'is-plaque-btn', 'is-savanna'] })),
    ),
    'plaque',
  );
  assert.equal(resolveUiClickSoundKind(null), null);
});

test('all audio helpers safely no-op without AudioContext or when constructor throws', () => {
  const prevWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    // Без window / AudioContext
    delete (globalThis as { window?: unknown }).window;
    resetSoundStateForTests({ enabled: true });
    assert.equal(playUiSound('button'), false);
    assert.doesNotThrow(() => {
      playTap();
      playFlip();
      playOk();
      playBad();
      playFinish(true);
      const cleanup = installUiClickSounds();
      cleanup();
    });

    // AudioContext выбрасывает ошибку в конструкторе
    Object.defineProperty(globalThis, 'window', {
      value: {
        AudioContext: class BrokenAudioContext {
          constructor() {
            throw new Error('audio blocked');
          }
        },
      },
      configurable: true,
    });
    resetSoundStateForTests({ enabled: true });
    assert.equal(playUiSound('plaque'), false);
    assert.doesNotThrow(() => playTap());
  } finally {
    if (prevWin) Object.defineProperty(globalThis, 'window', prevWin);
    else delete (globalThis as { window?: unknown }).window;
    resetSoundStateForTests({ enabled: true });
  }
});

test('playUiSound respects mute, unlocks lazily, synthesizes short low-volume sounds, and throttles bursts', () => {
  const prevWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const prevPerf = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  let now = 1000;
  let constructed = 0;
  const records: RecordedNode[] = [];

  Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true });
  Object.defineProperty(globalThis, 'window', {
    value: {
      AudioContext: createFakeAudioContextClass(records, () => {
        constructed += 1;
      }),
    },
    configurable: true,
  });

  try {
    // В состоянии mute AudioContext вообще не создаётся
    resetSoundStateForTests({ enabled: false });
    assert.equal(playUiSound('button'), false);
    assert.equal(constructed, 0);

    // При первом клике со звуком AudioContext создаётся один раз и переиспользуется
    resetSoundStateForTests({ enabled: true });
    const kinds: UiSoundKind[] = ['button', 'tab', 'plaque', 'close'];
    for (const kind of kinds) {
      records.length = 0;
      const ok = playUiSound(kind);
      assert.equal(ok, true, `${kind} should play`);
      assert.ok(records.length >= 1, `${kind} should schedule nodes`);
      for (const r of records) {
        const durMs = (r.stoppedAt - r.startedAt) * 1000;
        assert.ok(durMs >= 20 && durMs <= 75, `${kind} ${r.kind} dur=${durMs.toFixed(1)}ms should be short`);
        assert.ok(r.peakGain <= 0.055, `${kind} peakGain=${r.peakGain} should be subtle`);
      }
      now += UI_SOUND_COOLDOWN_MS + 10;
    }
    assert.equal(constructed, 1);

    // Быстрый повторный клик внутри cooldown подавляется
    const btnObj = {};
    assert.equal(playUiSound('button', btnObj), true);
    now += 15;
    assert.equal(playUiSound('button', btnObj), false);
    now += UI_SOUND_COOLDOWN_MS + 5;
    // По той же кнопке всё ещё работает дедуп (UI_SOUND_DEDUP_MS)
    assert.equal(playUiSound('button', btnObj), false);
    now += UI_SOUND_DEDUP_MS;
    assert.equal(playUiSound('button', btnObj), true);
  } finally {
    if (prevWin) Object.defineProperty(globalThis, 'window', prevWin);
    else delete (globalThis as { window?: unknown }).window;
    if (prevPerf) Object.defineProperty(globalThis, 'performance', prevPerf);
    else delete (globalThis as { performance?: unknown }).performance;
    resetSoundStateForTests({ enabled: true });
  }
});

test('shared AudioContext helpers handle suspended, interrupted, and closed states and disconnect ended nodes', async () => {
  assert.equal(isAudioContextResumableState('suspended'), true);
  assert.equal(isAudioContextResumableState('interrupted'), true);
  assert.equal(isAudioContextResumableState('running'), false);
  assert.equal(isAudioContextResumableState('closed'), false);
  assert.equal(isAudioContextResumableState(undefined), false);

  assert.equal(shouldRecreateAudioContext(undefined), true);
  assert.equal(shouldRecreateAudioContext('closed'), true);
  assert.equal(shouldRecreateAudioContext('suspended'), false);
  assert.equal(shouldRecreateAudioContext('interrupted'), false);
  assert.equal(shouldRecreateAudioContext('running'), false);

  const prevWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');

  const instances: Array<{
    state: string;
    resumeCalls: number;
    suspendCalls: number;
    disconnected: number;
    onstatechange: (() => void) | null;
    triggerEnded: () => void;
  }> = [];

  class LifecycleAudioContext {
    state: string = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = {};
    resumeCalls = 0;
    suspendCalls = 0;
    disconnected = 0;
    onstatechange: (() => void) | null = null;
    private endHandlers: Array<() => void> = [];

    constructor() {
      instances.push(this);
    }

    resume() {
      this.resumeCalls += 1;
      this.state = 'running';
      return Promise.resolve();
    }

    suspend() {
      this.suspendCalls += 1;
      this.state = 'suspended';
      return Promise.resolve();
    }

    createBuffer(_ch: number, len: number) {
      return { getChannelData: () => new Float32Array(len) };
    }

    createGain() {
      const ctxRef = this;
      const gain = {
        value: 1,
        cancelScheduledValues: () => {},
        setValueAtTime: (v: number) => {
          gain.value = v;
        },
        linearRampToValueAtTime: (v: number) => {
          gain.value = v;
        },
        exponentialRampToValueAtTime: (v: number) => {
          gain.value = v;
        },
      };
      return {
        gain,
        connect: () => {},
        disconnect: () => {
          ctxRef.disconnected += 1;
        },
      };
    }

    createBiquadFilter() {
      const ctxRef = this;
      return {
        type: 'bandpass',
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        Q: { setValueAtTime: () => {} },
        connect: () => {},
        disconnect: () => {
          ctxRef.disconnected += 1;
        },
      };
    }

    createOscillator() {
      const ctxRef = this;
      const node = {
        type: 'sine',
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        onended: null as (() => void) | null,
        connect: () => {},
        disconnect: () => {
          ctxRef.disconnected += 1;
        },
        start: () => {},
        stop: () => {
          ctxRef.endHandlers.push(() => node.onended?.());
        },
      };
      return node;
    }

    createBufferSource() {
      const ctxRef = this;
      const node = {
        buffer: null,
        onended: null as (() => void) | null,
        connect: () => {},
        disconnect: () => {
          ctxRef.disconnected += 1;
        },
        start: () => {},
        stop: () => {
          ctxRef.endHandlers.push(() => node.onended?.());
        },
      };
      return node;
    }

    triggerEnded() {
      const list = this.endHandlers.splice(0, this.endHandlers.length);
      list.forEach((fn) => fn());
    }
  }

  const docListeners = new Map<string, Set<(e: unknown) => void>>();
  const winListeners = new Map<string, Set<(e: unknown) => void>>();
  const fakeDoc = {
    hidden: false,
    addEventListener: (name: string, fn: (e: unknown) => void) => {
      if (!docListeners.has(name)) docListeners.set(name, new Set());
      docListeners.get(name)!.add(fn);
    },
    removeEventListener: (name: string, fn: (e: unknown) => void) => {
      docListeners.get(name)?.delete(fn);
    },
  };
  const fakeWin = {
    AudioContext: LifecycleAudioContext,
    addEventListener: (name: string, fn: (e: unknown) => void) => {
      if (!winListeners.has(name)) winListeners.set(name, new Set());
      winListeners.get(name)!.add(fn);
    },
    removeEventListener: (name: string, fn: (e: unknown) => void) => {
      winListeners.get(name)?.delete(fn);
    },
  };

  Object.defineProperty(globalThis, 'document', { value: fakeDoc, configurable: true });
  Object.defineProperty(globalThis, 'window', { value: fakeWin, configurable: true });

  const emit = (map: Map<string, Set<(e: unknown) => void>>, name: string, e: unknown = {}) => {
    map.get(name)?.forEach((fn) => fn(e));
  };

  try {
    resetSoundStateForTests({ enabled: true });
    const cleanup = installUiClickSounds();

    // Разблокировка по первому действию
    const firstCtx = acquireSharedAudioContext({ fromUserGesture: true });
    assert.ok(firstCtx);
    assert.equal(instances.length, 1);
    assert.equal(isSharedAudioUnlocked(), true);

    // onended отключает одноразовые узлы (button = 1 noise(3) + 1 osc(2) = 5 disconnect)
    assert.equal(playUiSound('button'), true);
    instances[0]!.triggerEnded();
    assert.equal(instances[0]!.disconnected, 5);

    // iOS Safari 'interrupted' восстанавливается при следующем запросе / жесте
    instances[0]!.state = 'interrupted';
    emit(docListeners, 'pointerdown', { isTrusted: true });
    await Promise.resolve();
    assert.equal(instances[0]!.resumeCalls, 1);
    assert.equal(instances[0]!.state, 'running');

    // Скрытие вкладки немедленно переводит контекст в suspend
    fakeDoc.hidden = true;
    emit(docListeners, 'visibilitychange');
    assert.equal(instances[0]!.suspendCalls, 1);
    assert.equal(instances[0]!.state, 'suspended');

    // Пока вкладка скрыта, новый AudioContext не создаётся
    assert.equal(acquireSharedAudioContext({ fromUserGesture: true }), null);

    // Возвращение из фона / pageshow восстанавливает контекст
    fakeDoc.hidden = false;
    emit(winListeners, 'pageshow');
    await Promise.resolve();
    assert.equal(instances[0]!.resumeCalls, 2);
    assert.equal(instances[0]!.state, 'running');

    // Если система перевела контекст в 'closed', следующий запрос пересоздаёт его
    instances[0]!.state = 'closed';
    instances[0]!.onstatechange?.();
    const secondCtx = acquireSharedAudioContext({ fromUserGesture: true });
    assert.ok(secondCtx);
    assert.equal(instances.length, 2);

    // Выключение звука через событие storage в другой вкладке
    emit(winListeners, 'storage', { key: SOUND_KEY, newValue: '0' });
    assert.equal(isSoundEnabled(), false);
    await new Promise((r) => setTimeout(r, SHARED_AUDIO_SUSPEND_DELAY_MS + 40));
    assert.equal(instances[1]!.suspendCalls, 1);

    // Повторное включение через storage пробуждает контекст
    emit(winListeners, 'storage', { key: SOUND_KEY, newValue: '1' });
    await Promise.resolve();
    assert.equal(isSoundEnabled(), true);
    assert.equal(instances[1]!.resumeCalls, 1);

    // После cleanup слушатели снимаются
    cleanup();
    assert.equal(docListeners.get('click')?.size ?? 0, 0);
    assert.equal(docListeners.get('visibilitychange')?.size ?? 0, 0);
    assert.equal(docListeners.get('pointerdown')?.size ?? 0, 0);
    assert.equal(docListeners.get('keydown')?.size ?? 0, 0);
    assert.equal(winListeners.get('pageshow')?.size ?? 0, 0);
    assert.equal(winListeners.get('storage')?.size ?? 0, 0);
  } finally {
    if (prevWin) Object.defineProperty(globalThis, 'window', prevWin);
    else delete (globalThis as { window?: unknown }).window;
    if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
    else delete (globalThis as { document?: unknown }).document;
    resetSoundStateForTests({ enabled: true });
  }
});

