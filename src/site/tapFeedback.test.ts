import test from 'node:test';
import assert from 'node:assert/strict';
import {
  didPointerDrift,
  resolveTapFeedbackTarget,
  type TapFeedbackElementLike,
} from './tapFeedback';

function makeEl(opts: {
  matched?: TapFeedbackElementLike | null;
  disabled?: boolean;
  attrs?: Record<string, string>;
  classes?: string[];
} = {}): TapFeedbackElementLike {
  const attrs = opts.attrs ?? {};
  const classes = new Set(opts.classes ?? []);
  const el: TapFeedbackElementLike = {
    disabled: opts.disabled,
    hasAttribute: (name) => Object.prototype.hasOwnProperty.call(attrs, name),
    getAttribute: (name) => attrs[name] ?? null,
    classList: { contains: (cls) => classes.has(cls) },
    closest: () => (opts.matched === undefined ? el : opts.matched),
  };
  return el;
}

test('resolveTapFeedbackTarget возвращает ближайший активный контрол', () => {
  const btn = makeEl();
  const iconChild = makeEl({ matched: btn });
  assert.equal(resolveTapFeedbackTarget(iconChild), btn);
  assert.equal(resolveTapFeedbackTarget(null), null);
});

test('resolveTapFeedbackTarget игнорирует disabled, aria-disabled и locked элементы', () => {
  assert.equal(resolveTapFeedbackTarget(makeEl({ disabled: true })), null);
  assert.equal(resolveTapFeedbackTarget(makeEl({ attrs: { disabled: '' } })), null);
  assert.equal(resolveTapFeedbackTarget(makeEl({ attrs: { 'aria-disabled': 'true' } })), null);
  assert.equal(resolveTapFeedbackTarget(makeEl({ classes: ['locked'] })), null);
  assert.equal(resolveTapFeedbackTarget(makeEl({ classes: ['locked-btn'] })), null);
  assert.equal(resolveTapFeedbackTarget(makeEl({ matched: null })), null);
});

test('didPointerDrift отменяет подсветку нажатия при начале прокрутки', () => {
  assert.equal(didPointerDrift(100, 200, 104, 205), false);
  assert.equal(didPointerDrift(100, 200, 100, 210), false);
  assert.equal(didPointerDrift(100, 200, 100, 211), true);
  assert.equal(didPointerDrift(100, 200, 112, 200), true);
});
