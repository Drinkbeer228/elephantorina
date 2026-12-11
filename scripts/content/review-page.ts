/**
 * Собирает страницу просмотра курса «Слоноведение»: content/review-slonovedenie.html
 *   npx tsx scripts/content/review-page.ts
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderReviewPage } from '../../src/content-model/reviewPage';
import { CONTENT, loadContent } from './lib';

const html = renderReviewPage(loadContent(), 'crs:slonovedenie');
writeFileSync(join(CONTENT, 'review-slonovedenie.html'), html);
console.log(`content/review-slonovedenie.html: ${(html.length / 1024).toFixed(0)} КБ`);
