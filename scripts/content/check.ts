/**
 * Проверка папки content/ и краткий отчёт.
 *   npx tsx scripts/content/check.ts [--strict] [--json]
 * Код выхода 1 — если есть ошибки (`error`). С `--strict` предупреждения тоже ошибки (для проверенного содержимого).
 */
import { allExercises, allTerms, isVerified, summarize, validateContent } from '../../src/content-model/validate';
import { longestShare } from '../../src/content-model/quality';
import { loadContent } from './lib';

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
console.log(`ошибок ${errors.length}, предупреждений ${warnings.length}`);
if (process.argv.includes('--json')) console.log(JSON.stringify(summarize(findings), null, 2));
else for (const [k, v] of Object.entries(summarize(findings)).sort()) console.log(`  ${k}: ${v}`);
for (const e of errors.slice(0, 20)) console.log(`ОШИБКА ${e.where}: ${e.message}`);
process.exit(errors.length || (process.argv.includes('--strict') && warnings.length) ? 1 : 0);
