import { FriendsBoard } from './FriendsBoard';
import { useT } from './i18n';
import { Page } from './ui';
import { updateProgress, useProgress } from './state';
import { href } from './logic';
import { IconBolt, IconCheck, IconFlame, Mascot } from './icons';
import { RANKS, allQuestsBonusClaimed, goalOf, quests, rankOf, weekDays, weeklyXp, xpToday } from './gamify';
import { ALL_QUESTS_BONUS_XP, MAX_FREEZES, QUEST_XP_REWARD, claimQuestRewards, type Progress } from './store';
import { playFinish } from './sound';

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

export function QuestsPage() {
  const { t } = useT();
  const p = useProgress();
  const list = quests(p);
  const doneIds = list.filter((q) => q.done).map((q) => q.id);
  const allDone = doneIds.length === list.length;
  const allClaimed = allQuestsBonusClaimed(p);
  const hasUnclaimed = list.some((q) => q.done && !q.claimed) || (allDone && !allClaimed);
  const freezeBonus = (p.freezes ?? 0) < MAX_FREEZES;
  const pendingXp = list.filter((q) => q.done && !q.claimed).length * QUEST_XP_REWARD + (allDone && !allClaimed && !freezeBonus ? ALL_QUESTS_BONUS_XP : 0);
  const claim = () => {
    if (!hasUnclaimed) return;
    playFinish(allDone);
    updateProgress((cur) => claimQuestRewards(cur, doneIds).progress);
  };
  return (
    <Page title={t('quests.title')} hideTitleOn="desk">
      <div className="split-grid">
        <div>
          {list.map((q) => (
            <div key={q.id} className={`questrow${q.done ? ' done' : ''}`}>
              <span className="qi">{q.done ? <IconCheck size={22} /> : <IconBolt size={22} />}</span>
              <div className="gb-main">
                <div className="gb-title"><b>{t(`quests.${q.id}` as 'quests.xp', { n: q.need })}</b><span className="small mut">{q.claimed ? t('quests.claimed') : t('quests.rewardXp', { n: QUEST_XP_REWARD })}</span></div>
                <div className="gb-track"><i style={{ width: `${(q.have / q.need) * 100}%` }} /></div>
                <span className="small mut">{q.have} / {q.need}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="split-side">
          <div className="quest-hero">
            <Mascot pose={allDone ? 'congrats' : 'hello'} size={84} anim={allDone ? 'cheer' : 'idle'} />
            <p className="mut" style={{ flex: 1, margin: 0 }}>{t('quests.intro')}</p>
          </div>
          <div className={`questrow${allDone ? ' done' : ''}`}>
            <span className="qi">{allClaimed ? <IconCheck size={22} /> : '❄'}</span>
            <div className="gb-main">
              <b>{t('quests.allBonus')}</b>
              <div className="small mut">{allClaimed ? t('quests.claimed') : t('quests.allBonusDesc', { n: ALL_QUESTS_BONUS_XP })}</div>
            </div>
          </div>
          {hasUnclaimed && (
            <div className="row">
              <button className="go" type="button" onClick={claim}>
                {allDone && !allClaimed && freezeBonus && pendingXp === 0 ? t('quests.claimFreeze') : t('quests.claim', { n: pendingXp })}
              </button>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

export function LeaguePage() {
  const { t } = useT();
  const p = useProgress();
  const xp = p.xp ?? 0;
  const r = rankOf(xp);
  const questsLeft = quests(p).filter((q) => !q.done).length;
  return (
    <Page title={t('tab.points')} hideTitleOn="desk">
      <FriendsBoard />
      <div className="split-grid">
        <div className="ladder" role="list">
          {RANKS.map((x, i) => (
            <div key={x.key} role="listitem" className={`rung${i < r.index ? ' past' : ''}${i === r.index ? ' cur' : ''}${i > r.index ? ' lock' : ''}`}>
              <i>{i + 1}</i>
              <b>{t(x.key)}</b>
              <span className="small mut">{t('league.from', { n: x.at })}</span>
            </div>
          ))}
        </div>
        <div className="split-side">
          <RankCard xp={xp} />
          <div className="stat-grid two">
            <div className="stat"><b>{weeklyXp(p)}</b><span className="small mut">{t('league.week')}</span></div>
            <div className="stat"><b>{xp}</b><span className="small mut">{t('profile.xp')}</span></div>
          </div>
          <div className="hub">
            <a className="hubcard" href={href.quests}><b>{t('quests.title')}</b><span className="small mut">{questsLeft ? t('quests.left', { n: questsLeft }) : t('quests.allDone')}</span></a>
          </div>
        </div>
      </div>
    </Page>
  );
}

/** Карточки быстрых переходов: «Задания», «Ступени», «Практика», «Глоссарий». */
export function HubLinks() {
  const { t } = useT();
  const p = useProgress();
  const list = quests(p);
  const left = list.filter((q) => !q.done).length;
  return (
    <div className="hub">
      <a className="hubcard" href={href.quests}><b>{t('quests.title')}</b><span className="small mut">{left ? t('quests.left', { n: left }) : t('quests.allDone')}</span></a>
      <a className="hubcard" href={href.league}><b>{t('league.title')}</b><span className="small mut">{t(rankOf(p.xp ?? 0).key)}</span></a>
      <a className="hubcard" href={href.practice()}><b>{t('nav.practice')}</b><span className="small mut">{t('hub.practice')}</span></a>
      <a className="hubcard" href={href.glossary}><b>{t('nav.glossary')}</b><span className="small mut">{t('hub.glossary')}</span></a>
    </div>
  );
}

/** Правая колонка на широком экране: цель дня, задания и ступень. */
export function Rail() {
  const { t } = useT();
  const p = useProgress();
  const list = quests(p);
  return (
    <aside className="rail" aria-label={t('rail.aria')}>
      <GoalBar p={p} />
      <div className="railbox">
        <div className="gb-title"><b>{t('quests.title')}</b><a className="small" href={href.quests}>{t('rail.all')}</a></div>
        {list.map((q) => (
          <div key={q.id} className={`railq${q.done ? ' done' : ''}`}>
            <span>{q.done ? <IconCheck size={16} /> : <IconBolt size={16} />}</span>
            <div className="gb-main"><span className="small">{t(`quests.${q.id}` as 'quests.xp', { n: q.need })}</span><div className="gb-track"><i style={{ width: `${(q.have / q.need) * 100}%` }} /></div></div>
          </div>
        ))}
      </div>
      <a className="railbox raillink" href={href.league}><RankCard xp={p.xp ?? 0} /></a>
    </aside>
  );
}
