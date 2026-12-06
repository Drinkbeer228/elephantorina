import { useT } from './i18n';
import { IconBolt, IconCheck, IconFlame } from './icons';
import { goalOf, rankOf, weekDays, xpToday } from './gamify';
import { MAX_FREEZES, type Progress } from './store';

/** Семь дней недели с понедельника: рабочие дни закрашены, заморозка — ледяная. */
export function WeekRow({ p }: { p: Progress }) {
  const { t, lang } = useT();
  const names = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(2024, 0, 1 + i)));
  return (
    <div className="weekrow" role="list">
      {weekDays(p).map((d) => (
        <div key={d.key} role="listitem" className={`wd${d.done ? ' done' : ''}${d.frozen ? ' ice' : ''}${d.today ? ' today' : ''}${d.future ? ' future' : ''}`} title={d.frozen ? t('streak.frozenDay') : undefined}>
          <span>{names[d.label]}</span>
          <i>{d.done ? <IconCheck size={16} /> : d.frozen ? '❄' : null}</i>
        </div>
      ))}
    </div>
  );
}

export function GoalBar({ p }: { p: Progress }) {
  const { t } = useT();
  const goal = goalOf(p);
  const n = Math.min(xpToday(p), goal);
  return (
    <div className={`goalbar${n >= goal ? ' full' : ''}`}>
      <IconBolt size={26} />
      <div className="gb-main">
        <div className="gb-title"><b>{t('goal.title')}</b><span className="mut small">{t('goal.progress', { n, goal })}</span></div>
        <div className="gb-track"><i style={{ width: `${(n / goal) * 100}%` }} /></div>
      </div>
    </div>
  );
}

export function RankCard({ xp }: { xp: number }) {
  const { t } = useT();
  const r = rankOf(xp);
  const nextName = r.to === null ? '' : t(`rank.${r.index + 1}` as 'rank.1');
  return (
    <div className="rankcard">
      <div className="rk-ribbon" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <span key={i} className={i <= r.index ? 'on' : ''} />)}</div>
      <b className="rk-name">{t(r.key)}</b>
      <div className="gb-track"><i style={{ width: `${r.pct}%` }} /></div>
      <span className="mut small">{r.to === null ? t('rank.top') : t('rank.next', { name: nextName, n: r.to - xp })}</span>
    </div>
  );
}

export function StreakCard({ n, p }: { n: number; p: Progress }) {
  const { t, tp } = useT();
  return (
    <div className="streakcard">
      <div className="sk-flame"><IconFlame size={54} /></div>
      <b className="sk-n">{tp('streak.days', n)}</b>
      <WeekRow p={p} />
      <p className="mut small">{t('streak.warn')}</p>
      {(p.freezes ?? 0) > 0 && <p className="small">❄ {t('streak.freeze', { n: Math.min(p.freezes ?? 0, MAX_FREEZES) })}</p>}
    </div>
  );
}
