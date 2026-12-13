import { useEffect, useMemo, useState } from 'react';
import type { PracticeMaterial, PracticeMaterialKind } from '../content-model/practiceTypes';
import { useT, type Key } from './i18n';
import { href } from './logic';
import {
  PRACTICE_FILTERS,
  buildPracticeCatalog,
  filterPracticeDirections,
  resolvePracticeFilter,
  type PracticeDirectionEntry,
  type PracticeFilter,
} from './practiceCatalog';
import { playTap } from './sound';
import { Page, StatusBadge } from './ui';

const KIND_KEYS: Record<PracticeMaterialKind, Key> = {
  case: 'practice.kind.case',
  study: 'practice.kind.study',
  story: 'practice.kind.story',
  guide: 'practice.kind.guide',
};

const FILTER_LABEL_KEYS: Record<PracticeFilter, Key> = {
  all: 'practice.filter.all',
  'human-elephant': 'practice.dir.humanElephant',
  'behavior-situations': 'practice.dir.behaviorSituations',
  'research-experiments': 'practice.dir.researchExperiments',
  'elephant-stories': 'practice.dir.elephantStories',
};

export function Practice({ id }: { id?: string }) {
  const { t, tp } = useT();
  const [filter, setFilter] = useState<PracticeFilter>(() => resolvePracticeFilter(id));

  useEffect(() => {
    setFilter(resolvePracticeFilter(id));
  }, [id]);

  const directions = useMemo(() => buildPracticeCatalog(), []);
  const visibleDirections = useMemo(
    () => filterPracticeDirections(directions, filter),
    [directions, filter],
  );

  const renderMaterialCard = (item: PracticeMaterial) => (
    <article key={item.id} className="pr-material-card" data-testid={`practice-material-${item.id}`}>
      <div className="pr-material-top">
        <span className="pr-meta-format small mut">{t(KIND_KEYS[item.kind])}</span>
        <StatusBadge status={item.reviewStatus} small />
      </div>
      <h3 className="pr-card-title">{item.title}</h3>
      <p className="pr-card-sub small mut">{item.summary}</p>
      <div className="pr-card-foot small mut tabnum">
        <span>{tp('practice.sourcesCount', item.sources.length)}</span>
      </div>
    </article>
  );

  const renderDirection = (dir: PracticeDirectionEntry) => (
    <section
      key={dir.id}
      className="pr-dir-card"
      aria-labelledby={`pr-dir-${dir.id}-h`}
      data-testid={`practice-direction-${dir.id}`}
    >
      <div className="pr-dir-head">
        <h2 id={`pr-dir-${dir.id}-h`} className="pr-dir-title">{t(dir.titleKey)}</h2>
        <p className="mut pr-dir-lead">{t(dir.leadKey)}</p>
      </div>

      {dir.materials.length > 0 ? (
        <div className="pr-materials-grid">
          {dir.materials.map(renderMaterialCard)}
        </div>
      ) : (
        <div className="pr-preparing" data-testid={`practice-preparing-${dir.id}`}>
          <div className="pr-preparing-status">{t('practice.preparingStatus')}</div>
          <p className="small mut pr-preparing-note">{t('practice.preparingNote')}</p>
        </div>
      )}
    </section>
  );

  return (
    <Page wide>
      <div className="pr-shell">
        <header className="pr-head">
          <h1>{t('nav.practice')}</h1>
          <p className="mut pr-head-sub">{t('practice.pageSubtitle')}</p>
          <div className="pr-filter" role="group" aria-label={t('practice.filterAria')} data-testid="practice-filter">
            {PRACTICE_FILTERS.map((f) => {
              const active = filter === f;
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={active}
                  data-testid={`practice-filter-${f}`}
                  className={`pr-filter-btn${active ? ' on' : ''}`}
                  onClick={() => {
                    playTap();
                    setFilter(f);
                  }}
                >
                  {t(FILTER_LABEL_KEYS[f])}
                </button>
              );
            })}
          </div>
        </header>

        <div className="pr-dir-grid" data-testid="practice-directions-grid">
          {visibleDirections.map(renderDirection)}
        </div>

        <footer className="pr-foot-links small">
          <a href={href.library()}>{t('practice.toLibrary')}</a>
          <span className="mut" aria-hidden="true">·</span>
          <a href={href.about}>{t('practice.toAbout')}</a>
        </footer>
      </div>
    </Page>
  );
}
