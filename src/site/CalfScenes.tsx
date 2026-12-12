import { useEffect, useRef, useState } from 'react';
import { CALF_FEEDS, type CalfFeedId } from './calf';
import { CalfArt } from './CalfArt';
import { useT } from './i18n';
import { playOk, playTap } from './sound';

const CHOP_TARGET = 3;

const FEED_COLORS: Record<CalfFeedId, string> = {
  acacia: '#65a30d',
  banana: '#facc15',
  sugarcane: '#84cc16',
  bamboo: '#22c55e',
};

export function FeedScene({
  phase,
  sad,
  onDone,
}: {
  phase: number;
  sad: boolean;
  onDone: (feedId: CalfFeedId) => void;
}) {
  const { t } = useT();
  const [step, setStep] = useState<'pick' | 'chop' | 'bowl'>('pick');
  const [feedId, setFeedId] = useState<CalfFeedId>('acacia');
  const [chops, setChops] = useState(0);

  if (step === 'pick') {
    return (
      <div className="calf-scene-body">
        <h2>{t('calf.feed.title')}</h2>
        <p className="mut">{t('calf.feed.pick')}</p>
        <div className="calf-feed-grid">
          {CALF_FEEDS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="calf-feed-opt"
              onClick={() => {
                playTap();
                setFeedId(f.id);
                setChops(0);
                setStep('chop');
              }}
            >
              <b>{t(f.titleKey)}</b>
              <span className="small mut">{t(f.descKey)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const color = FEED_COLORS[feedId];

  if (step === 'chop') {
    const chop = () => {
      const next = chops + 1;
      if (next >= CHOP_TARGET) {
        playOk();
        setChops(next);
        setStep('bowl');
      } else {
        playTap();
        setChops(next);
      }
    };

    return (
      <div className="calf-scene-body">
        <h2>{t('calf.feed.chopTitle')}</h2>
        <p className="mut">{t('calf.feed.chopHint', { done: chops, total: CHOP_TARGET })}</p>
        <div className="calf-board">
          <svg viewBox="0 0 180 90" width={180} height={90} aria-hidden="true">
            <rect x="14" y="18" width="152" height="58" rx="12" fill="#d6b48c" stroke="#2c3a47" strokeWidth="2.5" />
            <circle cx="28" cy="47" r="4" fill="#9a7b56" />
            {Array.from({ length: 4 }, (_, i) => {
              const split = i < chops + 1;
              return (
                <rect
                  key={i}
                  x={44 + i * 28 + (split ? i * 2 : 0)}
                  y={36}
                  width={22}
                  height={22}
                  rx={6}
                  fill={color}
                  stroke="#2c3a47"
                  strokeWidth="2"
                />
              );
            })}
          </svg>
          <button type="button" className="btn" onClick={chop}>
            {t('calf.feed.chopBtn', { done: chops, total: CHOP_TARGET })}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="calf-scene-body">
      <h2>{t('calf.feed.bowlTitle')}</h2>
      <p className="mut">{t('calf.feed.bowlHint')}</p>
      <CalfArt phase={phase} sad={sad} excited size={170} />
      <svg viewBox="0 0 140 64" width={140} height={64} aria-hidden="true">
        <ellipse cx="70" cy="30" rx="44" ry="12" fill={color} stroke="#2c3a47" strokeWidth="2" />
        <path d="M22 30 Q26 56 70 56 Q114 56 118 30 Z" fill="#b45309" stroke="#2c3a47" strokeWidth="2.5" />
      </svg>
      <button type="button" className="btn" onClick={() => onDone(feedId)}>
        {t('calf.feed.bowlBtn')}
      </button>
    </div>
  );
}

const WASH_TARGET = 3;

export function WashScene({
  phase,
  sad,
  onDone,
}: {
  phase: number;
  sad: boolean;
  onDone: () => void;
}) {
  const { t } = useT();
  const [step, setStep] = useState<'soap' | 'rinse'>('soap');
  const [count, setCount] = useState(0);

  const lather = () => {
    const next = count + 1;
    if (next >= WASH_TARGET) {
      playOk();
      setCount(0);
      setStep('rinse');
    } else {
      playTap();
      setCount(next);
    }
  };

  const rinse = () => {
    const next = count + 1;
    if (next >= WASH_TARGET) {
      playOk();
      onDone();
    } else {
      playTap();
      setCount(next);
    }
  };

  const bubbles = step === 'soap' ? count * 2 : Math.max(0, (WASH_TARGET - count) * 2);

  return (
    <div className="calf-scene-body">
      <h2>{t('calf.wash.title')}</h2>
      <p className="mut">
        {step === 'soap'
          ? t('calf.wash.soapHint', { done: count, total: WASH_TARGET })
          : t('calf.wash.rinseHint', { done: count, total: WASH_TARGET })}
      </p>
      <CalfArt phase={phase} sad={sad} excited={step === 'rinse' && count > 0} bubbles={bubbles} size={185} />
      {step === 'soap' ? (
        <button type="button" className="btn" onClick={lather}>
          {t('calf.wash.soapBtn', { done: count, total: WASH_TARGET })}
        </button>
      ) : (
        <button type="button" className="btn" onClick={rinse}>
          {t('calf.wash.rinseBtn', { done: count, total: WASH_TARGET })}
        </button>
      )}
    </div>
  );
}

const BALL_TARGET = 3;

export function PlayScene({
  phase,
  sad,
  onDone,
}: {
  phase: number;
  sad: boolean;
  onDone: () => void;
}) {
  const { t } = useT();
  const [ballHits, setBallHits] = useState(0);
  const [bounced, setBounced] = useState(false);
  const [petPct, setPetPct] = useState(0);
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!holding) return;
    timerRef.current = window.setInterval(() => {
      setPetPct((prev) => {
        const next = Math.min(100, prev + 10);
        if (next === 100 && prev < 100) playOk();
        return next;
      });
    }, 110);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [holding]);

  const tossBall = () => {
    setBounced(true);
    window.setTimeout(() => setBounced(false), 260);
    setBallHits((prev) => {
      const next = Math.min(BALL_TARGET, prev + 1);
      if (next === BALL_TARGET && prev < BALL_TARGET) playOk();
      else playTap();
      return next;
    });
  };

  const hearts = Math.floor(petPct / 25);
  const ready = ballHits >= BALL_TARGET && petPct >= 100;

  return (
    <div className="calf-scene-body">
      <h2>{t('calf.play.title')}</h2>
      <p className="mut">{t('calf.play.hint')}</p>
      <CalfArt phase={phase} sad={sad} excited={bounced || ready} hearts={hearts} size={175} />

      <div className="calf-play-grid">
        <div className="calf-play-box">
          <b>{t('calf.play.ballTitle')}</b>
          <div
            className="calf-ball-arena"
            onPointerUp={tossBall}
          >
            <button
              type="button"
              className={`calf-ball${bounced ? ' bounced' : ''}`}
              aria-label={t('calf.play.ballBtn', { done: ballHits, total: BALL_TARGET })}
              onClick={(e) => { e.stopPropagation(); tossBall(); }}
            />
          </div>
          <button type="button" className="btn sec" onClick={tossBall}>
            {t('calf.play.ballBtn', { done: ballHits, total: BALL_TARGET })}
          </button>
        </div>

        <div className="calf-play-box">
          <b>{t('calf.play.petTitle')}</b>
          <button
            type="button"
            className="btn"
            onPointerDown={() => { playTap(); setHolding(true); }}
            onPointerUp={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
            onPointerCancel={() => setHolding(false)}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                playTap();
                setHolding(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') setHolding(false);
            }}
          >
            {t('calf.play.petBtn', { pct: petPct })}
          </button>
        </div>
      </div>

      <button type="button" className="btn" disabled={!ready} onClick={onDone}>
        {t('calf.play.finish')}
      </button>
    </div>
  );
}
