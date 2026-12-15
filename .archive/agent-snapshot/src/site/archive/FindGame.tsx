import { useState, type MouseEvent } from 'react';
import { toPercent } from '../../practice/atlas';
import { FIND, FIND_TEXT as T, hits, nextSlot, quarter, type Slot } from '../../practice/find';
import { Confetti } from '../fx';
import { useT } from '../i18n';
import { href, isDevToolEnabled } from '../logic';
import { playBad, playOk, playTap } from '../sound';
import { Page, StatusBadge } from '../ui';
import { usePanZoom } from '../usePanZoom';

const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;

export function FindGame() {
  const { t } = useT();
  const [edit] = useState(() => isDevToolEnabled('editSlots', import.meta.env.DEV, window.location.search + window.location.hash));
  const [index, setIndex] = useState(() => nextSlot(FIND.slots.length, -1));
  const [slot, setSlot] = useState<Slot>(FIND.slots[index]!);
  const [found, setFound] = useState(false);
  const [miss, setMiss] = useState<{ x: number; y: number; n: number } | null>(null);
  const [hint, setHint] = useState(false);
  const [saved, setSaved] = useState<Slot[]>([]);
  const [copied, setCopied] = useState(false);
  const { box, dragged, zoom, focus, reset, handlers, transform } = usePanZoom(5);

  const tap = (e: MouseEvent) => {
    if (dragged.current || found) return;
    const p = toPercent(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    if (edit) { setSlot({ ...slot, x: p.x, y: p.y }); return; }
    if (hits(slot, p)) {
      playOk();
      setFound(true);
      setMiss(null);
      setHint(false);
      focus(slot, 3);
    } else {
      playBad();
      setMiss({ ...p, n: (miss?.n ?? 0) + 1 });
    }
  };

  const again = () => {
    playTap();
    const n = nextSlot(FIND.slots.length, index);
    setIndex(n);
    setSlot(FIND.slots[n]!);
    setFound(false);
    setHint(false);
    setMiss(null);
    reset();
  };

  const q = quarter(slot);
  return (
    <Page title={t('find.title')} back={{ to: href.practice(), label: t('practice.back') }}>
      <div className="find" lang="ru">
        <p>{T.task}</p>
        <div className="atlas-box find-box" ref={box} {...handlers}>
          <div className={`atlas-plane${found ? ' find-fly' : ''}`} style={{ transform }} onClick={tap}>
            <img src={url(FIND.background)} alt={T.drawing} width={1500} height={1120} draggable={false} />
            <img
              className="find-target"
              src={url(FIND.target)}
              alt=""
              draggable={false}
              style={{ left: `${slot.x}%`, top: `${slot.y}%`, width: `${slot.scale * 100}%`, transform: `translate(-50%,-50%) scaleX(${slot.flipX ? -1 : 1})` }}
            />
            {hint && <span className="find-hint" style={{ left: `${q.left}%`, top: `${q.top}%` }} />}
            {miss && <span key={miss.n} className="find-miss" style={{ left: `${miss.x}%`, top: `${miss.y}%` }} />}
          </div>
          {found && <Confetti />}
        </div>
        <div className="atlas-zoom">
          {!found && !edit && <button type="button" className="find-hintbtn" aria-pressed={hint} onClick={() => setHint(!hint)}>{T.hint}</button>}
          <button type="button" onClick={() => zoom(1 / 1.4)} aria-label={T.zoomOut}>−</button>
          <button type="button" onClick={() => zoom(1.4)} aria-label={T.zoomIn}>+</button>
          <button type="button" onClick={reset}>{T.reset}</button>
        </div>
        <div role="status">
          {miss && !found && <p>{T.miss}</p>}
          {found && (
            <div className="who-why">
              <p><b>{T.foundTitle}</b> {T.found}</p>
              <button type="button" className="go" onClick={again}>{T.again}</button>
            </div>
          )}
        </div>
        {edit && (
          <div className="notice">
            <p>{T.edit}</p>
            <label>{T.size} <input type="range" min={0.05} max={0.35} step={0.005} value={slot.scale} onChange={(e) => setSlot({ ...slot, scale: Number(e.target.value) })} /> {slot.scale}</label>
            <p>
              <button type="button" className="btn alt" onClick={() => setSlot({ ...slot, flipX: !slot.flipX })}>{T.flip}</button>{' '}
              <button type="button" className="btn alt" onClick={() => { setSaved([...saved, { ...slot, id: `slot${saved.length + 1}` }]); setCopied(false); }}>{T.add} ({saved.length})</button>{' '}
              <button type="button" className="btn" disabled={!saved.length} onClick={() => void navigator.clipboard.writeText(JSON.stringify(saved, null, 2)).then(() => setCopied(true))}>{copied ? T.copied : T.copy}</button>
            </p>
          </div>
        )}
        <p className="mut small"><StatusBadge status="draft" small /> {t('lesson.aiDrawings')}</p>
      </div>
    </Page>
  );
}
