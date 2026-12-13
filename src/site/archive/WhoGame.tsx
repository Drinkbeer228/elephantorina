import { useState } from 'react';
import { WHO_ALT, WHO_ROUNDS, WHO_SPECIES, shuffled, whoVerdict } from '../../practice/who';
import { useT } from '../i18n';
import { Mascot } from '../icons';
import { href } from '../logic';
import { playBad, playFinish, playOk, playTap } from '../sound';
import { Page, Progress, StatusBadge } from '../ui';

export function WhoGame() {
  const { t } = useT();
  const [rounds, setRounds] = useState(() => shuffled(WHO_ROUNDS));
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [ok, setOk] = useState(0);
  const back = { to: href.practice(), label: t('practice.back') };
  const r = rounds[i];

  if (!r) {
    return (
      <Page title={t('who.title')} back={back}>
        <div className="end step-anim">
          <Mascot pose={ok === rounds.length ? 'congrats' : 'joy'} size={112} anim="enter" />
          <p>{t('practice.score', { ok, total: rounds.length })}</p>
          <button type="button" className="go" onClick={() => { setRounds(shuffled(WHO_ROUNDS)); setI(0); setPick(null); setOk(0); }}>{t('practice.again')}</button>
        </div>
      </Page>
    );
  }

  const choose = (n: number) => {
    if (pick !== null) return;
    setPick(n);
    if (n === r.answer) { setOk(ok + 1); playOk(); } else playBad();
  };
  const next = () => {
    playTap();
    if (i + 1 === rounds.length) playFinish(ok === rounds.length);
    setI(i + 1);
    setPick(null);
  };

  return (
    <Page title={t('who.title')} back={back}>
      <Progress value={i} max={rounds.length} />
      <div className="who" lang="ru">
        <img className="who-img" src={`${import.meta.env.BASE_URL}${r.image}`} alt={WHO_ALT} width={800} height={597} />
        <div className="who-opts">
          {WHO_SPECIES.map((name, n) => (
            <button key={name} type="button" className={`who-opt${pick === null ? '' : n === r.answer ? ' right' : n === pick ? ' wrong' : ''}`} onClick={() => choose(n)} disabled={pick !== null}>
              {name}
            </button>
          ))}
        </div>
        {pick !== null && (
          <div className="who-why" role="status">
            <p><b>{whoVerdict(pick === r.answer, r.answer)}</b> {r.why}</p>
            <StatusBadge status="draft" small />
            <p className="mut small">{t('lesson.aiDrawings')}</p>
          </div>
        )}
      </div>
      {pick !== null && <button type="button" className="go" onClick={next}>{t('practice.next')}</button>}
    </Page>
  );
}
