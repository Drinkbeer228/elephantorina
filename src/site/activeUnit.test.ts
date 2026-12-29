import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_UNIT_LINE_OFFSET_PX,
  attachActiveUnitTracker,
  createScrollSyncHub,
  pickActiveUnitId,
  type ActiveUnitTrackerEnv,
  type SharedScrollHubEnv,
} from './activeUnit';

function makeFakeEnv(unitStarts: readonly { id: string; yStart: number }[], bannerBottom = 70) {
  let scrollY = 0;
  const listeners = new Map<string, Set<() => void>>();
  let intervalCb: (() => void) | null = null;
  let intervalCleared = false;
  const fakeTimer = 42 as unknown as ReturnType<typeof setInterval>;

  const env: ActiveUnitTrackerEnv = {
    getScrollY: () => scrollY,
    getBannerBottom: () => bannerBottom,
    getUnits: () => unitStarts.map((u) => ({ id: u.id, top: u.yStart - scrollY })),
    addListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeListener: (type, fn) => {
      listeners.get(type)?.delete(fn);
    },
    setIntervalFn: (fn) => {
      intervalCb = fn;
      return fakeTimer;
    },
    clearIntervalFn: (id) => {
      if (id === fakeTimer) intervalCleared = true;
    },
  };

  return {
    env,
    setScrollY: (y: number) => { scrollY = y; },
    emit: (type: 'scroll' | 'scrollend' | 'resize') => {
      listeners.get(type)?.forEach((fn) => fn());
    },
    tick: () => intervalCb?.(),
    isCleanedUp: () =>
      intervalCleared &&
      (listeners.get('scroll')?.size ?? 0) === 0 &&
      (listeners.get('scrollend')?.size ?? 0) === 0 &&
      (listeners.get('resize')?.size ?? 0) === 0,
  };
}

const UNITS = [
  { id: 'unit:slon-1', yStart: 0 },
  { id: 'unit:slon-6', yStart: 10196 },
  { id: 'unit:slon-7', yStart: 12318 },
  { id: 'unit:slon-8', yStart: 14508 },
];

test('pickActiveUnitId keeps exact last-unit-above-line semantics across 6->7->8', () => {
  const line = 70 + ACTIVE_UNIT_LINE_OFFSET_PX; // 94px
  assert.equal(pickActiveUnitId([], line), '');
  assert.equal(
    pickActiveUnitId(UNITS.map((u) => ({ id: u.id, top: u.yStart })), line),
    'unit:slon-1',
  );
  // 220px before unit:slon-7 top -> still unit:slon-6
  assert.equal(
    pickActiveUnitId(UNITS.map((u) => ({ id: u.id, top: u.yStart - 12098 })), line),
    'unit:slon-6',
  );
  // Right when unit:slon-7 top hits the banner+24 line -> switches to unit:slon-7
  assert.equal(
    pickActiveUnitId(UNITS.map((u) => ({ id: u.id, top: u.yStart - (12318 - line) })), line),
    'unit:slon-7',
  );
  // Mid unit:slon-7
  assert.equal(
    pickActiveUnitId(UNITS.map((u) => ({ id: u.id, top: u.yStart - 13000 })), line),
    'unit:slon-7',
  );
  // Into unit:slon-8
  assert.equal(
    pickActiveUnitId(UNITS.map((u) => ({ id: u.id, top: u.yStart - 14450 })), line),
    'unit:slon-8',
  );
});

test('attachActiveUnitTracker catches programmatic scrollTo even when scroll event is delayed (no stale Раздел 1)', () => {
  const fake = makeFakeEnv(UNITS, 70);
  const seen: string[] = [];
  const detach = attachActiveUnitTracker((id) => seen.push(id), fake.env);

  assert.deepEqual(seen, ['unit:slon-1']);

  // Simulate programmatic window.scrollTo(0, 12098) right after theme change BEFORE any scroll event fires
  fake.setScrollY(12098);
  fake.tick();
  assert.deepEqual(seen, ['unit:slon-1', 'unit:slon-6']);

  // Jump past unit:slon-7 start without scroll event firing yet
  fake.setScrollY(12278);
  fake.tick();
  assert.deepEqual(seen, ['unit:slon-1', 'unit:slon-6', 'unit:slon-7']);

  // Redundant tick with unchanged scrollY must not re-emit
  fake.tick();
  assert.equal(seen.length, 3);

  // Normal scroll events across 7 -> 8 -> 7 -> 6 -> 1
  fake.setScrollY(14468);
  fake.emit('scroll');
  fake.setScrollY(12500);
  fake.emit('scrollend');
  fake.setScrollY(12000);
  fake.emit('resize');
  fake.setScrollY(0);
  fake.emit('scroll');

  assert.deepEqual(seen, [
    'unit:slon-1',
    'unit:slon-6',
    'unit:slon-7',
    'unit:slon-8',
    'unit:slon-7',
    'unit:slon-6',
    'unit:slon-1',
  ]);

  detach();
  assert.equal(fake.isCleanedUp(), true);
});

test('createScrollSyncHub shares a single interval across subscribers and cleans up on last unsubscribe', () => {
  let scrollY = 0;
  let intervalCreates = 0;
  let intervalClears = 0;
  const intervalRef: { cb: (() => void) | null } = { cb: null };
  const listeners = new Map<string, Set<(type: 'scroll' | 'scrollend' | 'resize') => void>>();
  const fakeTimer = 77 as unknown as ReturnType<typeof setInterval>;

  const env: SharedScrollHubEnv = {
    getScrollY: () => scrollY,
    addListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeListener: (type, fn) => {
      listeners.get(type)?.delete(fn);
    },
    setIntervalFn: (fn) => {
      intervalCreates += 1;
      intervalRef.cb = fn;
      return fakeTimer;
    },
    clearIntervalFn: (id) => {
      if (id === fakeTimer) intervalClears += 1;
    },
  };

  const hub = createScrollSyncHub(env);
  const eventsA: string[] = [];
  const eventsB: string[] = [];

  const unsubA = hub.subscribe((reason, y) => eventsA.push(`${reason}:${y}`));
  const unsubB = hub.subscribe((reason, y) => eventsB.push(`${reason}:${y}`));

  assert.equal(hub.subscriberCount(), 2);
  assert.equal(intervalCreates, 1);
  assert.equal(intervalClears, 0);

  // Unchanged scrollY must not emit drift
  intervalRef.cb?.();
  assert.deepEqual(eventsA, []);
  assert.deepEqual(eventsB, []);

  // Drift emits to both subscribers on the single timer
  scrollY = 1200;
  intervalRef.cb?.();
  assert.deepEqual(eventsA, ['drift:1200']);
  assert.deepEqual(eventsB, ['drift:1200']);

  // Unsubscribing A keeps the shared timer alive for B
  unsubA();
  assert.equal(hub.subscriberCount(), 1);
  assert.equal(intervalClears, 0);

  scrollY = 2400;
  listeners.get('scroll')?.forEach((fn) => fn('scroll'));
  assert.deepEqual(eventsA, ['drift:1200']);
  assert.deepEqual(eventsB, ['drift:1200', 'scroll:2400']);

  // Unsubscribing B clears timer and listeners
  unsubB();
  assert.equal(hub.subscriberCount(), 0);
  assert.equal(intervalClears, 1);
  assert.equal(listeners.get('scroll')?.size ?? 0, 0);
  assert.equal(listeners.get('scrollend')?.size ?? 0, 0);
  assert.equal(listeners.get('resize')?.size ?? 0, 0);
});

test('attachActiveUnitTracker pauses during jumps and resets lastUnitId so scrolling back is never dropped', () => {
  const fake = makeFakeEnv(UNITS, 70);
  let paused = false;
  const seen: string[] = [];
  const detach = attachActiveUnitTracker((id) => seen.push(id), fake.env, {
    isPaused: () => paused,
  });

  assert.deepEqual(seen, ['unit:slon-1']);

  // Jump in progress: intermediate scroll ticks must be ignored and clear stale lastUnitId
  paused = true;
  fake.setScrollY(14468);
  fake.emit('scroll');
  fake.tick();
  assert.deepEqual(seen, ['unit:slon-1']);

  // Jump finishes at unit:slon-8, then user scrolls back to unit:slon-1: must emit cleanly
  paused = false;
  fake.setScrollY(0);
  fake.emit('scroll');
  assert.deepEqual(seen, ['unit:slon-1', 'unit:slon-1']);

  detach();
  assert.equal(fake.isCleanedUp(), true);
});
