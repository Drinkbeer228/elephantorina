import { useCallback, useEffect, useRef, useState } from 'react';
import { ATLAS, ATLAS_TEXT as T, adjacentZoneId, hotspotsBlock, toPercent, type Point, type SpeciesId, type Zone } from '../../practice/atlas';
import { useT } from '../i18n';
import { href, isDevToolEnabled } from '../logic';
import { playTap } from '../sound';
import { Page, StatusBadge } from '../ui';
import { usePanZoom } from '../usePanZoom';

const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const calibrating = () => isDevToolEnabled('calibrate', import.meta.env.DEV, window.location.search + window.location.hash);

export function Atlas() {
  const { t } = useT();
  const [species, setSpecies] = useState<SpeciesId>('savanna');
  const [keyOnly, setKeyOnly] = useState(false);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [openSeq, setOpenSeq] = useState(0);
  const [moved, setMoved] = useState<Record<string, Point>>({});
  const [copied, setCopied] = useState(false);
  const [dev] = useState(calibrating);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const { view, box, dragged, zoom, focus, reset, handlers, transform } = usePanZoom();

  const current = ATLAS.species.find((s) => s.id === species)!;
  const zones = ATLAS.zones.filter((z) => !keyOnly || z.isKeyDifference);
  const zoneIndex = zoneId ? zones.findIndex((z) => z.id === zoneId) : -1;
  const zone = zoneIndex >= 0 ? zones[zoneIndex] : undefined;
  const point = (z: Zone) => moved[`${species}/${z.id}`] ?? z.hotspots[species];

  const selectZone = (id: string, trigger?: HTMLButtonElement | null) => {
    const target = ATLAS.zones.find((z) => z.id === id);
    if (!target) return;
    setZoneId(id);
    if (trigger) {
      triggerRef.current = trigger;
      setOpenSeq((n) => n + 1);
    }
    if (view.scale > 1) focus(point(target), view.scale);
  };

  const closeZone = useCallback(() => {
    setZoneId(null);
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  }, []);

  const stepZone = (delta: 1 | -1) => {
    const next = adjacentZoneId(zones, zoneId, delta);
    if (!next) return;
    playTap();
    selectZone(next);
  };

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
              <button key={s.id} type="button" className={s.id === species ? 'on' : ''} aria-pressed={s.id === species} onClick={() => { playTap(); setSpecies(s.id); reset(); }}>
                {s.name}
              </button>
            ))}
          </div>
          <label className="atlas-toggle">
            <input type="checkbox" checked={keyOnly} onChange={(e) => { setKeyOnly(e.target.checked); if (e.target.checked && zone && !zone.isKeyDifference) setZoneId(null); }} />
            {T.keyOnly}
          </label>
          <div className={`atlas-box${view.scale <= 1 ? ' can-scroll' : ''}`} ref={box} {...handlers}>
            <div className="atlas-plane" style={{ transform }} onClick={place}>
              <img src={url(current.image)} alt={`${T.drawing}: ${current.name}`} width={1200} height={896} draggable={false} />
              {zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  className={`atlas-dot${z.id === zoneId ? ' on' : ''}`}
                  style={{ left: `${point(z).x}%`, top: `${point(z).y}%`, transform: `translate(-50%,-50%) scale(${1 / view.scale})` }}
                  aria-label={z.title}
                  aria-pressed={z.id === zoneId}
                  title={z.title}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragged.current) {
                      playTap();
                      selectZone(z.id, e.currentTarget);
                    }
                  }}
                >
                  <span className="atlas-dot-core" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          <div className="atlas-zoom">
            <button type="button" onClick={() => zoom(1 / 1.4)} aria-label={T.zoomOut}>−</button>
            <button type="button" onClick={() => zoom(1.4)} aria-label={T.zoomIn}>+</button>
            <button type="button" onClick={reset}>{T.reset}</button>
          </div>
          <nav className="atlas-zones" aria-label={T.zones}>
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                className={`atlas-zone-btn${z.id === zoneId ? ' on' : ''}`}
                aria-pressed={z.id === zoneId}
                onClick={(e) => {
                  playTap();
                  selectZone(z.id, e.currentTarget);
                }}
              >
                {z.title}
              </button>
            ))}
          </nav>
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
        {zone && (
          <>
            <div className="atlas-backdrop" aria-hidden="true" onClick={closeZone} />
            <ZoneCard
              zone={zone}
              species={species}
              index={zoneIndex}
              total={zones.length}
              openSeq={openSeq}
              onPrev={() => stepZone(-1)}
              onNext={() => stepZone(1)}
              onClose={closeZone}
            />
          </>
        )}
      </div>
    </Page>
  );
}

function ZoneCard({
  zone,
  species,
  index,
  total,
  openSeq,
  onPrev,
  onNext,
  onClose,
}: {
  zone: Zone;
  species: SpeciesId;
  index: number;
  total: number;
  openSeq: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const [deep, setDeep] = useState(false);
  const [big, setBig] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const insetBtnRef = useRef<HTMLButtonElement>(null);
  const bigCloseRef = useRef<HTMLButtonElement>(null);

  const facts = deep ? zone.deeper.facts : zone.outer.facts;
  const inset = zone.deeper.insetImage;

  const closeBig = useCallback(() => {
    setBig(false);
    requestAnimationFrame(() => insetBtnRef.current?.focus());
  }, []);

  useEffect(() => {
    setDeep(false);
    setBig(false);
    cardRef.current?.scrollTo({ top: 0 });
  }, [zone.id]);

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [openSeq]);

  useEffect(() => {
    if (big) bigCloseRef.current?.focus();
  }, [big]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (big) closeBig();
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [big, closeBig, onClose]);

  return (
    <aside ref={cardRef} className="atlas-card" tabIndex={-1} aria-label={zone.title}>
      <div className="atlas-card-head">
        <h2>{zone.title}</h2>
        <div className="atlas-card-actions">
          {total > 1 && (
            <div className="atlas-card-nav">
              <button type="button" onClick={onPrev} aria-label={T.prevZone}>←</button>
              <span className="atlas-card-pos tabnum">{index + 1} / {total}</span>
              <button type="button" onClick={onNext} aria-label={T.nextZone}>→</button>
            </div>
          )}
          <button type="button" className="atlas-x" onClick={onClose} aria-label={T.close}>×</button>
        </div>
      </div>
      <div className="atlas-tabs">
        <button type="button" className={deep ? '' : 'on'} aria-pressed={!deep} onClick={() => setDeep(false)}>{T.outer}</button>
        <button type="button" className={deep ? 'on' : ''} aria-pressed={deep} onClick={() => setDeep(true)}>{T.deeper}</button>
      </div>
      <p><b>{deep ? zone.deeper.title : zone.outer.lead}</b></p>
      {deep && inset && (
        <button ref={insetBtnRef} type="button" className="atlas-inset" onClick={() => setBig(true)} aria-label={T.enlarge}>
          <img src={url(inset)} alt={zone.deeper.title} width={1200} height={896} />
        </button>
      )}
      <ul>{facts.map((f) => <li key={f}>{f}</li>)}</ul>
      <h3>{T.diff}</h3>
      {ATLAS.species.map((s) => (
        <p key={s.id} className={`atlas-diff${s.id === species ? ' on' : ''}`}><b>{s.name}.</b> {zone.speciesDiff[s.id]}</p>
      ))}
      {big && inset && (
        <div className="atlas-big" role="dialog" aria-modal="true" aria-label={zone.deeper.title} onClick={closeBig}>
          <button
            ref={bigCloseRef}
            type="button"
            className="atlas-big-close"
            onClick={(e) => {
              e.stopPropagation();
              closeBig();
            }}
            aria-label={T.closeLightbox}
          >
            ×
          </button>
          <img src={url(inset)} alt={zone.deeper.title} />
        </div>
      )}
    </aside>
  );
}
