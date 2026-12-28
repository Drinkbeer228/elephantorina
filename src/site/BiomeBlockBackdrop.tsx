import { memo, useMemo, type CSSProperties, type MutableRefObject } from 'react';
import {
  computeJungleCorridorBands,
  computeRiverGeometry,
  getBiomeZonePreset,
  isGroundLayerPropKind,
  type BiomeBlockSpec,
} from './biomeBlock';
import { PoolPropArtwork } from './BiomeBlockProps';
import { FarRidges } from './FarRidges';

const SAVANNA_IMG_BASE = `${(import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/')}img/savanna/`;
const SAVANNA_GROUND_TILE = `${SAVANNA_IMG_BASE}savanna_ground_tile_1798113000521.jpg`;
const SAVANNA_CORRIDOR_DAY = `${SAVANNA_IMG_BASE}savanna_corridor_day_1798117127414.jpg`;
const SAVANNA_HORIZON_DAY = `${SAVANNA_IMG_BASE}savanna_horizon_vivid_day_1798115416352.jpg`;
const SAVANNA_WORLD_FLANKS_DAY = `${SAVANNA_IMG_BASE}savanna_world_flanks_day_1798115415299.jpg`;

const JUNGLE_IMG_BASE = `${(import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/')}img/jungle/`;
const JUNGLE_GROUND_TILE_JPG = `${JUNGLE_IMG_BASE}jungle_ground_tile_1798451004325.jpg`;
const JUNGLE_GROUND_TILE_WEBP = `${JUNGLE_IMG_BASE}jungle_ground_tile_1798451004325.webp`;
const JUNGLE_CORRIDOR_DAY_JPG = `${JUNGLE_IMG_BASE}jungle_corridor_day_1798450880396.jpg`;
const JUNGLE_CORRIDOR_DAY_WEBP = `${JUNGLE_IMG_BASE}jungle_corridor_day_1798450880396.webp`;
const JUNGLE_HORIZON_DAY_JPG = `${JUNGLE_IMG_BASE}jungle_horizon_day_1798450883281.jpg`;
const JUNGLE_HORIZON_DAY_WEBP = `${JUNGLE_IMG_BASE}jungle_horizon_day_1798450883281.webp`;
const JUNGLE_WORLD_FLANKS_DAY_JPG = `${JUNGLE_IMG_BASE}jungle_world_flanks_day_1798450883435.jpg`;
const JUNGLE_WORLD_FLANKS_DAY_WEBP = `${JUNGLE_IMG_BASE}jungle_world_flanks_day_1798450883435.webp`;

function webpImageSet(webpUrl: string, jpgUrl: string): string {
  return `image-set(url("${webpUrl}") type("image/webp"), url("${jpgUrl}") type("image/jpeg"))`;
}

export interface BiomeBlockBackdropProps {
  spec: BiomeBlockSpec;
  width: number;
  height: number;
  viewportWidth: number;
  slotRefs: MutableRefObject<Array<HTMLDivElement | null>>;
}

const CORRIDOR_BAND_HEIGHT = 640;
const CORRIDOR_BAND_OVERLAP = 88;
const CORRIDOR_BAND_STRIDE = CORRIDOR_BAND_HEIGHT - CORRIDOR_BAND_OVERLAP;
const CORRIDOR_CROSSFADE_MASK =
  'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 12%, rgba(0,0,0,1) 100%)';
const COMPACT_HORIZON_MASK =
  'radial-gradient(ellipse 54% 96% at 50% 0%, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.44) 52%, rgba(0,0,0,0) 100%)';
const DESKTOP_WASH_MASK =
  'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%)';

/**
 * Автономная подложка одного блока-главы (саванна `unit:slon-1..9` и джунгли `veterinary`):
 * - Дневные палитры саванны и джунглей (совместимы с `DAY_ONLY_THEME = true` и токенами `site.css`).
 * - Мобильные коридоры саванны и джунглей рисуются CSS-слоями с плавным перехлёстом (`backgroundImage`, без `<img>` и `loading="lazy"`),
 *   поверх бесшовного растрового тайла грунта — без швов склейки и без чёрных/пустых кадров при быстром скролле.
 * - На десктопе оба биома используют полноэкранные панорамные фланги и мягкий горизонт, без монолита `JungleScene`.
 * - Фиксированный пул `propPool` (`spec.propPool.size` слотов), управляемый через `slotRefs` и `transform`.
 */
export const BiomeBlockBackdrop = memo(function BiomeBlockBackdrop({
  spec,
  width,
  height,
  viewportWidth,
  slotRefs,
}: BiomeBlockBackdropProps) {
  const isSavanna = spec.biome.kind === 'savanna';
  const isJungle = spec.biome.kind === 'jungle';
  const isThemed = isSavanna || isJungle;
  const preset = getBiomeZonePreset(spec.biome.zoneVariant);
  const isCompactWidth = width > 0 && viewportWidth <= 480;

  const backdropStyle = useMemo(() => {
    if (isJungle) {
      return {
        ['--jf-ground-tile-fallback' as string]: `url("${JUNGLE_GROUND_TILE_JPG}")`,
        ['--jf-ground-tile-url' as string]: webpImageSet(JUNGLE_GROUND_TILE_WEBP, JUNGLE_GROUND_TILE_JPG),
        backgroundColor: isCompactWidth ? 'var(--jf-canopy-bg, #2b6b42)' : undefined,
      } as CSSProperties;
    }
    return {
      ['--sv-ground-tile-url' as string]: `url("${SAVANNA_GROUND_TILE}")`,
      backgroundColor: isCompactWidth ? 'var(--jf-canopy-bg)' : undefined,
    } as CSSProperties;
  }, [isJungle, isCompactWidth]);

  const savannaCorridorBandCount = useMemo(() => {
    if (!isSavanna || !isCompactWidth || height <= 0) return 0;
    return Math.max(1, Math.ceil((height - CORRIDOR_BAND_OVERLAP) / CORRIDOR_BAND_STRIDE));
  }, [isSavanna, isCompactWidth, height]);

  const jungleCorridorBands = useMemo(() => {
    if (!isJungle || !isCompactWidth || height <= 0) return [];
    return computeJungleCorridorBands(height);
  }, [isJungle, isCompactWidth, height]);

  const river = useMemo(() => {
    if (!isThemed || width <= 0 || height <= 0) return null;
    return computeRiverGeometry({
      width,
      height,
      viewportWidth,
      isJungle,
      isFinalBlock: spec.nextTarget === null,
    });
  }, [isThemed, isJungle, width, height, viewportWidth, spec.nextTarget]);

  const water = preset.water;

  return (
    <>
      {/* Десктопный дневной фон саванны (совместим с правилами site.css для >= 481px и DAY_ONLY_THEME = true). */}
      {isSavanna && (
        <>
          <div className="savanna-world-backdrop" aria-hidden="true">
            <img
              src={SAVANNA_WORLD_FLANKS_DAY}
              alt=""
              className="savanna-world-flanks is-day"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
            />
            <div className="savanna-world-atmosphere" />
          </div>
          {preset.showTopVista && (
            <div className="savanna-world-top-vista" aria-hidden="true">
              <img
                src={SAVANNA_HORIZON_DAY}
                alt=""
                className="savanna-world-horizon is-day"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
        </>
      )}

      {/* Десктопный дневной панорамный мир джунглей (паритет с саванной: фланги + утренний полог горизонта, WebP + JPG фолбэк). */}
      {isJungle && (
        <>
          <div className="jungle-world-backdrop" data-zone-variant={preset.variant} aria-hidden="true">
            <picture style={{ display: 'contents' }}>
              <source srcSet={JUNGLE_WORLD_FLANKS_DAY_WEBP} type="image/webp" />
              <img
                src={JUNGLE_WORLD_FLANKS_DAY_JPG}
                alt=""
                className="jungle-world-flanks is-day"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </picture>
            <div className="jungle-world-atmosphere" />
          </div>
          {preset.showTopVista && (
            <div className="jungle-world-top-vista" aria-hidden="true">
              <picture style={{ display: 'contents' }}>
                <source srcSet={JUNGLE_HORIZON_DAY_WEBP} type="image/webp" />
                <img
                  src={JUNGLE_HORIZON_DAY_JPG}
                  alt=""
                  className="jungle-world-horizon is-day"
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              </picture>
            </div>
          )}
        </>
      )}

      {/* Лёгкая автономная подложка одного блока (без 4000-строчной сквозной JungleScene). */}
      <div className="jungle-backdrop" style={backdropStyle} aria-hidden="true">
        {/* Мобильный коридор саванны: CSS-полосы с мягким перехлёстом поверх var(--jf-canopy-bg), 0 lazy <img>. */}
        {isSavanna && isCompactWidth && savannaCorridorBandCount > 0 && (
          <div
            data-testid="savanna-corridor-layer"
            style={{
              position: 'absolute',
              inset: 0,
              overflow: 'hidden',
              opacity: preset.corridorOpacity,
              contain: 'paint',
              pointerEvents: 'none',
            }}
          >
            {Array.from({ length: savannaCorridorBandCount }, (_, idx) => (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: idx * CORRIDOR_BAND_STRIDE,
                  height: CORRIDOR_BAND_HEIGHT,
                  backgroundImage: `url("${SAVANNA_CORRIDOR_DAY}")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'center top',
                  backgroundSize: '100% 100%',
                  transform: idx % 2 === 1 ? 'scaleX(-1) translateZ(0)' : 'translateZ(0)',
                  backfaceVisibility: 'hidden',
                  WebkitMaskImage: idx > 0 ? CORRIDOR_CROSSFADE_MASK : undefined,
                  maskImage: idx > 0 ? CORRIDOR_CROSSFADE_MASK : undefined,
                  pointerEvents: 'none',
                }}
              />
            ))}
          </div>
        )}

        {/* Мобильный коридор джунглей: бесшовные CSS-полосы (WebP + JPG фолбэк) без повторного неба и двойного фона. */}
        {isJungle && isCompactWidth && jungleCorridorBands.length > 0 && (
          <div
            data-testid="jungle-corridor-layer"
            style={{
              position: 'absolute',
              inset: 0,
              overflow: 'hidden',
              opacity: preset.corridorOpacity,
              contain: 'paint',
              pointerEvents: 'none',
            }}
          >
            {jungleCorridorBands.map((band) => {
              const bandMask =
                band.fadeCompletePct > 0
                  ? `linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) ${Math.round(band.fadeCompletePct * 0.46)}%, rgba(0,0,0,1) ${band.fadeCompletePct}%, rgba(0,0,0,1) 100%)`
                  : undefined;
              return (
                <div
                  key={band.index}
                  className="jungle-corridor-band"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: band.top,
                    height: band.height,
                    ['--jf-band-fallback' as string]: `url("${JUNGLE_CORRIDOR_DAY_JPG}")`,
                    ['--jf-band-img' as string]: webpImageSet(JUNGLE_CORRIDOR_DAY_WEBP, JUNGLE_CORRIDOR_DAY_JPG),
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: band.cropTopSky ? 'center bottom' : 'center top',
                    backgroundSize: band.cropTopSky ? '100% 138%' : '100% 100%',
                    transform: band.flipX ? 'scaleX(-1) translateZ(0)' : 'translateZ(0)',
                    backfaceVisibility: 'hidden',
                    WebkitMaskImage: bandMask,
                    maskImage: bandMask,
                    pointerEvents: 'none',
                  } as CSSProperties}
                />
              );
            })}
          </div>
        )}

        {/* Дальний утренний горизонт джунглей: мягко подсвечивает только центральный просвет полога, не просвечивая сквозь боковые стволы. */}
        {isJungle && isCompactWidth && preset.showTopVista && (
          <div
            data-testid="jungle-compact-vista"
            className="jungle-compact-vista"
            style={{
              position: 'absolute',
              inset: '0 0 auto 0',
              height: 148,
              ['--jf-vista-fallback' as string]: `url("${JUNGLE_HORIZON_DAY_JPG}")`,
              ['--jf-vista-img' as string]: webpImageSet(JUNGLE_HORIZON_DAY_WEBP, JUNGLE_HORIZON_DAY_JPG),
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'center 28%',
              backgroundSize: 'cover',
              opacity: preset.variant === 'jungle-clearing' ? 0.34 : 0.28,
              WebkitMaskImage: COMPACT_HORIZON_MASK,
              maskImage: COMPACT_HORIZON_MASK,
              pointerEvents: 'none',
            } as CSSProperties}
          />
        )}

        {/* Зональная тонировка саванны (`unit:slon-2..9`) и джунглей (`jungle-entry`, `jungle-deep`, `jungle-clearing`). */}
        {isThemed && preset.washGradient && (
          <div
            data-testid="biome-zone-wash"
            data-zone-variant={preset.variant}
            style={{
              position: 'absolute',
              inset: 0,
              background: preset.washGradient,
              opacity: !isCompactWidth ? preset.washOpacity * (isJungle ? 0.52 : 0.45) : preset.washOpacity,
              WebkitMaskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              maskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Фланговая глубина полога джунглей: мягкие теневые кроны по краям и ясная центральная просека. */}
        {isJungle && (
          <div
            data-testid="jungle-canopy-depth"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                preset.variant === 'jungle-deep'
                  ? 'radial-gradient(ellipse 36% 24% at 0% 18%, rgba(12,38,22,0.46) 0%, transparent 72%), radial-gradient(ellipse 38% 26% at 100% 42%, rgba(12,38,22,0.44) 0%, transparent 72%), radial-gradient(ellipse 36% 24% at 0% 72%, rgba(12,38,22,0.42) 0%, transparent 72%), linear-gradient(90deg, rgba(12,38,22,0.38) 0%, rgba(18,52,32,0.14) 16%, rgba(18,52,32,0) 32%, rgba(18,52,32,0) 68%, rgba(18,52,32,0.14) 84%, rgba(12,38,22,0.38) 100%)'
                  : 'radial-gradient(ellipse 34% 22% at 0% 22%, rgba(16,46,28,0.28) 0%, transparent 72%), radial-gradient(ellipse 34% 24% at 100% 56%, rgba(16,46,28,0.26) 0%, transparent 72%), linear-gradient(90deg, rgba(16,46,28,0.26) 0%, rgba(24,66,41,0.08) 15%, rgba(24,66,41,0) 30%, rgba(24,66,41,0) 70%, rgba(24,66,41,0.08) 85%, rgba(16,46,28,0.26) 100%)',
              opacity: !isCompactWidth ? 0.45 : 1,
              WebkitMaskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              maskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Солнечные лучи и пятнистые просветы сквозь полог (`jungle-entry`, `jungle-clearing`). */}
        {isJungle && preset.showSunbeams && (
          <div
            data-testid="jungle-sunbeams"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                preset.variant === 'jungle-clearing'
                  ? 'radial-gradient(ellipse 46% 18% at 50% 24%, rgba(232,248,176,0.34) 0%, transparent 72%), radial-gradient(ellipse 42% 20% at 52% 66%, rgba(228,245,168,0.28) 0%, transparent 72%), linear-gradient(124deg, transparent 10%, var(--jf-beam, #e4f5a8) 21%, transparent 33%, transparent 56%, var(--jf-beam, #e4f5a8) 67%, transparent 79%)'
                  : 'radial-gradient(ellipse 38% 16% at 48% 18%, rgba(228,245,168,0.24) 0%, transparent 74%), linear-gradient(124deg, transparent 12%, var(--jf-beam, #e4f5a8) 22%, transparent 34%, transparent 58%, var(--jf-beam, #e4f5a8) 68%, transparent 80%)',
              opacity: preset.variant === 'jungle-clearing' ? (isCompactWidth ? 0.24 : 0.2) : isCompactWidth ? 0.18 : 0.14,
              WebkitMaskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              maskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Мягкая приземная дымка глубокого леса (`jungle-deep`) для перспективы без потери читаемости узлов. */}
        {isJungle && preset.showGroundMist && (
          <div
            data-testid="jungle-mist"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(ellipse 74% 16% at 50% 38%, var(--jf-mist-color, rgba(232,248,236,.44)) 0%, transparent 74%), radial-gradient(ellipse 78% 18% at 50% 78%, var(--jf-mist-color, rgba(232,248,236,.44)) 0%, transparent 76%)',
              opacity: isCompactWidth ? 0.24 : 0.18,
              WebkitMaskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              maskImage: !isCompactWidth ? DESKTOP_WASH_MASK : undefined,
              pointerEvents: 'none',
            }}
          />
        )}

        {isThemed && isCompactWidth && (
          <div
            style={{
              position: 'absolute',
              inset: '0 0 auto 0',
              height: preset.compactTopHeight,
              background: preset.compactTopGradient,
              pointerEvents: 'none',
            }}
          />
        )}

        {isThemed && river && width > 0 && height > 0 && (() => {
          const safeId = spec.id.replace(/[^a-zA-Z0-9_-]/g, '_');
          const fadeId = `block-creek-fade-${safeId}`;
          const maskId = `block-creek-mask-${safeId}`;
          const pct = (yVal: number) => `${Math.max(0, Math.min(100, Math.round((yVal / height) * 1000) / 10))}%`;
          return (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width={width}
            height={height}
            preserveAspectRatio="none"
            data-testid="biome-river-svg"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}
          >
            <defs>
              <linearGradient id={fadeId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={height}>
                <stop offset={pct(river.fadeTopStartY)} stopColor="#fff" stopOpacity="0" />
                <stop offset={pct(river.fadeTopEndY)} stopColor="#fff" stopOpacity="1" />
                <stop offset={pct(river.fadeBottomStartY)} stopColor="#fff" stopOpacity="1" />
                <stop offset={pct(river.fadeBottomEndY)} stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
                <rect x="0" y="0" width={width} height={height} fill={`url(#${fadeId})`} />
              </mask>
            </defs>
            <g mask={`url(#${maskId})`}>
              {water.shadowColor && (
                <path
                  d={river.path}
                  transform="translate(0, 3)"
                  fill="none"
                  stroke={water.shadowColor}
                  strokeOpacity={String(
                    isCompactWidth ? (water.shadowOpacityCompact ?? 0.42) : (water.shadowOpacityDesktop ?? 0.38),
                  )}
                  strokeWidth={String(
                    isCompactWidth ? (water.shadowWidthCompact ?? water.bankWidthCompact + 8) : (water.shadowWidthDesktop ?? water.bankWidthDesktop + 10),
                  )}
                  strokeLinecap="round"
                />
              )}
              <path
                d={river.path}
                fill="none"
                stroke={water.bankColor}
                strokeOpacity={String(isCompactWidth ? water.bankOpacityCompact : water.bankOpacityDesktop)}
                strokeWidth={String(isCompactWidth ? water.bankWidthCompact : water.bankWidthDesktop)}
                strokeLinecap="round"
              />
              <path
                d={river.path}
                fill="none"
                stroke={water.waterColor}
                strokeOpacity={String(isCompactWidth ? water.waterOpacityCompact : water.waterOpacityDesktop)}
                strokeWidth={String(isCompactWidth ? water.waterWidthCompact : water.waterWidthDesktop)}
                strokeLinecap="round"
              />
              <path
                d={river.path}
                fill="none"
                stroke={water.midColor}
                strokeOpacity={String(isCompactWidth ? water.midOpacityCompact : water.midOpacityDesktop)}
                strokeWidth={String(isCompactWidth ? water.midWidthCompact : water.midWidthDesktop)}
                strokeLinecap="round"
              />
              <path
                d={river.path}
                fill="none"
                stroke={water.glintColor}
                strokeOpacity={String(isCompactWidth ? water.glintOpacityCompact : water.glintOpacityDesktop)}
                strokeWidth={String(water.glintWidth)}
                strokeLinecap="round"
                strokeDasharray={isJungle ? '14 48' : '18 42'}
              />
            </g>
          </svg>
          );
        })()}

        {/* Фиксированный пул фоновых объектов: ровно spec.propPool.size слотов, обновление через rAF + transform. */}
        <div
          data-testid="biome-prop-pool"
          data-pool-size={spec.propPool.size}
          style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}
        >
          {spec.propPool.kinds.map((kind, slotIndex) => (
            <div
              key={slotIndex}
              ref={(el) => {
                slotRefs.current[slotIndex] = el;
              }}
              data-prop-slot={slotIndex}
              data-prop-kind={kind}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                zIndex: isGroundLayerPropKind(kind) ? 0 : 1,
                opacity: 0,
                willChange: 'transform',
                transform: 'translate3d(-9999px, -9999px, 0)',
                pointerEvents: 'none',
              }}
            >
              <PoolPropArtwork kind={kind} />
            </div>
          ))}
        </div>
      </div>

      {preset.showFarRidges && <FarRidges biome={spec.biome.kind} />}
    </>
  );
});
