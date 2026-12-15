/**
 * Проверка папки content/ и краткий отчёт.
 *   npx tsx scripts/content/check.ts [--strict] [--json]
 * Код выхода 1 — если есть ошибки (`error`). С `--strict` предупреждения тоже ошибки (для проверенного содержимого).
 */
import { allExercises, allTerms, isVerified, summarize, validateContent } from '../../src/content-model/validate';
import { longestShare } from '../../src/content-model/quality';
import { validateTranslations } from '../../src/content-model/i18n';
import { buildLangData } from '../../src/content-model/siteData';
import { loadContent } from './lib';
import { checkAliases } from './aliases-check';

const set = loadContent();
const findings = validateContent(set);
const errors = findings.filter((x) => x.severity === 'error');
const warnings = findings.filter((x) => x.severity === 'warning');
const ex = allExercises(set);
const tm = allTerms(set);
const draft = [...ex, ...tm].filter((x) => !isVerified(x)).length;
const noSrc = [...ex, ...tm].filter((x) => x.source_refs.length === 0).length;
const ls = longestShare(ex);
console.log(`источников ${set.sources.length}; упражнений ${ex.length}; терминов ${tm.length}; курсов ${set.courses.length}; прежних id в таблице ${set.idMap.length}`);
console.log(`проверено (verified) ${ex.length + tm.length - draft}, черновиков ${draft}, без источника ${noSrc}`);
console.log(`правильный вариант строго самый длинный: ${(ls.share * 100).toFixed(0)}% из ${ls.n}`);
const untaught = findings.filter((x) => x.code === 'exercise_not_taught');
console.log(`в тест идёт заданий, подтверждённых карточками урока: ${set.courses.flatMap((c) => c.units.flatMap((u) => u.lessons)).reduce((a, l) => a + Object.keys(l.exercise_support ?? {}).length, 0)}; не идёт (нет подтверждения в карточках): ${untaught.length}`);
const al = checkAliases(set, true);
console.log(`карта id: ${al.errors.length ? `ошибок ${al.errors.length}` : 'в порядке'}${al.note ? ` (${al.note})` : ''}`);
for (const e of al.errors) console.log(`ОШИБКА ${e}`);
console.log(`ошибок ${errors.length}, предупреждений ${warnings.length}`);
const tf = validateTranslations(set, (set.translations ?? []).map((t) => t.file));
for (const [lang, d] of Object.entries(buildLangData(set))) {
  const c = d!.manifest.coverage;
  console.log(`перевод ${lang}: упражнений ${c.exercises.translated}/${c.exercises.total} (сверено ${c.exercises.editorial}, экспертом ${c.exercises.expert}); терминов ${c.terms.translated}/${c.terms.total}; уроков ${c.lessons.translated}/${c.lessons.total}; устаревших ${d!.manifest.stale.length}`);
}
for (const x of tf) console.log(`${x.severity === 'error' ? 'ОШИБКА' : 'предупреждение'} перевод ${x.where}: ${x.message}`);
if (process.argv.includes('--json')) console.log(JSON.stringify(summarize(findings), null, 2));
else for (const [k, v] of Object.entries(summarize(findings)).sort()) console.log(`  ${k}: ${v}`);
for (const e of errors.slice(0, 20)) console.log(`ОШИБКА ${e.where}: ${e.message}`);
process.exit(errors.length || al.errors.length || tf.some((x) => x.severity === 'error') || (process.argv.includes('--strict') && warnings.length) ? 1 : 0);
