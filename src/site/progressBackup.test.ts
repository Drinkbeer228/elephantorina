import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupFilename,
  buildProgressBackup,
  PROGRESS_BACKUP_APP,
  PROGRESS_BACKUP_VERSION,
  serializeProgressBackup,
  summarizeCourseProgress,
  validateProgressBackup,
} from './progressBackup';
import { completeLesson, emptyProgress, PROGRESS_KEY, recordAnswer } from './store';
import { LANG_KEY } from './i18n';
import { MOTD_DISABLED_KEY } from './motd';
import { SOUND_KEY } from './sound';

const T0 = new Date('2026-12-30T10:00:00.000Z');

test('buildBackupFilename formats elephantorina-progress-YYYY-MM-DD.json', () => {
  assert.equal(buildBackupFilename(new Date(2026, 11, 30, 9, 15)), 'elephantorina-progress-2026-12-30.json');
  assert.equal(buildBackupFilename(new Date(2026, 0, 5, 12, 0)), 'elephantorina-progress-2026-01-05.json');
});

test('serializeProgressBackup and validateProgressBackup round-trip progress and clean preferences', () => {
  let p = emptyProgress();
  p = recordAnswer(p, 'ex:slon-1-1-1', 'slonovedenie', false, T0);
  p = recordAnswer(p, 'ex:slon-1-1-2', 'slonovedenie', true, T0);
  p = completeLesson(p, 'lsn:slon-1-1', 'slonovedenie', 50, T0);

  const backupObj = buildProgressBackup(p, { lang: 'en', soundEnabled: false, motdDisabled: true }, T0);
  assert.equal(backupObj.app, PROGRESS_BACKUP_APP);
  assert.equal(backupObj.formatVersion, PROGRESS_BACKUP_VERSION);
  assert.equal(backupObj.storage[LANG_KEY], 'en');
  assert.equal(backupObj.storage[SOUND_KEY], '0');
  assert.equal(backupObj.storage[MOTD_DISABLED_KEY], '1');
  assert.deepEqual(Object.keys(backupObj.storage).sort(), [
    LANG_KEY,
    MOTD_DISABLED_KEY,
    PROGRESS_KEY,
    SOUND_KEY,
  ]);

  const json = serializeProgressBackup(p, { lang: 'en', soundEnabled: false, motdDisabled: true }, T0);
  const res = validateProgressBackup(json);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.completedLessons, 1);
  assert.equal(res.trackedExercises, 2);
  assert.equal(res.progress.lessons['lsn:slon-1-1']?.done, true);
  assert.equal(res.progress.ex['ex:slon-1-1-1']?.last, false);
  assert.equal(res.prefs.lang, 'en');
  assert.equal(res.prefs.soundEnabled, false);
  assert.equal(res.prefs.motdDisabled, true);
});

test('validateProgressBackup rejects broken JSON, wrong app, unsupported version, and malformed records', () => {
  assert.deepEqual(validateProgressBackup(''), { ok: false, reason: 'invalid_json' });
  assert.deepEqual(validateProgressBackup('{broken'), { ok: false, reason: 'invalid_json' });
  assert.deepEqual(validateProgressBackup('[]'), { ok: false, reason: 'invalid_format' });
  assert.deepEqual(
    validateProgressBackup(JSON.stringify({ app: 'other', formatVersion: 1, storage: {} })),
    { ok: false, reason: 'invalid_format' },
  );
  assert.deepEqual(
    validateProgressBackup(JSON.stringify({ app: 'elephantorina', formatVersion: 99, storage: {} })),
    { ok: false, reason: 'unsupported_version' },
  );
  assert.deepEqual(
    validateProgressBackup(
      JSON.stringify({
        app: 'elephantorina',
        formatVersion: 1,
        storage: { [PROGRESS_KEY]: { v: 2, lessons: {}, ex: {} } },
      }),
    ),
    { ok: false, reason: 'invalid_progress' },
  );
  assert.deepEqual(
    validateProgressBackup(
      JSON.stringify({
        app: 'elephantorina',
        formatVersion: 1,
        storage: {
          [PROGRESS_KEY]: {
            v: 1,
            lessons: { 'lsn:bad': { done: 'yes', best: 100, n: 1, at: '2026-01-01' } },
            ex: {},
          },
        },
      }),
    ),
    { ok: false, reason: 'invalid_progress' },
  );
  assert.deepEqual(
    validateProgressBackup(
      JSON.stringify({
        app: 'elephantorina',
        formatVersion: 1,
        storage: {
          [PROGRESS_KEY]: {
            v: 1,
            lessons: {},
            ex: { 'ex:bad': { c: 'slonovedenie', n: 1, ok: 0, last: false, box: 99, at: '2026-01-01' } },
          },
        },
      }),
    ),
    { ok: false, reason: 'invalid_progress' },
  );
  assert.deepEqual(
    validateProgressBackup(
      JSON.stringify({
        app: 'elephantorina',
        formatVersion: 1,
        storage: {
          [PROGRESS_KEY]: { v: 1, lessons: {}, ex: {} },
          [LANG_KEY]: 'de',
        },
      }),
    ),
    { ok: false, reason: 'invalid_format' },
  );
});

test('summarizeCourseProgress counts completed lessons per course and filters due exercises by shownIds', () => {
  const courses = [
    {
      slug: 'slonovedenie',
      units: [
        {
          id: 'u1',
          title: 'U1',
          source_ids: [],
          lessons: [
            { id: 'lsn:s1', title: 'S1', status: 'editorial' as const, review: { status: 'verified' as const }, cards: [], source_ids: [], legacy_lesson_ids: [], exercises: [], terms: [] },
            { id: 'lsn:s2', title: 'S2', status: 'editorial' as const, review: { status: 'verified' as const }, cards: [], source_ids: [], legacy_lesson_ids: [], exercises: [], terms: [] },
          ],
        },
      ],
    },
    {
      slug: 'veterinary',
      units: [
        {
          id: 'u2',
          title: 'U2',
          source_ids: [],
          lessons: [
            { id: 'lsn:v1', title: 'V1', status: 'editorial' as const, review: { status: 'verified' as const }, cards: [], source_ids: [], legacy_lesson_ids: [], exercises: [], terms: [] },
          ],
        },
      ],
    },
  ];

  let p = emptyProgress();
  p = completeLesson(p, 'lsn:s1', 'slonovedenie', 100, T0);
  p = recordAnswer(p, 'ex:visible', 'slonovedenie', false, T0);
  p = recordAnswer(p, 'ex:hidden', 'slonovedenie', false, T0);

  const summaryAll = summarizeCourseProgress(courses, p, undefined, T0);
  assert.deepEqual(summaryAll.courses, [
    { slug: 'slonovedenie', done: 1, total: 2 },
    { slug: 'veterinary', done: 0, total: 1 },
  ]);
  assert.equal(summaryAll.dueCount, 2);

  const summaryShown = summarizeCourseProgress(courses, p, new Set(['ex:visible']), T0);
  assert.equal(summaryShown.dueCount, 1);
});
