/**
 * Собирает страницу просмотра пилотного курса: content/pilot/review.html
 *   npx tsx scripts/content/review-page.ts
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderReviewPage } from '../../src/content-model/reviewPage';
import { CONTENT, loadContent } from './lib';

const html = renderReviewPage(loadContent(), 'crs:who-is-the-elephant');
writeFileSync(join(CONTENT, 'pilot', 'review.html'), html);
console.log(`content/pilot/review.html: ${(html.length / 1024).toFixed(0)} КБ`);
