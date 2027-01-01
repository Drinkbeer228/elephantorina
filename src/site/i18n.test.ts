import test from 'node:test';
import assert from 'node:assert/strict';
import { en } from './messages.en';
import { ru } from './messages.ru';
import { detectLang, translate, translatePlural } from './i18n';
import { formatStageLabel, locExercise, locLesson, stripStagePrefix } from './localize';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('в английском словаре те же ключи, что в русском, и те же подстановки', () => {
  const rk = Object.keys(ru).sort();
  assert.deepEqual(Object.keys(en).sort(), rk);
  const ph = (m: unknown) => (typeof m === 'string' ? [m] : Object.values(m as Record<string, string>)).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1])).sort().filter((x, i, a) => a.indexOf(x) === i).join(',');
  for (const k of rk as (keyof typeof ru)[]) {
    assert.equal(ph(en[k]), ph(ru[k]), `подстановки в «${k}»`);
    const e = en[k];
    if (typeof ru[k] === 'object') assert.equal(typeof e, 'object', `«${k}» должен иметь формы числа`);
    assert.notEqual(typeof e === 'string' ? e.trim() : 'x', '', k);
  }
});

test('английский текст не содержит кириллицы', () => {
  for (const [k, v] of Object.entries(en)) for (const s of typeof v === 'string' ? [v] : Object.values(v)) assert.ok(!/[А-Яа-яЁё]/.test(s ?? ''), `кириллица в «${k}»`);
});

test('язык по умолчанию: выбор, затем адрес, затем язык браузера', () => {
  const st = (v: string | null) => ({ getItem: () => v });
  assert.equal(detectLang(st('en'), '', 'ru-RU'), 'en');
  assert.equal(detectLang(st('ru'), '', 'en-US'), 'ru');
  assert.equal(detectLang(st(null), '?lang=en', 'ru'), 'en');
  assert.equal(detectLang(st(null), '', 'ru-RU'), 'ru');
  assert.equal(detectLang(st(null), '', 'de-DE'), 'en');
  assert.equal(detectLang(undefined, '', undefined), 'ru');
  assert.equal(detectLang(st('xx'), '', 'en'), 'en');
});

test('множественные числа: русский — три формы, английский — две', () => {
  assert.equal(translatePlural('ru', 'lesson', 1), 'урок');
  assert.equal(translatePlural('ru', 'lesson', 3), 'урока');
  assert.equal(translatePlural('ru', 'lesson', 11), 'уроков');
  assert.equal(translatePlural('en', 'lesson', 1), 'lesson');
  assert.equal(translatePlural('en', 'lesson', 5), 'lessons');
  assert.equal(translate('en', 'home.checked', { n: 3, total: 9 }), 'Checked: 3 of 9');
});

test('перевод содержимого: при отсутствии перевода показывается оригинал; порядок вариантов сохраняется', () => {
  const e = { id: 'ex:a', legacy_ids: [], type: 'single_choice' as const, prompt: 'В', options: ['а', 'б', 'в'], correct_index: 1, explanation: 'п', option_notes: ['x', null, 'z'], source_refs: [], review: { status: 'draft' as const }, origin: { kind: 'topic-file' as const, ref: '' } };
  const orig = locExercise(e, null);
  assert.equal(orig.translated, false);
  assert.equal(orig.text.kind === 'choice' && orig.text.options[1], 'б');
  const ov = { lang: 'en' as const, units: {}, lessons: {}, terms: {}, exercises: { 'ex:a': { status: 'draft' as const, text: { prompt: 'Q', options: ['a', 'b', 'c'], explanation: 'e', option_notes: ['x', null, 'z'] } } } };
  const l = locExercise(e, ov);
  assert.equal(l.translated, true);
  assert.equal(l.text.kind === 'choice' && l.text.options[1], 'b');
  // перевод с другим числом вариантов не принимается
  const bad = { ...ov, exercises: { 'ex:a': { status: 'draft' as const, text: { prompt: 'Q', options: ['a', 'b'], explanation: 'e' } } } };
  assert.equal(locExercise(e, bad).translated, false);
});

test('название урока можно перевести без карточек: карточки остаются русскими', () => {
  const lesson = { id: 'lsn:x', title: 'Урок', status: 'draft' as const, review: { status: 'draft' as const }, cards: [{ heading: 'З', body: 'Т' }], source_ids: [], legacy_lesson_ids: [], exercises: [], terms: [] };
  const ov = { lang: 'en' as const, units: {}, exercises: {}, terms: {}, lessons: { 'lsn:x': { status: 'draft' as const, text: { title: 'Lesson' } } } };
  const r = locLesson(lesson, ov);
  assert.equal(r.text.title, 'Lesson');
  assert.equal(r.cardsTranslated, false);
  assert.equal(r.text.cards[0].heading, 'З');
});

test('locLesson применяет локализованные image_captions к карточкам и сохраняет фолбэк', () => {
  const lesson = {
    id: 'lsn:img',
    title: 'Урок',
    status: 'draft' as const,
    review: { status: 'draft' as const },
    cards: [{
      heading: 'З',
      body: 'Т',
      images: [
        { file: 'img/atlas/savanna.webp', caption: 'Африканский саванный слон' },
        { file: 'img/atlas/forest.webp', caption: 'Африканский лесной слон' },
      ],
    }],
    source_ids: [],
    legacy_lesson_ids: [],
    exercises: [],
    terms: [],
  };
  const ov = {
    lang: 'en' as const,
    units: {},
    exercises: {},
    terms: {},
    lessons: {
      'lsn:img': {
        status: 'draft' as const,
        text: {
          title: 'Lesson',
          cards: [{ heading: 'H', body: 'B', image_captions: ['African savanna elephant', 'African forest elephant'] }],
        },
      },
    },
  };
  const r = locLesson(lesson, ov);
  assert.equal(r.cardsTranslated, true);
  assert.equal(r.text.cards[0].images?.[0].caption, 'African savanna elephant');
  assert.equal(r.text.cards[0].images?.[1].caption, 'African forest elephant');
  assert.equal('image_captions' in r.text.cards[0], false);
  // Без image_captions исходные подписи сохраняются
  const ovNoCap = {
    ...ov,
    lessons: { 'lsn:img': { status: 'draft' as const, text: { title: 'Lesson', cards: [{ heading: 'H', body: 'B' }] } } },
  };
  assert.equal(locLesson(lesson, ovNoCap).text.cards[0].images?.[0].caption, 'Африканский саванный слон');
});

test('в исходниках сайта нет русских строк в разметке (всё идёт через словарь)', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  const files = readdirSync(dir).filter((f) => /\.tsx$/.test(f) && f !== 'md.tsx');
  for (const f of files) {
    const text = readFileSync(join(dir, f), 'utf8');
    // Строки внутри JSX-текста и атрибутов: кириллица допустима только в комментариях.
    const noComments = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ [^\n]*$/gm, '');
    const hits = noComments.match(/[А-Яа-яЁё]{3,}/g);
    assert.equal(hits, null, `${f}: русский текст в разметке: ${hits?.slice(0, 3).join(', ')}`);
  }
});

test('stripStagePrefix убирает префикс «Этап N.» / «Stage N.» в начале заголовка раздела', () => {
  assert.equal(stripStagePrefix('Этап 3. Питание и работа организма'), 'Питание и работа организма');
  assert.equal(stripStagePrefix('Stage 3. Feeding and how the body works'), 'Feeding and how the body works');
  assert.equal(stripStagePrefix('  Stage 10. Elephants & people'), 'Elephants & people');
  assert.equal(stripStagePrefix('Клиническая подология'), 'Клиническая подология');
  assert.equal(stripStagePrefix('Этап 3.'), 'Этап 3.');
});

test('formatStageLabel форматирует «Этап N.» / «Stage N.» через среднюю точку', () => {
  assert.equal(formatStageLabel('Этап 1. Знакомство'), 'Этап 1 · Знакомство');
  assert.equal(formatStageLabel('Stage 1. Getting acquainted'), 'Stage 1 · Getting acquainted');
  assert.equal(formatStageLabel('Stage 4. Family, society and communication'), 'Stage 4 · Family, society and communication');
  assert.equal(formatStageLabel('Клиническая анестезиология и полевая'), 'Клиническая анестезиология и полевая');
});

test('единая терминология Курс / Раздел / Урок и отсутствие опечатки «Посторение раздела» в RU и EN', () => {
  assert.equal(ru['path.reviewTitle'], 'Повторение раздела');
  assert.equal(en['path.reviewTitle'], 'Section review');
  assert.equal(ru['courses.currentSectionLabel'], 'Текущий раздел');
  assert.equal(ru['courses.nextSectionLabel'], 'Следующий раздел');
  assert.equal(en['courses.currentSectionLabel'], 'Current section');
  assert.equal(en['courses.nextSectionLabel'], 'Next section');
  assert.match(ru['guide.librarySub'], /разделом/i);
  assert.match(ru['guide.libraryEmpty'], /раздела/i);
  assert.doesNotMatch(ru['guide.librarySub'], /уровн/i);
  assert.doesNotMatch(ru['guide.libraryEmpty'], /уровн/i);
  const enSub = en['guide.librarySub'];
  const enEmpty = en['guide.libraryEmpty'];
  assert.equal(typeof enSub, 'string');
  assert.equal(typeof enEmpty, 'string');
  assert.match(String(enSub), /section/i);
  assert.match(String(enEmpty), /section/i);
  assert.doesNotMatch(String(enSub), /\blevel\b/i);
  assert.doesNotMatch(String(enEmpty), /\blevel\b/i);

  for (const [lang, dict] of [['ru', ru], ['en', en]] as const) {
    for (const [k, v] of Object.entries(dict)) {
      const strs: string[] = typeof v === 'string' ? [v] : Object.values(v).filter((x): x is string => typeof x === 'string');
      for (const s of strs) {
        assert.doesNotMatch(s, /посторен/i, `${lang}[${k}] содержит опечатку «Посторение»`);
      }
    }
  }
});
