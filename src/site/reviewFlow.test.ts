/** Регресс для бага «Повторение раздела не открывается»: прохождение review
 *  пишет прогресс по ключу review:uX и не ломает порядок открытия уроков. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { completeLesson, emptyProgress } from './store';
import { unlockedLessons } from './logic';

const course = {
  units: [
    { id: 'u1', lessons: [{ id: 'l1.1.1' }, { id: 'l1.1.2' }] },
    { id: 'u2', lessons: [{ id: 'l1.2.1' }] },
  ],
};

describe('review flow', () => {
  it('completeLesson пишет прогресс по ключу review:uX', () => {
    const p = completeLesson(emptyProgress(), 'review:u1', 'm1', 60);
    assert.equal(p.lessons['review:u1']?.done, true);
    assert.equal(p.lessons['review:u1']?.best, 60);
  });

  it('review:uX не мешает вычислению следующего непройденного урока, а все уроки открыты сразу', () => {
    const done = (id: string) => id === 'l1.1.1' || id === 'review:u1';
    const { open, next } = unlockedLessons(course, done);
    assert.equal(next, 'l1.1.2');
    assert.ok(open.has('l1.1.2'));
    assert.ok(open.has('l1.2.1'));
  });

  it('CSS правила не обрезают поповер «Повторение раздела» по границе .unit и поднимают его над разделителями', () => {
    const siteCss = readFileSync(resolve(import.meta.dirname, 'site.css'), 'utf8');
    const fixCss = readFileSync(resolve(import.meta.dirname, 'path-popover-fix.css'), 'utf8');
    assert.equal(/\.unit\s*\{\s*overflow-x\s*:\s*clip/.test(siteCss), false);
    assert.match(fixCss, /\.unit\s*\{[^}]*overflow:\s*visible/);
    assert.match(fixCss, /\.jungle-scene\.has-open-pop[\s\S]*overflow:\s*visible/);
    assert.match(fixCss, /\.jungle-scene \.unit\.has-open-pop[\s\S]*z-index:\s*10\b/);
  });
});
