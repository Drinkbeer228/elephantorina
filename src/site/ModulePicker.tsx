import { useEffect, useRef } from 'react';
import type { ManifestCourse } from '../content-model/siteData';
import { loadLangManifest, useAsync } from './data';
import { courseColor, courseProgress } from './header';
import { useT } from './i18n';
import { IconCheck } from './icons';
import { locCourseMeta } from './localize';
import { href } from './logic';
import { useProgress } from './state';

/** Полноэкранный список модулей (курсов): открывается с плашки под шапкой. */
export function ModulePicker({ courses, current, onClose }: { courses: ManifestCourse[]; current: string; onClose: () => void }) {
  const { t, lang } = useT();
  const p = useProgress();
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const curRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    curRef.current?.scrollIntoView({ block: 'center' });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onClose);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onClose);
      document.body.style.overflow = '';
      back?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className="modules" role="dialog" aria-modal="true" aria-label={t('modules.title')} onClick={(e) => e.stopPropagation()}>
      <div className="modules-head">
        <button ref={closeRef} type="button" className="modules-close" onClick={onClose} aria-label={t('modules.close')}>✕</button>
        <h2>{t('modules.title')}</h2>
      </div>
      <div className="modules-list">
        {courses.map((c, i) => {
          const loc = locCourseMeta(c, lm.state === 'ready' ? lm.value : null);
          const prog = courseProgress(c, p);
          const isCur = c.slug === current;
          return (
            <a
              key={c.id}
              ref={isCur ? curRef : undefined}
              href={href.course(c.slug)}
              className={`module-card${isCur ? ' cur' : ''}`}
              style={{ ['--cc' as string]: courseColor(i) }}
              aria-current={isCur ? 'true' : undefined}
              onClick={onClose}
            >
              <span className="module-top">
                <span className="module-n">{t('modules.n', { n: i + 1 })}</span>
                <span className="module-count tabnum">{t('header.courseProg', { done: prog.done, total: prog.total })}</span>
              </span>
              <span className="module-title" {...(lang !== 'ru' && !loc.translated ? { lang: 'ru' } : {})}>{loc.text.title}</span>
              <span className="module-track"><i style={{ width: `${prog.pct}%` }} /></span>
              <span className="module-go">
                {isCur ? <><IconCheck size={14} /> {t('modules.here')}</> : t('path.jumpHere')}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
