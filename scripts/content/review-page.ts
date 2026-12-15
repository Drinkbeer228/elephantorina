/**
 * Собирает HTML-страницу просмотра выбранного курса в `workshop/.cache/review-<slug>.html`.
 *   npm run content:review-page
 *   npm run content:review-page -- --course crs:veterinary
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderReviewPage } from '../../src/content-model/reviewPage';
import { ROOT, loadContent } from './lib';

const idx = process.argv.indexOf('--course');
const courseId = idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1]! : 'crs:slonovedenie';
const slug = courseId.replace(/^crs:/, '');
const outDir = join(ROOT, 'workshop', '.cache');
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `review-${slug}.html`);
const html = renderReviewPage(loadContent(), courseId);
writeFileSync(outPath, html);
console.log(`workshop/.cache/review-${slug}.html: ${(html.length / 1024).toFixed(0)} КБ`);
