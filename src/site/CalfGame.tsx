import { useEffect, useState } from 'react';
import {
  calfPhase, calfStreak, defaultCalfState, isCalfSad,
  type CalfFeedId, type CalfSceneKind,
} from './calf';
import { CalfArt } from './CalfArt';
import { CalfFactOverlay } from './CalfFactOverlay';
import { FeedScene, PlayScene, WashScene } from './CalfScenes';
import { useT } from './i18n';
import { IconBolt, IconFlame } from './icons';
import { href } from './logic';
import { playFinish, playTap } from './sound';
import { updateProgress, useProgress } from './state';
import { CALF_CARE_XP, completeCalfCare, syncCalfDecay } from './store';
import { Page } from './ui';

export function CalfGame() {
  const { t, tp } = useT();
  const progress = useProgress();
  const [scene, setScene] = useState<CalfSceneKind | null>(null);
  const [factIndex, setFactIndex] = useState<number | null>(null);
  const [excited, setExcited] = useState(false);

  // При возврате в раздел пересчитываем убыль потребностей по прошедшему времени.
  useEffect(() => {
    updateProgress((p) => syncCalfDecay(p));
  }, []);

  const calf = progress.calf ?? defaultCalfState();
  const phase = calfPhase(calf.careCount);
  const careStreak = calfStreak(calf);
  const sad = isCalfSad(calf);
  const back = { to: href.practice(), label: t('practice.back') };

  const finishScene = (kind: CalfSceneKind, feedId?: CalfFeedId) => {
    let shown = 0;
    updateProgress((p) => {
      const res = completeCalfCare(p, kind, feedId);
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

  const needs: { id: 'hunger' | 'cleanliness' | 'mood'; label: string; value: number; tone: string }[] = [
    { id: 'hunger', label: t('calf.need.hunger'), value: calf.hunger, tone: 'hunger' },
    { id: 'cleanliness', label: t('calf.need.cleanliness'), value: calf.cleanliness, tone: 'clean' },
    { id: 'mood', label: t('calf.need.mood'), value: calf.mood, tone: 'mood' },
  ];

  return (
    <Page title={t('calf.title')} back={back}>
      <div className="calf-wrap">
        {/* Шапка: фаза роста и стрик дней ухода */}
        <div className="calf-top-row">
          <div className="calf-phase-box">
            <span className="calf-phase-pill">{t(phase.key)}</span>
            <span className="small mut">
              {t('calf.caresTotal', { n: calf.careCount })}
              {' · '}
              {phase.to !== null ? t('calf.nextPhase', { n: phase.to - calf.careCount }) : t('calf.maxPhase')}
            </span>
          </div>
          <div className={`calf-streak-pill${careStreak > 0 ? ' active' : ''}`}>
            <IconFlame size={16} />
            <span>{careStreak > 0 ? tp('calf.streak', careStreak) : t('calf.streakZero')}</span>
          </div>
        </div>

        {/* Три потребности */}
        <div className="calf-needs" role="group" aria-label={t('calf.title')}>
          {needs.map((n) => (
            <div key={n.id} className="calf-need">
              <div className="calf-need-head">
                <span>{n.label}</span>
                <span className="tabnum mut small">{t('calf.need.value', { n: n.value })}</span>
              </div>
              <div
                className="calf-need-track"
                role="progressbar"
                aria-label={n.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={n.value}
              >
                <div className={`calf-need-fill ${n.tone}${n.value === 0 ? ' empty' : ''}`} style={{ width: `${n.value}%` }} />
              </div>
            </div>
          ))}
        </div>

        {/* Либо активная сценка, либо главный экран со слонёнком */}
        {scene === null ? (
          <>
            <div className="calf-stage">
              <CalfArt phase={phase.index} sad={sad} excited={excited} size={220} />
              <p className="calf-status" role="status">
                {sad ? t('calf.status.sad') : t('calf.status.happy')}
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
            <div className="calf-xp-hint mut small">
              <IconBolt size={14} />
              <span>{t('calf.scene.xpHint', { n: CALF_CARE_XP })}</span>
            </div>
          </>
        ) : (
          <div className="calf-scene-card step-anim">
            <div className="calf-scene-head">
              <button type="button" className="btn sec" onClick={() => { playTap(); setScene(null); }}>
                {t('calf.scene.cancel')}
              </button>
              <span className="small mut">{t('calf.scene.xpHint', { n: CALF_CARE_XP })}</span>
            </div>
            {scene === 'feed' ? (
              <FeedScene phase={phase.index} sad={sad} onDone={(feedId) => finishScene('feed', feedId)} />
            ) : scene === 'wash' ? (
              <WashScene phase={phase.index} sad={sad} onDone={() => finishScene('wash')} />
            ) : (
              <PlayScene phase={phase.index} sad={sad} onDone={() => finishScene('play')} />
            )}
          </div>
        )}
      </div>

      {/* Факт-карточка вне JSX-сценок */}
      <CalfFactOverlay factIndex={factIndex} onClose={() => { playTap(); setFactIndex(null); }} />
    </Page>
  );
}
