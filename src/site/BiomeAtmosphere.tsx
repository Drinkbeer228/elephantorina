import { memo, useEffect, useRef, useState } from 'react';
import {
  computeParticleAlpha,
  computeSunbeamAlpha,
  createAtmosphereScene,
  resizeAtmosphereScene,
  stepAtmosphereScene,
  type AtmosphereBiome,
  type AtmosphereScene,
} from './biomeAtmosphereModel';

export interface BiomeAtmosphereProps {
  biome: AtmosphereBiome;
  isTransitioning?: boolean;
  transitionRole?: 'incoming' | 'outgoing';
}

const readReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function drawFrame(ctx: CanvasRenderingContext2D, scene: AtmosphereScene, elapsed: number): void {
  const { width, height } = scene;
  ctx.clearRect(0, 0, width, height);

  if (scene.hasCanopyHalo) {
    const rx = Math.max(width * 0.5, 230);
    const a = 0.1 + 0.035 * Math.sin(elapsed * 0.24);
    const g = ctx.createRadialGradient(width * 0.5, height * 0.04, 0, width * 0.5, height * 0.04, rx);
    g.addColorStop(0, `rgba(232,250,184,${a.toFixed(4)})`);
    g.addColorStop(0.52, `rgba(210,242,158,${(a * 0.42).toFixed(4)})`);
    g.addColorStop(1, 'rgba(210,242,158,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, Math.min(height, rx * 1.1));
  }

  for (const beam of scene.sunbeams) {
    const a = computeSunbeamAlpha(beam, elapsed);
    if (a <= 0.002) continue;
    const bw = width * beam.widthRatio;
    const diag = Math.hypot(width, height) * 1.15;
    const [r, g, b] = beam.rgb;
    ctx.save();
    ctx.translate(width * beam.xRatio, -height * 0.08);
    ctx.rotate(-beam.angleRad);
    const grad = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${a.toFixed(4)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(-bw * 0.5, 0, bw, diag);
    ctx.restore();
  }

  for (const p of scene.particles) {
    const a = computeParticleAlpha(p, elapsed, width, height);
    if (a <= 0.004) continue;
    const [r, g, b] = p.rgb;
    if (p.kind === 'glint') {
      const glowR = p.radius * 5.2;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
      halo.addColorStop(0, `rgba(${r},${g},${b},${(a * 0.88).toFixed(4)})`);
      halo.addColorStop(0.45, `rgba(${r},${g},${b},${(a * 0.34).toFixed(4)})`);
      halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(248,255,220,${(a * 0.92).toFixed(4)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (p.kind === 'dust' && p.radius > 1.7) {
      ctx.fillStyle = `rgba(${r},${g},${b},${(a * 0.32).toFixed(4)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(4)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Лёгкий слой живой атмосферы поверх фона биома (между BiomeBlockBackdrop и табличками). */
export const BiomeAtmosphere = memo(function BiomeAtmosphere({
  biome,
  isTransitioning = false,
  transitionRole,
}: BiomeAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const paused = isTransitioning || Boolean(transitionRole);

  useEffect(() => {
    if (reducedMotion || paused) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    const scene = createAtmosphereScene(biome, window.innerWidth || 390, window.innerHeight || 844);

    const syncSize = () => {
      const w = Math.max(1, Math.round(window.innerWidth || 390));
      const h = Math.max(1, Math.round(window.innerHeight || 844));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      resizeAtmosphereScene(scene, w, h);
    };

    const tick = (ts: number) => {
      rafId = 0;
      if (document.hidden) return;
      const dt = lastTs > 0 ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      elapsed += Math.min(0.05, Math.max(0, dt));
      stepAtmosphereScene(scene, dt, elapsed);
      drawFrame(ctx, scene, elapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId || document.hidden) return;
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
      } else {
        start();
      }
    };

    syncSize();
    drawFrame(ctx, scene, 0);
    start();
    window.addEventListener('resize', syncSize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [biome, reducedMotion, paused]);

  if (reducedMotion) return null;

  return (
    <div
      className={`biome-atmosphere${paused ? ' is-transitioning' : ''}`}
      data-testid="biome-atmosphere"
      data-biome={biome}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="biome-atmosphere-canvas" data-testid="biome-atmosphere-canvas" />
    </div>
  );
});
