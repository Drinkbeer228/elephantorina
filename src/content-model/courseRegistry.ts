/**
 * Единый реестр курсов и биомов (`content/course-registry.json`).
 * Позволяет подключать новые курсы и выбирать шаблон биома без правки React-компонентов.
 */
import type { Course } from './types';

export const COURSE_REGISTRY_SCHEMA = 'slonolingo.course-registry/1';
export type BiomeTemplate = 'savanna' | 'jungle';
export type CourseStage = 'published' | 'published_lessons' | 'deepening_draft' | 'custom_draft';

export interface CourseRegistryEntry {
  id: string;
  slug: string;
  title: string;
  discipline?: string;
  level: Course['level'];
  order: number;
  biome: BiomeTemplate;
  stage: CourseStage;
  course_file: string;
  bank_file: string;
  i18n_en_file: string;
  img_dir: string;
  allow_ingest?: boolean;
}

export interface CourseRegistryFile {
  schema: typeof COURSE_REGISTRY_SCHEMA;
  biome_templates: Record<BiomeTemplate, { title: string; description: string }>;
  courses: CourseRegistryEntry[];
}

export function defaultCourseFiles(courseId: string): {
  slug: string;
  course_file: string;
  bank_file: string;
  i18n_en_file: string;
  img_dir: string;
} {
  const slug = courseId.replace(/^crs:/, '');
  return {
    slug,
    course_file: slug === 'slonovedenie' ? 'courses.json' : `courses/${slug}.json`,
    bank_file: `bank/${slug}/_curated.json`,
    i18n_en_file: `i18n/en/${slug}.json`,
    img_dir: `img/${slug}`,
  };
}

export function findRegistryCourse(
  registry: CourseRegistryFile | undefined,
  courseIdOrSlug: string | undefined,
): CourseRegistryEntry | undefined {
  if (!registry || !courseIdOrSlug) return undefined;
  const normalized = courseIdOrSlug.startsWith('crs:') ? courseIdOrSlug : `crs:${courseIdOrSlug}`;
  const slug = courseIdOrSlug.replace(/^crs:/, '');
  return registry.courses.find((c) => c.id === normalized || c.slug === slug);
}

export function resolveRegistryBiome(
  registry: CourseRegistryFile | undefined,
  courseIdOrSlug: string | undefined,
): BiomeTemplate | undefined {
  return findRegistryCourse(registry, courseIdOrSlug)?.biome;
}

export function resolveCourseOrder(
  registry: CourseRegistryFile | undefined,
  courseIdOrSlug: string,
): number {
  const hit = findRegistryCourse(registry, courseIdOrSlug);
  if (hit) return hit.order;
  const slug = courseIdOrSlug.replace(/^crs:/, '');
  if (slug === 'slonovedenie') return 0;
  if (slug === 'unassigned') return 99;
  return 50;
}
