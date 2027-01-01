import test from 'node:test';
import assert from 'node:assert/strict';
import { hashText, sourceText, translatables, validateTranslations, type TranslationEntry, type TranslationFile } from './i18n';
import { buildLangData } from './siteData';
import { allExercises } from './validate';
import { loadContent } from '../../scripts/content/lib';
import type { ContentSet, SingleChoice, SortExercise } from './types';

const ex: SingleChoice = {
  id: 'ex:t1', legacy_ids: [], type: 'single_choice', prompt: 'Вопрос?', options: ['А', 'Б', 'В'], correct_index: 1, explanation: 'Потому.', option_notes: ['нет А', null, 'нет В'],
  source_refs: [], review: { status: 'draft' }, origin: { kind: 'topic-file', ref: '' },
};
const mk = (over: Partial<SingleChoice> = {}): ContentSet => ({ sources: [], courses: [], idMap: [], banks: [{ path: 'bank/a.json', file: { schema: 'slonolingo.content/1', exercises: [{ ...ex, ...over }], terms: [] } }] });
const entry = (set: ContentSet, over: Partial<TranslationEntry> = {}, text: Partial<Extract<TranslationEntry['text'], { kind: 'choice' }>> = {}): TranslationEntry => {
  const o = [...translatables(set).values()][0] as SingleChoice;
  return { id: 'ex:t1', src_hash: hashText(sourceText(o)), review: { status: 'draft' }, text: { kind: 'choice', prompt: 'Question?', options: ['A', 'B', 'C'], explanation: 'Because.', option_notes: ['not A', null, 'not C'], ...text }, ...over };
};
const file = (...entries: TranslationEntry[]): TranslationFile => ({ schema: 'slonolingo.i18n/1', lang: 'en', entries });
const codes = (set: ContentSet, f: TranslationFile) => validateTranslations(set, [f]).map((x) => `${x.severity}:${x.code}`);

test('корректный перевод-черновик проходит без замечаний', () => {
  const s = mk();
  assert.deepEqual(validateTranslations(s, [file(entry(s))]), []);
});

test('число и порядок вариантов, разборы и пустые поля — ошибки', () => {
  const s = mk();
  assert.ok(codes(s, file(entry(s, {}, { options: ['A', 'B'] }))).includes('error:i18n_options_count'));
  assert.ok(codes(s, file(entry(s, {}, { option_notes: ['x', 'y', 'z'] }))).includes('error:i18n_notes_shape'));
  assert.ok(codes(s, file(entry(s, {}, { prompt: ' ' }))).includes('error:i18n_empty'));
  assert.ok(codes(s, file(entry(s, {}, { explanation: '' }))).includes('error:i18n_empty'));
});

test('нет оригинала, повтор и перевод на язык оригинала', () => {
  const s = mk();
  assert.ok(codes(s, file(entry(s, { id: 'ex:нет' }))).includes('error:i18n_missing_source'));
  assert.ok(codes(s, file(entry(s), entry(s))).includes('error:i18n_duplicate'));
  assert.ok(validateTranslations(s, [{ ...file(entry(s)), lang: 'ru' }]).some((x) => x.code === 'i18n_source_lang'));
});

test('оригинал изменился после перевода: предупреждение и показ оригинала', () => {
  const s = mk();
  const e = entry(s);
  const changed = mk({ prompt: 'Другой вопрос?' });
  changed.translations = [{ path: 'x', file: file(e) }];
  assert.ok(codes(changed, file(e)).includes('warning:i18n_stale'));
  const d = buildLangData(changed).en!;
  assert.equal(d.manifest.stale.length, 1);
  assert.deepEqual(d.courses, {});
  assert.equal(d.manifest.coverage.exercises.translated, 0);
});

test('перевод можно проверять, только если оригинал проверен; уровни различаются', () => {
  const s = mk();
  const verified = entry(s, { review: { status: 'verified', level: 'editorial', reviewer: 'я', reviewed_at: '2026-12-02' } });
  assert.ok(codes(s, file(verified)).includes('error:i18n_verified_over_draft'));
  const orig = mk({ review: { status: 'verified', level: 'editorial', reviewer: 'я', reviewed_at: '2026-12-02' }, source_refs: [] });
  const ok = entry(orig, { review: { status: 'verified', level: 'editorial', reviewer: 'я', reviewed_at: '2026-12-02' } });
  assert.deepEqual(validateTranslations(orig, [file(ok)]), []);
  const noLevel = entry(orig, { review: { status: 'verified', reviewer: 'я', reviewed_at: '2026-12-02' } });
  assert.ok(codes(orig, file(noLevel)).includes('error:i18n_no_level'));
  const expertOverEditorial = entry(orig, { review: { status: 'verified', level: 'expert', reviewer: 'я', reviewed_at: '2026-12-02' } });
  assert.ok(codes(orig, file(expertOverEditorial)).includes('warning:i18n_expert_over_editorial'));
});

test('состояние перевода не зависит от состояния оригинала в показе', () => {
  const s = mk({ review: { status: 'verified', level: 'editorial', reviewer: 'я', reviewed_at: '2026-12-02' } });
  const te = entry(s);
  s.courses = [{ id: 'crs:c', title: 'К', level: 'beginner', sources: [], review: { status: 'draft' }, units: [{ id: 'unit:u', title: 'Р', lessons: [{ id: 'lsn:l', title: 'У', exercise_ids: ['ex:t1'] }] }] }];
  s.translations = [{ path: 'x', file: file(te) }];
  const d = buildLangData(s).en!;
  assert.equal(d.courses.c.exercises['ex:t1'].status, 'draft');
});

test('перевод упражнения sort: проверка формы категорий/карточек и сборка наложения', () => {
  const sortEx: SortExercise = {
    id: 'ex:sort-i18n',
    legacy_ids: [],
    type: 'sort',
    prompt: 'Распределите карточки.',
    categories: [
      { id: 'savanna', label: 'Саванный слон' },
      { id: 'asian', label: 'Азиатский слон' },
    ],
    cards: [
      { id: 'c1', text: 'Крупные уши', category_id: 'savanna', feedback: 'Признак саванного.', image: { file: 'img/a.webp', alt: 'Уши' } },
      { id: 'c2', text: 'Два бугра на голове', category_id: 'asian', feedback: 'Признак азиатского.' },
    ],
    source_refs: [],
    review: { status: 'draft' },
    origin: { kind: 'topic-file', ref: 'x' },
  };
  const s: ContentSet = {
    sources: [],
    idMap: [],
    courses: [{ id: 'crs:c', title: 'К', level: 'beginner', sources: [], review: { status: 'draft' }, units: [{ id: 'unit:u', title: 'Р', lessons: [{ id: 'lsn:l', title: 'У', exercise_ids: ['ex:sort-i18n'] }] }] }],
    banks: [{ path: 'bank/a.json', file: { schema: 'slonolingo.content/1', exercises: [sortEx], terms: [] } }],
  };
  const validTr: TranslationEntry = {
    id: 'ex:sort-i18n',
    src_hash: hashText(sourceText(sortEx)),
    review: { status: 'draft' },
    text: {
      kind: 'sort',
      prompt: 'Sort the cards.',
      categories: [
        { id: 'savanna', label: 'Savanna elephant' },
        { id: 'asian', label: 'Asian elephant' },
      ],
      cards: [
        { id: 'c1', text: 'Large ears', feedback: 'Savanna trait.', image_alt: 'Ears' },
        { id: 'c2', text: 'Twin domes on head', feedback: 'Asian trait.' },
      ],
    },
  };
  assert.deepEqual(validateTranslations(s, [file(validTr)]), []);
  s.translations = [{ path: 'x', file: file(validTr) }];
  const langData = buildLangData(s).en!;
  assert.equal(langData.courses.c.exercises['ex:sort-i18n'].status, 'draft');

  // Ошибки формы: неверный id категории и пустой alt для карточки с картинкой
  const badTr: TranslationEntry = {
    ...validTr,
    text: {
      kind: 'sort',
      prompt: 'Sort the cards.',
      categories: [
        { id: 'wrong', label: 'Savanna elephant' },
        { id: 'asian', label: 'Asian elephant' },
      ],
      cards: [
        { id: 'c1', text: 'Large ears', feedback: 'Savanna trait.' },
        { id: 'c2', text: 'Twin domes on head', feedback: '' },
      ],
    },
  };
  const badCodes = codes(s, file(badTr));
  assert.ok(badCodes.includes('error:i18n_sort_category_id'));
  assert.ok(badCodes.includes('error:i18n_empty'));
});

// ── английский перевод курсов ──
const real = loadContent();
const en = (real.translations ?? []).filter((t) => t.file.lang === 'en').flatMap((t) => t.file.entries);

test('английский перевод: без ошибок, свежий, не объявлен проверенным', () => {
  assert.deepEqual(validateTranslations(real, (real.translations ?? []).map((t) => t.file)).filter((x) => x.severity === 'error'), []);
  const d = buildLangData(real).en!;
  assert.equal(d.manifest.stale.length, 0, 'перевод устарел');
  assert.ok(en.length >= 30);
  const exEntries = en.filter((e) => e.id.startsWith('ex:'));
  assert.ok(en.every((e) => e.review.status === 'draft'), 'перевод не должен быть объявлен проверенным');
  assert.equal(d.manifest.coverage.exercises.translated, exEntries.length);
  assert.equal(d.manifest.coverage.terms.translated, en.filter((e) => e.id.startsWith('tm:')).length);
  assert.equal(d.manifest.coverage.exercises.editorial + d.manifest.coverage.exercises.expert, 0);
});

test('перевод пилота не меняет ответы: верный вариант на том же месте, число вариантов то же', () => {
  const byId = new Map(allExercises(real).map((e) => [e.id, e]));
  for (const e of en.filter((x) => x.text.kind === 'choice')) {
    const o = byId.get(e.id) as SingleChoice;
    const t = e.text as Extract<TranslationEntry['text'], { kind: 'choice' }>;
    assert.equal(t.options.length, o.options.length, e.id);
    assert.equal(t.option_notes?.[o.correct_index] ?? null, null, `${e.id}: у верного варианта не должно быть разбора`);
  }
});

test('научные названия и числа не искажены переводом', () => {
  const t = en.find((e) => e.id === 'ex:who-1-species-03')!.text as Extract<TranslationEntry['text'], { kind: 'choice' }>;
  assert.ok(t.options.some((o) => /2\.6–5\.6/.test(o)));
  const cards = (en.find((e) => e.id === 'lsn:slon-7-4')!.text as Extract<TranslationEntry['text'], { kind: 'lesson' }>).cards!;
  assert.ok(cards[2].body.includes('2.6–5.6'));
});

test('числа в вариантах стоят на тех же местах, что в оригинале (ловит перестановку вариантов)', () => {
  const extractRawNums = (s: string, lang: 'ru' | 'en'): string[] => {
    let t = s
      .replace(/(\d),(\d+)-(?=[a-z])/gi, '$1 $2-') // IUPAC locants like 1,5-dimethyl
      .replace(/(\d) (?=\d{3}(?!\d))/g, '$1'); // grouped thousands with spaces (150 000)
    if (lang === 'en') {
      t = t
        .replace(/\(\s*\d+(?:\.\d+)?\s*(?:ft|in|lb|mi)\s*\)/gi, '')
        .replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi, (_, h, m, ap) => {
          let hr = Number(h) % 12;
          if (ap.toLowerCase() === 'pm') hr += 12;
          return `${hr}:${m ?? '00'}`;
        })
        .replace(/(\d),(?=\d{3}(?!\d))/g, '$1') // EN thousands comma (150,000)
        .replace(/(\d+)[- ]?kbp\b/gi, (_, n) => String(Number(n) * 1000))
        .replace(/(\d+(?:\.\d+)?)\s+thousand\b/gi, (_, n) => String(Number(n) * 1000));
    } else {
      t = t
        .replace(/(\d+)\s*(?:тыс(?:\.|(?=\s|$))|тысяч(?![\p{L}\d]))/giu, (_, n) => String(Number(n) * 1000))
        .replace(/(\d),(\d)/g, '$1.$2');
    }
    t = t.replace(/\b(?:M3|C4)\b/g, '').replace(/\b0?(\d{1,2}):00\b/g, '$1');
    return (t.match(/\d+(?:\.\d+)?/g) ?? []).map((x) => String(Number(x)));
  };

  const ruExtrasToEn: Record<string, RegExp> = {
    '2': /\b(?:two|twice|two-?fold|double|pair|both|24\s*months)\b/i,
    '3': /\b(?:three|three-?fold)\b/i,
    '4': /\b(?:four|four-?fold)\b/i,
    '5': /\b(?:five|five-?year)\b/i,
    '6': /\bsix\b/i,
    '10': /\b(?:ten|ten-?fold)\b/i,
    '12': /\btwelve\b/i,
    '24': /\b(?:two\s*years|day)\b/i,
  };
  const enExtrasToRu: Record<string, RegExp> = {
    '1': /один|перв/iu,
    '2': /два|две|дву|вдвое|втор|2\.5/iu,
    '3': /три|трёх|трех|втрое/iu,
    '4': /четыр|четвёр|\bIV\b/iu,
    '5': /пят/iu,
    '10': /десят/iu,
    '12': /двенадцат/iu,
    '20': /\bXX\b/i,
    '21': /\bXXI\b/i,
    '24': /суток|сутки|круглосут|двадцать\s*четыр|2\s*лет|2\s*года/iu,
    '50': /половин/iu,
    '100': /(?<![\p{L}\d])(?:сто|ста)(?![\p{L}\d])|(?<![\p{L}\d])все(?![\p{L}\d])|полностью/iu,
    '1500': /\bXVI\b/i,
    '1800': /\bXIX\b/i,
    '3000': /тр[её]х\s+тысяч/iu,
  };

  const optionsConsistent = (ru: string, enStr: string) => {
    const a = extractRawNums(ru, 'ru');
    const b = extractRawNums(enStr, 'en');
    const bCopy = [...b];
    const leftRu: string[] = [];
    for (const x of a) {
      const idx = bCopy.indexOf(x);
      if (idx !== -1) bCopy.splice(idx, 1);
      else leftRu.push(x);
    }
    const remRu = leftRu.filter((x) => !ruExtrasToEn[x]?.test(enStr));
    const remEn = bCopy.filter((x) => !enExtrasToRu[x]?.test(ru));
    return remRu.length === 0 && remEn.length === 0;
  };

  const byId = new Map(allExercises(real).map((e) => [e.id, e]));
  let checked = 0;
  for (const e of en.filter((x) => x.text.kind === 'choice')) {
    const o = byId.get(e.id) as SingleChoice;
    const t = e.text as Extract<TranslationEntry['text'], { kind: 'choice' }>;
    o.options.forEach((opt, i) => {
      assert.ok(optionsConsistent(opt, t.options[i]), `${e.id}: числа в варианте ${i + 1} не совпадают с оригиналом`);
      checked++;
    });
    const ruExpNums = extractRawNums(o.explanation, 'ru');
    const enExpNums = extractRawNums(t.explanation, 'en');
    if (ruExpNums.length > 0 && enExpNums.length > 0) {
      const overlap = ruExpNums.some((n) => enExpNums.includes(n)) || enExpNums.some((n) => enExtrasToRu[n]?.test(o.explanation));
      assert.ok(overlap, `${e.id}: ключевые числа в объяснении расходятся с оригиналом`);
    }
  }
  assert.ok(checked >= 100);
});

test('покрытие английского: «Слоноведение» переведено, у всех курсов переведены названия курса и разделов', () => {
  const d = buildLangData(real).en!;
  assert.ok(d.manifest.coverage.exercises.translated >= 45);
  assert.ok(d.manifest.coverage.lessons.translated >= 8);
  // Названия курсов и разделов переведены у всех курсов; содержимое уроков переводится по модулям.
  assert.equal(d.manifest.coverage.courses.translated, real.courses.length);
  assert.ok(d.manifest.overlays.includes('slonovedenie'));
  assert.equal(d.manifest.overlays.length, real.courses.length);
  const unitTr = Object.values(d.courses).reduce((a, o) => a + Object.keys(o.units).length, 0);
  assert.equal(unitTr, real.courses.reduce((a, c) => a + c.units.length, 0), 'у каждого раздела есть английское название');
});

test('подписи всех 15 гравюр/этологических иллюстраций переведены на английский и не содержат кириллицы', () => {
  const d = buildLangData(real).en!;
  const engravingRe = /^img\/(?:atlas|keepers|practice)\//;
  let totalEngravings = 0;
  for (const c of real.courses) {
    const slug = c.id.replace(/^crs:/, '');
    const ov = d.courses[slug];
    for (const u of c.units) {
      for (const l of u.lessons) {
        (l.intro_cards ?? []).forEach((card, ci) => {
          const imgs = card.images ?? [];
          if (!imgs.some((img) => engravingRe.test(img.file))) return;
          const locCard = ov?.lessons[l.id]?.text.cards?.[ci];
          assert.ok(locCard?.image_captions, `${l.id} card[${ci}]: нет image_captions в EN`);
          assert.equal(locCard.image_captions.length, imgs.length, `${l.id} card[${ci}]: число подписей не совпадает`);
          locCard.image_captions.forEach((cap, ii) => {
            assert.ok(cap.trim().length > 0, `${l.id} card[${ci}].image_captions[${ii}]: пустая подпись`);
            assert.doesNotMatch(cap, /[А-Яа-яЁё]/, `${l.id} card[${ci}].image_captions[${ii}]: кириллица в EN-подписи`);
            totalEngravings++;
          });
        });
      }
    }
  }
  assert.equal(totalEngravings, 15);
});

