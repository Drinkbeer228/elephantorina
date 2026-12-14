/** Чистые расчёты для интерактивной шапки и навигатора разделов. */
import type { ManifestCourse, SiteUnit } from '../content-model/siteData';
import type { Progress } from './store';

export interface CountProgress {
  done: number;
  total: number;
  pct: number;
}

export const COURSE_COLORS = [
  '#2bb673',
  '#1d9bf0',
  '#a259e6',
  '#00a896',
  '#ea7a1a',
  '#e85d99',
  '#5c7cfa',
  '#e55b48',
  '#86961a',
] as const;

export function courseColor(index: number): string {
  const safe = Number.isFinite(index) ? Math.abs(Math.trunc(index)) : 0;
  return COURSE_COLORS[safe % COURSE_COLORS.length]!;
}

export function unitColor(courseIdx: number, unitIndex: number): string {
  return courseColor(Math.max(0, courseIdx) + unitIndex);
}

export function courseProgress(course: Pick<ManifestCourse, 'lessons' | 'lesson_ids'>, progress: Progress): CountProgress {
  const total = course.lessons || course.lesson_ids.length;
  if (total <= 0) return { done: 0, total: 0, pct: 0 };
  const done = course.lesson_ids.filter((id) => !!progress.lessons[id]?.done).length;
  const clamped = Math.min(done, total);
  return { done: clamped, total, pct: Math.round((clamped / total) * 100) };
}

export function unitProgress(
  unit: Pick<SiteUnit, 'lessons'>,
  progress: Progress,
  openLessons?: ReadonlySet<string>,
): CountProgress & { unlocked: boolean; completed: boolean } {
  const total = unit.lessons.length;
  const done = unit.lessons.filter((l) => !!progress.lessons[l.id]?.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const unlocked = openLessons ? unit.lessons.some((l) => openLessons.has(l.id)) : done > 0;
  return {
    done,
    total,
    pct,
    unlocked,
    completed: total > 0 && done >= total,
  };
}

/** Открытые модули: первый, те, где уже есть пройденные уроки, и следующий за пройденным целиком. */
export function openCourses(courses: Pick<ManifestCourse, 'slug' | 'lessons' | 'lesson_ids'>[], progress: Progress): Set<string> {
  const open = new Set<string>();
  let prevDone = true;
  for (const c of courses) {
    const { done, total } = courseProgress(c, progress);
    if (prevDone || done > 0) open.add(c.slug);
    prevDone = done >= total;
  }
  return open;
}
