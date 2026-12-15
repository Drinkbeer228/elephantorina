import { useState } from 'react';
import {
  CALF_PHASES, calfPhase, defaultCalfState,
  type CalfSceneKind,
} from '../calf';
import { CalfArt } from './CalfArt';
import { CalfFactOverlay } from './CalfFactOverlay';
import { FeedScene, PlayScene, WashScene } from './CalfScenes';
import { useT } from '../i18n';
import { href } from '../logic';
import { playFinish, playTap } from '../sound';
import { updateProgress, useProgress } from '../state';
import { completeCalfVisit } from '../store';
import { Page } from '../ui';

export function CalfGame() {
  const { t } = useT();
  const progress = useProgress();
  const [scene, setScene] = useState<CalfSceneKind | null>(null);
  const [factIndex, setFactIndex] = useState<number | null>(null);
  const [excited, setExcited] = useState(false);

  const calf = progress.calf ?? defaultCalfState();
  const phase = calfPhase(calf.careCount);
  const back = { to: href.practice(), label: t('practice.back') };

  const finishScene = () => {
    let shown = 0;
    updateProgress((p) => {
      const res = completeCalfVisit(p);
      shown = res.shownFactIndex;
      return res.progress;
    });
    playFinish(true);
    setScene(null);
    setExcited(true);
    setFactIndex(shown);
    window.setTimeout(() => setExcited(false), 1800);
  };

  const openScene = (kind: CalfSceneKind) => {
    playTap();
    setScene(kind);
  };

  return (
    <Page title={t('calf.title')} back={back}>
      <div className="calf-wrap">
        {/* Спокойная панель взросления без таймеров, серий и убывающих шкал */}
        <div className="calf-growth-card" data-testid="calf-growth">
          <div className="calf-growth-head">
            <span className="calf-phase-tag">{t(phase.key)}</span>
            <span className="small mut tabnum">
              {t('calf.phaseStep', { cur: phase.index + 1, total: CALF_PHASES.length })}
            </span>
          </div>
          <div className="calf-stages" aria-hidden="true">
            {CALF_PHASES.map((p, i) => (
              <span
                key={p.key}
                className={`calf-stage-seg${i < phase.index ? ' done' : i === phase.index ? ' cur' : ''}`}
              />
            ))}
          </div>
          <p className="calf-growth-meta small mut tabnum">
            {t('calf.caresTotal', { n: calf.careCount })}
            {' · '}
            {phase.to !== null ? t('calf.nextPhase', { n: phase.to - calf.careCount }) : t('calf.maxPhase')}
          </p>
        </div>

        {/* Либо активная сценка, либо спокойная поляна наблюдения */}
        {scene === null ? (
          <>
            <div className="calf-stage">
              <CalfArt phase={phase.index} excited={excited} size={228} />
              <p className="calf-status" role="status">
                {excited ? t('calf.status.excited') : t('calf.status.calm')}
              </p>
            </div>

            <div className="calf-actions">
              <button type="button" className="calf-act-btn" onClick={() => openScene('feed')}>
                <b>{t('calf.action.feed')}</b>
                <span className="small mut">{t('calf.action.feedSub')}</span>
              </button>
              <button type="button" className="calf-act-btn" onClick={() => openScene('wash')}>
                <b>{t('calf.action.wash')}</b>
                <span className="small mut">{t('calf.action.washSub')}</span>
              </button>
              <button type="button" className="calf-act-btn" onClick={() => openScene('play')}>
                <b>{t('calf.action.play')}</b>
                <span className="small mut">{t('calf.action.playSub')}</span>
              </button>
            </div>

            <p className="calf-calm-note small mut">{t('calf.calmNote')}</p>
          </>
        ) : (
          <div className="calf-scene-card step-anim">
            <div className="calf-scene-head">
              <button type="button" className="btn sec" onClick={() => { playTap(); setScene(null); }}>
                {t('calf.scene.cancel')}
              </button>
            </div>
            {scene === 'feed' ? (
              <FeedScene phase={phase.index} onDone={() => finishScene()} />
            ) : scene === 'wash' ? (
              <WashScene phase={phase.index} onDone={() => finishScene()} />
            ) : (
              <PlayScene phase={phase.index} onDone={() => finishScene()} />
            )}
          </div>
        )}
      </div>

      {/* Факт-карточка вне JSX-сценок */}
      <CalfFactOverlay factIndex={factIndex} onClose={() => { playTap(); setFactIndex(null); }} />
    </Page>
  );
}
