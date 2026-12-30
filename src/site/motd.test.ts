import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOTD_DISABLED_KEY,
  MOTD_LAST_TERM_KEY,
  MOTD_SESSION_KEY,
  isMotdDueInSession,
  markMotdSessionSeen,
  pickRandomTerm,
  readMotdDisabled,
  readMotdLastTermId,
  shouldShowMotdSession,
  writeMotdDisabled,
  writeMotdLastTermId,
  type MotdStorageLike,
} from './motd';

function createMemoryStorage(initial: Record<string, string> = {}): MotdStorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('shouldShowMotdSession показывает окно один раз за сессию, пока не отмечено в sessionStorage и не отключено', () => {
  assert.equal(shouldShowMotdSession({ sessionSeen: null, disabled: false }), true);
  assert.equal(shouldShowMotdSession({ sessionSeen: '', disabled: false }), true);
  assert.equal(shouldShowMotdSession({ sessionSeen: '1', disabled: false }), false);
  assert.equal(shouldShowMotdSession({ sessionSeen: null, disabled: true }), false);
  assert.equal(shouldShowMotdSession({ sessionSeen: '1', disabled: true }), false);
});

test('isMotdDueInSession раздельно использует sessionStorage (сессия) и localStorage (постоянное отключение)', () => {
  const session = createMemoryStorage();
  const local = createMemoryStorage();

  assert.equal(isMotdDueInSession(session, local), true);

  markMotdSessionSeen(session);
  assert.equal(session.getItem(MOTD_SESSION_KEY), '1');
  assert.equal(isMotdDueInSession(session, local), false);

  // Новая сессия (новый sessionStorage) снова открывает окно
  const nextSession = createMemoryStorage();
  assert.equal(isMotdDueInSession(nextSession, local), true);

  // Постоянное отключение в localStorage блокирует даже новую сессию
  writeMotdDisabled(true, local);
  assert.equal(local.getItem(MOTD_DISABLED_KEY), '1');
  assert.equal(readMotdDisabled(local), true);
  assert.equal(isMotdDueInSession(nextSession, local), false);

  // Сброс отключения в настройках возвращает показ для новой сессии
  writeMotdDisabled(false, local);
  assert.equal(local.getItem(MOTD_DISABLED_KEY), null);
  assert.equal(isMotdDueInSession(nextSession, local), true);
});

test('pickRandomTerm избегает повтора последнего показанного термина и корректно обрабатывает 0/1 элемент', () => {
  assert.equal(pickRandomTerm([], null), null);
  assert.equal(pickRandomTerm([{ id: 'only' }], 'only')?.id, 'only');

  const pair = [{ id: 'a' }, { id: 'b' }];
  assert.equal(pickRandomTerm(pair, 'a', () => 0)?.id, 'b');
  assert.equal(pickRandomTerm(pair, 'a', () => 0.99)?.id, 'b');
  assert.equal(pickRandomTerm(pair, 'b', () => 0)?.id, 'a');

  const many = [{ id: 't1' }, { id: 't2' }, { id: 't3' }, { id: 't4' }];
  assert.equal(pickRandomTerm(many, 't2', () => 0)?.id, 't1');
  assert.equal(pickRandomTerm(many, 't2', () => 0.5)?.id, 't3');
  assert.equal(pickRandomTerm(many, 't2', () => 0.999)?.id, 't4');
});

test('writeMotdLastTermId и readMotdLastTermId сохраняют последний ID в localStorage', () => {
  const local = createMemoryStorage();
  assert.equal(readMotdLastTermId(local), null);
  writeMotdLastTermId('tm:geophagy', local);
  assert.equal(local.getItem(MOTD_LAST_TERM_KEY), 'tm:geophagy');
  assert.equal(readMotdLastTermId(local), 'tm:geophagy');
});
