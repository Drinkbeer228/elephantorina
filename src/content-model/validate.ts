/**
 * Проверка набора содержимого: форма данных, уникальность id, ссылки, правила статусов, таблица соответствий.
 * Не читает диск: набор приходит готовым (`ContentSet`), чтобы проверка работала и в тестах, и в сборке.
 */
import { checkExercise, checkLongestShare, checkPositionBalance, type Issue } from './quality';
import { checkSupport } from './taught';
import { SCHEMA_VERSION, type BankFile, type ContentSet, type Exercise, type Term } from './types';

export interface Finding extends Issue {
  /** id или путь, к чему относится замечание. */
  where: string;
}

const ID_RE = /^(src|ex|tm|crs|unit|lsn):[A-Za-z0-9._:/#-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const KEYS = {
  source: ['id', 'kind', 'title', 'authors', 'year', 'doi', 'isbn', 'url', 'rights', 'library_book_id', 'bibliography_status', 'discipline', 'citation', 'checked_via', 'checked_at'],
  base: ['id', 'legacy_ids', 'source_refs', 'concept_ids', 'replaces', 'review', 'origin'],
  choice: ['type', 'prompt', 'options', 'correct_index', 'explanation', 'option_notes'],
  case: ['type', 'title', 'subject', 'situation', 'options'],
  sort: ['type', 'prompt', 'categories', 'cards', 'explanation'],
  sortCategory: ['id', 'label'],
  sortCard: ['id', 'text', 'category_id', 'feedback', 'image', 'image_brief'],
  sortImage: ['file', 'alt'],
  term: ['term', 'definition'],
  ref: ['source_id', 'section', 'anchor', 'citation_text', 'basis', 'evidence_note', 'verified'],
  review: ['status', 'level', 'reviewer', 'reviewed_at', 'notes'],
  course: ['id', 'title', 'subtitle', 'discipline', 'level', 'order', 'theme', 'sources', 'units', 'review'],
  unit: ['id', 'title', 'library_book_id', 'source_ids', 'lessons'],
  lesson: ['id', 'title', 'auto_title', 'review', 'origin', 'legacy_lesson_ids', 'intro_cards', 'source_ids', 'exercise_ids', 'exercise_support', 'interleave', 'term_ids'],
  introCard: ['heading', 'body', 'images', 'image_brief', 'legacy_id'],
  taughtRef: ['card', 'quote', 'card_id'],
  bank: ['schema', 'source_id', 'exercises', 'terms'],
};

const f = (severity: Finding['severity'], code: string, where: string, message: string): Finding => ({ severity, code, where, message });

function unknownKeys(obj: object, allowed: string[], where: string, out: Finding[]): void {
  for (const k of Object.keys(obj)) {
    if (!allowed.includes(k)) out.push(f('error', 'unknown_key', where, `лишнее поле «${k}» (доступы и условия открытия в содержимом не хранятся)`));
  }
}

export function allExercises(set: ContentSet): Exercise[] {
  return set.banks.flatMap((b) => b.file.exercises);
}
export function allTerms(set: ContentSet): Term[] {
  return set.banks.flatMap((b) => b.file.terms);
}

export function isVerified(item: { review: { status: string } }): boolean {
  return item.review.status === 'verified';
}

export function validateContent(set: ContentSet): Finding[] {
  const out: Finding[] = [];
  const sourceIds = new Set<string>();
  const sourceById = new Map(set.sources.map((x) => [x.id, x]));
  const ids = new Map<string, string>();
  const claim = (id: string, where: string) => {
    if (!ID_RE.test(id)) out.push(f('error', 'id_format', where, `id «${id}» не подходит под схему`));
    const prev = ids.get(id);
    if (prev) out.push(f('error', 'id_duplicate', where, `id «${id}» уже занят (${prev})`));
    ids.set(id, where);
  };

  for (const s of set.sources) {
    claim(s.id, `source ${s.id}`);
    sourceIds.add(s.id);
    unknownKeys(s, KEYS.source, `source ${s.id}`, out);
    if (!s.title?.trim()) out.push(f('error', 'source_title', s.id, 'у источника нет названия'));
    if (!s.id.startsWith('src:')) out.push(f('error', 'id_prefix', s.id, 'id источника должен начинаться с «src:»'));
    if (s.bibliography_status === 'verified') {
      if (!s.doi && !s.isbn && !s.url) out.push(f('error', 'source_verified_no_locator', s.id, 'проверенный источник без DOI, ISBN или адреса'));
      if (!s.checked_via || !s.checked_at || !DATE_RE.test(s.checked_at)) out.push(f('error', 'source_verified_no_check', s.id, 'не указано, чем и когда проверены выходные данные'));
      if (!s.citation) out.push(f('error', 'source_verified_no_citation', s.id, 'нет записи для списка литературы'));
    }
  }

  const legacySeen = new Map<string, string>();
  const checkBase = (item: Exercise | Term, prefix: string, where: string, fileSource?: string) => {
    claim(item.id, where);
    if (!item.id.startsWith(prefix)) out.push(f('error', 'id_prefix', where, `id должен начинаться с «${prefix}»`));
    const extraKeys = 'type' in item
      ? (item.type === 'single_choice' ? KEYS.choice : item.type === 'case_decision' ? KEYS.case : KEYS.sort)
      : KEYS.term;
    unknownKeys(item, [...KEYS.base, ...extraKeys], where, out);
    if ('type' in item && item.type === 'sort') {
      for (const c of item.categories ?? []) unknownKeys(c, KEYS.sortCategory, `${where}/category:${c.id}`, out);
      for (const card of item.cards ?? []) {
        unknownKeys(card, KEYS.sortCard, `${where}/card:${card.id}`, out);
        if (card.image) unknownKeys(card.image, KEYS.sortImage, `${where}/card:${card.id}/image`, out);
      }
    }
    if (!Array.isArray(item.legacy_ids)) out.push(f('error', 'legacy_ids', where, 'нет списка прежних id'));
    for (const l of item.legacy_ids ?? []) {
      const p = legacySeen.get(l);
      if (p) out.push(f('error', 'legacy_duplicate', where, `прежний id «${l}» уже у ${p}`));
      legacySeen.set(l, item.id);
    }
    unknownKeys(item.review ?? {}, KEYS.review, where, out);
    if (!item.review || (item.review.status !== 'draft' && item.review.status !== 'verified')) {
      out.push(f('error', 'review_status', where, 'статус проверки — draft или verified'));
      return;
    }
    for (const r of item.source_refs ?? []) {
      unknownKeys(r, KEYS.ref, where, out);
      if (!sourceIds.has(r.source_id)) out.push(f('error', 'source_missing', where, `источника «${r.source_id}» нет в sources.json`));
    }
    if (fileSource && !(item.source_refs ?? []).some((r) => r.source_id === fileSource)) {
      out.push(f('warning', 'source_not_file_source', where, 'в ссылках нет источника файла'));
    }
    if (isVerified(item)) {
      if (item.review.level !== 'editorial' && item.review.level !== 'expert') out.push(f('error', 'verified_no_level', where, 'verified без уровня проверки (editorial или expert)'));
      if (item.review.level === 'expert' && !item.review.notes?.trim()) out.push(f('error', 'expert_no_notes', where, 'экспертная проверка без заметок рецензента'));
      if (!item.review.reviewer?.trim()) out.push(f('error', 'verified_no_reviewer', where, 'verified без указания, кто проверил'));
      if (!item.review.reviewed_at || !DATE_RE.test(item.review.reviewed_at)) out.push(f('error', 'verified_no_date', where, 'verified без даты проверки (ГГГГ-ММ-ДД)'));
      const checked = (item.source_refs ?? []).filter((r) => r.verified);
      if (checked.length === 0) out.push(f('error', 'verified_no_source', where, 'verified без сверенной ссылки на источник (verified: true)'));
      for (const r of checked) {
        if (!r.evidence_note?.trim() || !r.basis) out.push(f('error', 'verified_no_evidence', where, 'сверенная ссылка без пометки «на чём сверено» и «что подтверждено»'));
        if (sourceById.get(r.source_id)?.bibliography_status !== 'verified') out.push(f('error', 'verified_source_unverified', where, `источник «${r.source_id}» сам не проверен`));
      }
    }
  };

  for (const { path, file } of set.banks) {
    const w = `bank ${path}`;
    unknownKeys(file as BankFile, KEYS.bank, w, out);
    if (file.schema !== SCHEMA_VERSION) out.push(f('error', 'schema_version', w, `схема «${file.schema}», ожидалась «${SCHEMA_VERSION}»`));
    if (file.source_id && !sourceIds.has(file.source_id)) out.push(f('error', 'source_missing', w, `источника «${file.source_id}» нет`));
    for (const e of file.exercises) {
      const ew = `${path}#${e.id}`;
      checkBase(e, 'ex:', ew, file.source_id);
      const issues = checkExercise(e);
      for (const i of issues) {
        // Для черновика ошибки качества — отчёт (предупреждение); для verified — ошибка.
        const sev = i.severity === 'error' && !isVerified(e) ? 'warning' : i.severity;
        out.push(f(sev, i.code, ew, i.message));
      }
    }
    for (const t of file.terms) {
      const tw = `${path}#${t.id}`;
      checkBase(t, 'tm:', tw, file.source_id);
      if (!t.term?.trim() || !t.definition?.trim()) out.push(f(isVerified(t) ? 'error' : 'warning', 'term_empty', tw, 'пустой термин или определение'));
    }
  }

  // Набор проверенных заданий в целом: нет ли подсказки длиной.
  for (const i of [...checkLongestShare(allExercises(set).filter(isVerified)), ...checkPositionBalance(allExercises(set).filter(isVerified))]) out.push(f(i.severity, i.code, 'verified set', i.message));

  // Курсы: ссылки на упражнения/термины/источники, проверенный курс — только из проверенных заданий.
  const exById = new Map(allExercises(set).map((e) => [e.id, e]));
  const tmById = new Map(allTerms(set).map((t) => [t.id, t]));
  for (const c of set.courses) {
    const cw = `course ${c.id}`;
    claim(c.id, cw);
    unknownKeys(c, KEYS.course, cw, out);
    for (const s of c.sources) if (!sourceIds.has(s.source_id)) out.push(f('error', 'source_missing', cw, `источника «${s.source_id}» нет`));
    for (const u of c.units) {
      const uw = `${cw}/${u.id}`;
      claim(u.id, uw);
      unknownKeys(u, KEYS.unit, uw, out);
      if (u.source_ids !== undefined && !Array.isArray(u.source_ids)) {
        out.push(f('error', 'unit_source_ids', uw, 'поле source_ids раздела должно быть массивом'));
      }
      for (const sid of Array.isArray(u.source_ids) ? u.source_ids : []) {
        if (!sourceIds.has(sid)) out.push(f('error', 'source_missing', uw, `источника «${sid}» нет в sources.json`));
      }
      for (const l of u.lessons) {
        const lw = `${cw}/${l.id}`;
        claim(l.id, lw);
        unknownKeys(l, KEYS.lesson, lw, out);
        const lessonStatus = (l.review ?? c.review).status;
        const isLessonOrigin = l.origin === 'notebooklm' || l.origin === 'legacy';
        const isLegacyObjOrigin =
          typeof l.origin === 'object' &&
          l.origin !== null &&
          !Array.isArray(l.origin) &&
          typeof (l.origin as { kind?: unknown }).kind === 'string' &&
          typeof (l.origin as { ref?: unknown }).ref === 'string';
        if (lessonStatus === 'verified') {
          if (l.origin === undefined) {
            out.push(f('error', 'lesson_origin_missing', lw, 'у опубликованного урока не указано поле origin ("notebooklm" или "legacy")'));
          } else if (!isLessonOrigin) {
            out.push(f('error', 'lesson_origin_invalid', lw, 'поле origin опубликованного урока должно быть "notebooklm" или "legacy"'));
          }
        } else if (l.origin !== undefined && !isLessonOrigin && !isLegacyObjOrigin) {
          out.push(f('error', 'lesson_origin_invalid', lw, 'поле origin урока должно быть "notebooklm" или "legacy"'));
        }
        if ((l.intro_cards?.length ?? 0) > 0 && !(l.source_ids?.length)) out.push(f(lessonStatus === 'verified' ? 'error' : 'warning', 'lesson_cards_no_source', lw, 'у вводных карточек не указаны источники'));
        for (const sid of l.source_ids ?? []) {
          if (!sourceIds.has(sid)) out.push(f('error', 'source_missing', lw, `источника «${sid}» нет`));
          else if (c.review.status === 'verified' && !c.sources.some((x) => x.source_id === sid)) out.push(f('error', 'lesson_source_not_in_course', lw, `источника «${sid}» нет в списке источников курса`));
        }
        for (const id of l.exercise_ids) {
          const e = exById.get(id);
          if (!e) out.push(f('error', 'exercise_missing', lw, `упражнения «${id}» нет`));
          else if (c.review.status === 'verified' && !isVerified(e)) out.push(f('error', 'verified_course_draft_item', lw, `проверенный курс содержит черновик «${id}»`));
        }
        for (const card of l.intro_cards ?? []) unknownKeys(card, KEYS.introCard, lw, out);
        for (const refs of Object.values(l.exercise_support ?? {})) {
          for (const ref of refs) unknownKeys(ref, KEYS.taughtRef, lw, out);
        }
        // Тест проверяет только то, чему учили в уроке (taught.ts): ошибочное подтверждение — ошибка, его отсутствие — отчёт.
        for (const p of checkSupport(l, exById)) out.push(f('error', p.code, lw, p.message));
        for (const id of l.exercise_ids) {
          if (!l.exercise_support?.[id]) out.push(f('warning', 'exercise_not_taught', lw, `«${id}» в тест не идёт: в карточках урока нет подтверждения ответа`));
        }
        for (const id of l.term_ids ?? []) {
          const t = tmById.get(id);
          if (!t) out.push(f('error', 'term_missing', lw, `термина «${id}» нет`));
          else if (c.review.status === 'verified' && !isVerified(t)) out.push(f('error', 'verified_course_draft_item', lw, `проверенный курс содержит черновик «${id}»`));
        }
      }
    }
  }

  // Замены: заменяемое задание существует и не является проверенным (проверенное заменять нельзя).
  const exAll = new Map(allExercises(set).map((e) => [e.id, e]));
  for (const e of [...exAll.values(), ...allTerms(set)]) {
    for (const r of e.replaces ?? []) {
      const old = exAll.get(r) ?? tmById.get(r);
      if (!old) out.push(f('error', 'replaces_missing', e.id, `заменяемого «${r}» нет`));
      else if (isVerified(old)) out.push(f('error', 'replaces_verified', e.id, `«${r}» уже проверено; заменять его нельзя`));
      else if (!isVerified(e) && !isVerified(old)) out.push(f('warning', 'replaces_by_draft', e.id, `«${r}» заменяется черновиком`));
    }
  }

  // Таблица соответствий старых id.
  const mapLegacy = new Map<string, string>();
  const deleted = new Set((set.aliases ?? []).filter((a) => a.type === 'delete').map((a) => a.from));
  for (const m of set.idMap) {
    if (mapLegacy.has(m.legacy_id)) out.push(f('error', 'idmap_duplicate', 'id-map', `прежний id «${m.legacy_id}» встречается дважды`));
    mapLegacy.set(m.legacy_id, m.new_id);
    if (m.kind !== 'term_question' && !ids.has(m.new_id) && !deleted.has(m.new_id)) out.push(f('error', 'idmap_dangling', 'id-map', `«${m.legacy_id}» → «${m.new_id}»: нового id нет в содержимом`));
  }
  for (const [legacy, id] of legacySeen) {
    if (mapLegacy.get(legacy) !== id) out.push(f('error', 'idmap_missing', 'id-map', `прежнего id «${legacy}» (→ ${id}) нет в таблице или он ведёт не туда`));
  }
  return out;
}

export function summarize(findings: Finding[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of findings) out[`${x.severity}:${x.code}`] = (out[`${x.severity}:${x.code}`] ?? 0) + 1;
  return out;
}
