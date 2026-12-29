import type { Manifest } from '../content-model/siteData';
import type { Key } from './i18n';

export const LIBRARY_DISCIPLINE_ORDER = [
  'taxonomy',
  'anatomy',
  'ethogram',
  'cognition',
  'ecology',
  'conservation',
  'culture',
  'paleontology',
  'genomics',
] as const;

export type LibraryDisciplineSlug = (typeof LIBRARY_DISCIPLINE_ORDER)[number];

export const LIBRARY_DISCIPLINE_KEYS: Readonly<Record<LibraryDisciplineSlug, Key>> = {
  taxonomy: 'lib.discipline.taxonomy',
  anatomy: 'lib.discipline.anatomy',
  ethogram: 'lib.discipline.ethogram',
  cognition: 'lib.discipline.cognition',
  ecology: 'lib.discipline.ecology',
  conservation: 'lib.discipline.conservation',
  culture: 'lib.discipline.culture',
  paleontology: 'lib.discipline.paleontology',
  genomics: 'lib.discipline.genomics',
};

export function resolveLibraryDisciplineKey(slug: string): Key | null {
  return slug in LIBRARY_DISCIPLINE_KEYS
    ? LIBRARY_DISCIPLINE_KEYS[slug as LibraryDisciplineSlug]
    : null;
}

export interface LibraryArticleItem {
  id: string;
  title: string;
  titleLang: 'ru' | 'en';
  sec: Manifest['legacyBooks'][string] | undefined;
  course: string;
}

export interface LibraryCourseGroup {
  slug: string;
  kind: 'course' | 'discipline';
  list: LibraryArticleItem[];
}

export interface LibraryGroupingResult {
  all: LibraryArticleItem[];
  groups: LibraryCourseGroup[];
  ungrouped: LibraryArticleItem[];
}

function compareArticles(a: LibraryArticleItem, b: LibraryArticleItem): number {
  const an = a.sec?.n ?? Number.MAX_SAFE_INTEGER;
  const bn = b.sec?.n ?? Number.MAX_SAFE_INTEGER;
  if (an !== bn) return an - bn;
  return a.title.localeCompare(b.title, 'ru') || a.id.localeCompare(b.id);
}

/**
 * Собирает все опубликованные статьи Библиотеки из `manifest.sources` без фильтрации по прогрессу или биому:
 * 1) сначала идут непустые активные курсы из `manifest.courses` (например, `veterinary`), пустые курсы (как `slonovedenie`) не показываются;
 * 2) следом идут остальные дисциплины (`taxonomy`, `anatomy`, `ethogram`, `cognition`, `ecology`, `conservation`, `culture`, `paleontology`, `genomics`
 *    и любые прочие префиксы), чтобы ни одна статья не терялась.
 */
export function groupLibraryArticles(
  manifest: Pick<Manifest, 'courses' | 'sources' | 'legacyBooks'>,
  enTitles: Readonly<Record<string, string>> = {},
): LibraryGroupingResult {
  const seenIds = new Set<string>();
  const all: LibraryArticleItem[] = [];

  for (const s of manifest.sources) {
    const id = s.library_book_id;
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    const sec = manifest.legacyBooks[id];
    const tr = enTitles[id];
    all.push({
      id,
      title: tr || s.title,
      titleLang: tr ? 'en' : 'ru',
      sec,
      course: sec?.course ?? id.split('/')[0]!,
    });
  }

  const courseGroups: LibraryCourseGroup[] = manifest.courses
    .map((c) => ({
      slug: c.slug,
      kind: 'course' as const,
      list: all.filter((a) => a.course === c.slug).sort(compareArticles),
    }))
    .filter((g) => g.list.length > 0);

  const groupedIds = new Set(courseGroups.flatMap((g) => g.list.map((a) => a.id)));
  const remaining = all.filter((a) => !groupedIds.has(a.id));

  const byDiscipline = new Map<string, LibraryArticleItem[]>();
  for (const item of remaining) {
    const bucket = byDiscipline.get(item.course);
    if (bucket) bucket.push(item);
    else byDiscipline.set(item.course, [item]);
  }

  const orderIndex = new Map<string, number>(
    LIBRARY_DISCIPLINE_ORDER.map((slug, idx) => [slug, idx]),
  );
  const disciplineSlugs = [...byDiscipline.keys()].sort((a, b) => {
    const ai = orderIndex.get(a);
    const bi = orderIndex.get(b);
    if (ai !== undefined && bi !== undefined) return ai - bi;
    if (ai !== undefined) return -1;
    if (bi !== undefined) return 1;
    return a.localeCompare(b);
  });

  const disciplineGroups: LibraryCourseGroup[] = disciplineSlugs.map((slug) => ({
    slug,
    kind: 'discipline' as const,
    list: byDiscipline.get(slug)!.sort(compareArticles),
  }));

  const groups = [...courseGroups, ...disciplineGroups];
  const finalGroupedIds = new Set(groups.flatMap((g) => g.list.map((a) => a.id)));
  const ungrouped = all.filter((a) => !finalGroupedIds.has(a.id));

  return { all, groups, ungrouped };
}
