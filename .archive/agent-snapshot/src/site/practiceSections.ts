import type { SiteCourse, SiteUnit } from '../content-model/siteData';
import { unitColor } from './header';
import { unitSlug } from './logic';

export const PRACTICE_COURSE_SLUG = 'slonovedenie';

export interface PracticeSection {
  n: number;
  slug: string;
  unit: SiteUnit;
  color: string;
}

export function buildPracticeSections(course: Pick<SiteCourse, 'units'>, courseIdx: number): PracticeSection[] {
  return course.units.map((unit, i) => ({
    n: i + 1,
    slug: unitSlug(unit.id),
    unit,
    color: unitColor(courseIdx, i),
  }));
}

export function resolvePracticeSection(
  sections: readonly PracticeSection[],
  routeId: string | undefined,
): PracticeSection | null {
  if (!routeId) return null;
  const slug = unitSlug(routeId);
  return sections.find((s) => s.slug === slug) ?? null;
}

export function practiceSectionForLesson(
  sections: readonly PracticeSection[],
  lessonId: string,
): PracticeSection | null {
  return sections.find((s) => s.unit.lessons.some((l) => l.id === lessonId)) ?? null;
}
