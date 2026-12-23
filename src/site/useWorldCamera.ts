/**
 * Камера интерактивной Карты мира:
 * свободное панорамирование мышью/пальцем, масштабирование pinch/колесом,
 * плавные перелёты к текущему уроку и общему виду без принудительного сброса
 * после завершения уроков.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

export const CAMERA_MIN_SCALE = 0.16;
export const CAMERA_MAX_SCALE = 2.05;
const CAMERA_SESSION_KEY = 'slonolingo.worldCamera.v1';

export function fitWorldScale(
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
  pad = 24,
): number {
  if (vw <= 0 || vh <= 0 || worldW <= 0 || worldH <= 0) return 0.6;
  const sx = Math.max(100, vw - pad * 2) / worldW;
  const sy = Math.max(100, vh - pad * 2) / worldH;
  return Math.max(CAMERA_MIN_SCALE, Math.min(1.0, Math.min(sx, sy)));
}

export function clampCamera(
  cam: CameraState,
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
  minScale = CAMERA_MIN_SCALE,
  maxScale = CAMERA_MAX_SCALE,
): CameraState {
  const scale = Math.max(minScale, Math.min(maxScale, cam.scale));
  const sw = worldW * scale;
  const sh = worldH * scale;
  const margin = Math.min(180, Math.min(vw, vh) * 0.28);

  let x: number;
  if (sw <= vw) {
    x = (vw - sw) / 2;
  } else {
    x = Math.max(vw - sw - margin, Math.min(margin, cam.x));
  }

  let y: number;
  if (sh <= vh) {
    y = (vh - sh) / 2;
  } else {
    y = Math.max(vh - sh - margin, Math.min(margin, cam.y));
  }

  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    scale: Math.round(scale * 1000) / 1000,
  };
}

export function centerCameraOnPoint(
  px: number,
  py: number,
  scale: number,
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
): CameraState {
  return clampCamera(
    {
      x: vw / 2 - px * scale,
      y: vh / 2 - py * scale,
      scale,
    },
    vw,
    vh,
    worldW,
    worldH,
  );
}

export function zoomCameraAroundPoint(
  cam: CameraState,
  factor: number,
  pivotX: number,
  pivotY: number,
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
  minScale = CAMERA_MIN_SCALE,
  maxScale = CAMERA_MAX_SCALE,
): CameraState {
  const nextScale = Math.max(minScale, Math.min(maxScale, cam.scale * factor));
  const k = nextScale / cam.scale;
  return clampCamera(
    {
      x: pivotX - (pivotX - cam.x) * k,
      y: pivotY - (pivotY - cam.y) * k,
      scale: nextScale,
    },
    vw,
    vh,
    worldW,
    worldH,
    minScale,
    maxScale,
  );
}

function readSavedCamera(): CameraState | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(CAMERA_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CameraState>;
    if (
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number' &&
      typeof parsed.scale === 'number' &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y) &&
      Number.isFinite(parsed.scale)
    ) {
      return { x: parsed.x, y: parsed.y, scale: parsed.scale };
    }
  } catch {
    /* ignore */
  }
  return null;
}

function saveCamera(cam: CameraState): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(CAMERA_SESSION_KEY, JSON.stringify(cam));
  } catch {
    /* ignore */
  }
}

export interface UseWorldCameraOptions {
  worldWidth: number;
  worldHeight: number;
  initialTarget: { x: number; y: number } | null;
}

export function useWorldCamera({ worldWidth, worldHeight, initialTarget }: UseWorldCameraOptions) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [camera, setCamera] = useState<CameraState>({ x: 0, y: 0, scale: 0.72 });
  const [animating, setAnimating] = useState(false);
  const [ready, setReady] = useState(false);

  const camRef = useRef(camera);
  camRef.current = camera;

  const worldRef = useRef({ w: worldWidth, h: worldHeight });
  worldRef.current = { w: worldWidth, h: worldHeight };

  const initializedRef = useRef(false);
  const userMovedRef = useRef(false);
  const draggedRef = useRef(false);
  const animTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const startsRef = useRef(new Map<number, { x: number; y: number }>());

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scheduleSave = useCallback((next: CameraState) => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => saveCamera(next), 120);
  }, []);

  const commit = useCallback(
    (next: CameraState, smooth = false) => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      const doSmooth = smooth && !prefersReducedMotion();
      setAnimating(doSmooth);
      setCamera(next);
      camRef.current = next;
      scheduleSave(next);
      if (doSmooth) {
        animTimerRef.current = window.setTimeout(() => {
          setAnimating(false);
          animTimerRef.current = null;
        }, 440);
      }
    },
    [scheduleSave],
  );

  // Первоначальное позиционирование: восстанавливаем ручную позицию при возврате из урока,
  // иначе плавно ставим камеру на текущий урок.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || initializedRef.current) return;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    if (vw <= 0 || vh <= 0) return;

    initializedRef.current = true;
    const saved = readSavedCamera();
    if (saved) {
      userMovedRef.current = true;
      commit(clampCamera(saved, vw, vh, worldWidth, worldHeight), false);
      setReady(true);
      return;
    }

    const comfortScale = vw < 640 ? 0.68 : vw < 1100 ? 0.8 : 0.9;
    const target = initialTarget ?? { x: worldWidth * 0.35, y: Math.min(worldHeight * 0.25, 560) };
    // Смещаем чуть вправо от узла, чтобы сразу было видно и реку/озеро, и ветвь.
    const next = centerCameraOnPoint(target.x + (vw < 640 ? 40 : 120), target.y + 40, comfortScale, vw, vh, worldWidth, worldHeight);
    commit(next, false);
    setReady(true);
  }, [worldWidth, worldHeight, initialTarget, commit]);

  // При повороте экрана или ресайзе окна сохраняем центр и пережимаем границы без сброса на старт.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let prevW = el.clientWidth;
    let prevH = el.clientHeight;
    const ro = new ResizeObserver(() => {
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      if (vw <= 0 || vh <= 0 || (vw === prevW && vh === prevH)) return;
      const prev = camRef.current;
      const worldCenterX = (prevW / 2 - prev.x) / prev.scale;
      const worldCenterY = (prevH / 2 - prev.y) / prev.scale;
      prevW = vw;
      prevH = vh;
      const next = centerCameraOnPoint(
        worldCenterX,
        worldCenterY,
        prev.scale,
        vw,
        vh,
        worldRef.current.w,
        worldRef.current.h,
      );
      commit(next, false);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [commit]);

  // Масштабирование колёсиком мыши / трекпадом (non-passive, чтобы не скроллить страницу).
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      userMovedRef.current = true;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      // Мягкий коэффициент, хорошо работающий и для мыши, и для pinch-жеста трекпада.
      const delta = Math.max(-140, Math.min(140, e.deltaY));
      const factor = Math.exp(-delta * (e.ctrlKey ? 0.0085 : 0.0018));
      const next = zoomCameraAroundPoint(
        camRef.current,
        factor,
        px,
        py,
        el.clientWidth,
        el.clientHeight,
        worldRef.current.w,
        worldRef.current.h,
      );
      commit(next, false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [commit]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    // Игнорируем правую кнопку мыши.
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Не перехватываем клики по кнопкам/ссылкам интерфейса поверх карты.
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, .wm-pop, .wm-hud-controls')) {
      return;
    }
    if (pointersRef.current.size === 0) draggedRef.current = false;
    const pt = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, pt);
    startsRef.current.set(e.pointerId, pt);
  }, []);

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const prev = pointersRef.current.get(e.pointerId);
      const el = viewportRef.current;
      if (!prev || !el) return;

      const nextPt = { x: e.clientX, y: e.clientY };
      const otherEntry = [...pointersRef.current.entries()].find(([id]) => id !== e.pointerId);
      const other = otherEntry?.[1];

      if (!other) {
        const start = startsRef.current.get(e.pointerId) ?? prev;
        if (!draggedRef.current && Math.hypot(nextPt.x - start.x, nextPt.y - start.y) < 6) {
          return;
        }
      }

      if (!draggedRef.current) {
        draggedRef.current = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      userMovedRef.current = true;
      pointersRef.current.set(e.pointerId, nextPt);

      if (other) {
        const rect = el.getBoundingClientRect();
        const prevDist = Math.hypot(prev.x - other.x, prev.y - other.y);
        const nextDist = Math.hypot(nextPt.x - other.x, nextPt.y - other.y);
        if (prevDist > 0) {
          const midX = (nextPt.x + other.x) / 2 - rect.left;
          const midY = (nextPt.y + other.y) / 2 - rect.top;
          const zoomed = zoomCameraAroundPoint(
            camRef.current,
            nextDist / prevDist,
            midX,
            midY,
            el.clientWidth,
            el.clientHeight,
            worldRef.current.w,
            worldRef.current.h,
          );
          commit(zoomed, false);
        }
      } else {
        const dx = nextPt.x - prev.x;
        const dy = nextPt.y - prev.y;
        const panned = clampCamera(
          { ...camRef.current, x: camRef.current.x + dx, y: camRef.current.y + dy },
          el.clientWidth,
          el.clientHeight,
          worldRef.current.w,
          worldRef.current.h,
        );
        commit(panned, false);
      }
    },
    [commit],
  );

  const onPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    startsRef.current.delete(e.pointerId);
    const el = viewportRef.current;
    if (el) {
      try {
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const focusPoint = useCallback(
    (x: number, y: number, preferredScale?: number, smooth = true) => {
      const el = viewportRef.current;
      if (!el) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      const scale = preferredScale ?? (vw < 640 ? 0.72 : vw < 1100 ? 0.84 : 0.94);
      commit(centerCameraOnPoint(x, y, scale, vw, vh, worldRef.current.w, worldRef.current.h), smooth);
    },
    [commit],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const el = viewportRef.current;
      if (!el) return;
      userMovedRef.current = true;
      commit(
        zoomCameraAroundPoint(
          camRef.current,
          factor,
          el.clientWidth / 2,
          el.clientHeight / 2,
          el.clientWidth,
          el.clientHeight,
          worldRef.current.w,
          worldRef.current.h,
        ),
        true,
      );
    },
    [commit],
  );

  const fitOverview = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    userMovedRef.current = true;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    // Оставляем безопасные отступы под верхнюю плашку и нижний док вкладок.
    const padX = vw < 640 ? 16 : 36;
    const padTop = 86;
    const padBottom = 104;
    const usableW = Math.max(120, vw - padX * 2);
    const usableH = Math.max(120, vh - padTop - padBottom);
    const scale = Math.max(
      CAMERA_MIN_SCALE,
      Math.min(1.0, Math.min(usableW / worldRef.current.w, usableH / worldRef.current.h)),
    );
    const sw = worldRef.current.w * scale;
    const sh = worldRef.current.h * scale;
    const x = (vw - sw) / 2;
    const y = padTop + (usableH - sh) / 2;
    commit({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, scale: Math.round(scale * 1000) / 1000 }, true);
  }, [commit]);

  const panBy = useCallback(
    (dx: number, dy: number) => {
      const el = viewportRef.current;
      if (!el) return;
      userMovedRef.current = true;
      commit(
        clampCamera(
          { ...camRef.current, x: camRef.current.x + dx, y: camRef.current.y + dy },
          el.clientWidth,
          el.clientHeight,
          worldRef.current.w,
          worldRef.current.h,
        ),
        true,
      );
    },
    [commit],
  );

  return {
    viewportRef,
    camera,
    ready,
    animating,
    draggedRef,
    userMovedRef,
    focusPoint,
    zoomBy,
    fitOverview,
    panBy,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
    transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
  };
}
