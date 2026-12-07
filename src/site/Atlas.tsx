import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ATLAS, ATLAS_TEXT as T, clampView, hotspotsBlock, toPercent, type Point, type SpeciesId, type View, type Zone } from '../practice/atlas';
import { useT } from './i18n';
import { href } from './logic';
import { playTap } from './sound';
import { Page, StatusBadge } from './ui';

const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const HOME: View = { scale: 1, x: 0, y: 0 };
const calibrating = () => /[?&]calibrate=1/.test(window.location.search + window.location.hash);

export function Atlas() {
  const { t } = useT();
  const [species, setSpecies] = useState<SpeciesId>('savanna');
  const [keyOnly, setKeyOnly] = useState(false);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [view, setView] = useState<View>(HOME);
  const [moved, setMoved] = useState<Record<string, Point>>({});
  const [copied, setCopied] = useState(false);
  const [dev] = useState(calibrating);
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);

  const current = ATLAS.species.find((s) => s.id === species)!;
  const zone = ATLAS.zones.find((z) => z.id === zoneId);
  const zones = ATLAS.zones.filter((z) => !keyOnly || z.isKeyDifference);
  const point = (z: Zone) => moved[`${species}/${z.id}`] ?? z.hotspots[species];

  /** Новый масштаб вокруг точки (cx, cy) внутри окна. */
  const zoom = (factor: number, cx?: number, cy?: number) => {
    const el = box.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    const px = cx ?? w / 2, py = cy ?? h / 2;
    setView((v) => {
      const scale = Math.min(4, Math.max(1, v.scale * factor));
      const k = scale / v.scale;
      return clampView({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h);
    });
  };

  // Колесо мыши: обычный onWheel в React пассивный и не даёт отменить прокрутку страницы.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const down = (e: ReactPointerEvent) => {
    if (pointers.current.size === 0) dragged.current = false;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const move = (e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    const el = box.current;
    if (!prev || !el) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!dragged.current && !other && Math.hypot(next.x - prev.x, next.y - prev.y) < 4) return;
    dragged.current = true;
    el.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, next);
    if (other) {
      const r = el.getBoundingClientRect();
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      if (before > 0) zoom(after / before, (next.x + other.x) / 2 - r.left, (next.y + other.y) / 2 - r.top);
    } else {
      setView((v) => clampView({ ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y }, el.clientWidth, el.clientHeight));
    }
  };
  const up = (e: ReactPointerEvent) => { pointers.current.delete(e.pointerId); };

  const place = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
    if (!dev || !zone || dragged.current) return;
    setMoved({ ...moved, [`${species}/${zone.id}`]: toPercent(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect()) });
    setCopied(false);
  };

  const copy = () => {
    const block = hotspotsBlock(species, Object.fromEntries(ATLAS.zones.map((z) => [z.id, point(z)])));
    void navigator.clipboard.writeText(block).then(() => setCopied(true));
  };

  return (
    <Page title={t('atlas.title')} back={{ to: href.practice(), label: t('practice.back') }}>
      <div className={`atlas${zone ? ' open' : ''}`} lang="ru">
        <div className="atlas-main">
          <div className="atlas-tabs" role="group" aria-label={T.species}>
            {ATLAS.species.map((s) => (
              <button key={s.id} type="button" className={s.id === species ? 'on' : ''} aria-pressed={s.id === species} onClick={() => { playTap(); setSpecies(s.id); setView(HOME); }}>
                {s.name}
              </button>
            ))}
          </div>
          <label className="atlas-toggle">
            <input type="checkbox" checked={keyOnly} onChange={(e) => { setKeyOnly(e.target.checked); if (e.target.checked && zone && !zone.isKeyDifference) setZoneId(null); }} />
            {T.keyOnly}
          </label>
          <div className="atlas-box" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <div className="atlas-plane" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} onClick={place}>
              <img src={url(current.image)} alt={`${T.drawing}: ${current.name}`} width={1200} height={896} draggable={false} />
              {zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  className={`atlas-dot${z.id === zoneId ? ' on' : ''}`}
                  style={{ left: `${point(z).x}%`, top: `${point(z).y}%`, transform: `translate(-50%,-50%) scale(${1 / view.scale})` }}
                  aria-label={z.title}
                  title={z.title}
                  onClick={(e) => { e.stopPropagation(); if (!dragged.current) { playTap(); setZoneId(z.id); } }}
                />
              ))}
            </div>
          </div>
          <div className="atlas-zoom">
            <button type="button" onClick={() => zoom(1 / 1.4)} aria-label={T.zoomOut}>−</button>
            <button type="button" onClick={() => zoom(1.4)} aria-label={T.zoomIn}>+</button>
            <button type="button" onClick={() => setView(HOME)}>{T.reset}</button>
          </div>
          <p><i>{current.latin}</i>. {current.summary}</p>
          <p className="mut small"><StatusBadge status="draft" small /> {t('lesson.aiDrawings')}</p>
          {dev && (
            <div className="notice">
              <p>{T.calibrate}</p>
              <button type="button" className="btn" onClick={copy}>{copied ? T.copied : T.copy}</button>
              {zone && <p className="small">{zone.id}: x {point(zone).x}, y {point(zone).y}</p>}
            </div>
          )}
          {!zone && <p className="mut small">{T.pick}</p>}
        </div>
        {zone && <ZoneCard key={zone.id} zone={zone} species={species} onClose={() => setZoneId(null)} />}
      </div>
    </Page>
  );
}

function ZoneCard({ zone, species, onClose }: { zone: Zone; species: SpeciesId; onClose: () => void }) {
  const [deep, setDeep] = useState(false);
  const [big, setBig] = useState(false);
  const facts = deep ? zone.deeper.facts : zone.outer.facts;
  const inset = zone.deeper.insetImage;
  return (
    <aside className="atlas-card" aria-label={zone.title}>
      <div className="atlas-card-head">
        <h2>{zone.title}</h2>
        <button type="button" className="atlas-x" onClick={onClose} aria-label={T.close}>×</button>
      </div>
      <div className="atlas-tabs">
        <button type="button" className={deep ? '' : 'on'} aria-pressed={!deep} onClick={() => setDeep(false)}>{T.outer}</button>
        <button type="button" className={deep ? 'on' : ''} aria-pressed={deep} onClick={() => setDeep(true)}>{T.deeper}</button>
      </div>
      <p><b>{deep ? zone.deeper.title : zone.outer.lead}</b></p>
      {deep && inset && (
        <button type="button" className="atlas-inset" onClick={() => setBig(true)} aria-label={T.enlarge}>
          <img src={url(inset)} alt={zone.deeper.title} width={1200} height={896} />
        </button>
      )}
      <ul>{facts.map((f) => <li key={f}>{f}</li>)}</ul>
      <h3>{T.diff}</h3>
      {ATLAS.species.map((s) => (
        <p key={s.id} className={`atlas-diff${s.id === species ? ' on' : ''}`}><b>{s.name}.</b> {zone.speciesDiff[s.id]}</p>
      ))}
      {big && inset && (
        <button type="button" className="atlas-big" onClick={() => setBig(false)} aria-label={T.close}>
          <img src={url(inset)} alt={zone.deeper.title} />
        </button>
      )}
    </aside>
  );
}
