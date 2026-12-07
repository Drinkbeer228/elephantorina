import { useState } from 'react';
import { ATLAS, ATLAS_TEXT as T, hotspotsBlock, toPercent, type Point, type SpeciesId, type Zone } from '../practice/atlas';
import { useT } from './i18n';
import { href } from './logic';
import { playTap } from './sound';
import { Page, StatusBadge } from './ui';
import { usePanZoom } from './usePanZoom';

const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const calibrating = () => /[?&]calibrate=1/.test(window.location.search + window.location.hash);

export function Atlas() {
  const { t } = useT();
  const [species, setSpecies] = useState<SpeciesId>('savanna');
  const [keyOnly, setKeyOnly] = useState(false);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [moved, setMoved] = useState<Record<string, Point>>({});
  const [copied, setCopied] = useState(false);
  const [dev] = useState(calibrating);
  const { view, box, dragged, zoom, reset, handlers, transform } = usePanZoom();

  const current = ATLAS.species.find((s) => s.id === species)!;
  const zone = ATLAS.zones.find((z) => z.id === zoneId);
  const zones = ATLAS.zones.filter((z) => !keyOnly || z.isKeyDifference);
  const point = (z: Zone) => moved[`${species}/${z.id}`] ?? z.hotspots[species];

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
          <div className="atlas-box" ref={box} {...handlers}>
            <div className="atlas-plane" style={{ transform }} onClick={place}>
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
            <button type="button" onClick={reset}>{T.reset}</button>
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
