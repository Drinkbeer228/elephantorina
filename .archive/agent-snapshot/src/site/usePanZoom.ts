import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { clampView, type Point, type View } from '../practice/atlas';

const HOME: View = { scale: 1, x: 0, y: 0 };

/** Масштаб и перетаскивание картинки: щипок, колесо, мышь. `dragged` отличает перетаскивание от нажатия. */
export function usePanZoom(max = 4) {
  const [view, setView] = useState<View>(HOME);
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const starts = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const scaleRef = useRef(view.scale);
  scaleRef.current = view.scale;

  const fit = (v: View) => clampView(v, box.current?.clientWidth ?? 0, box.current?.clientHeight ?? 0, max);

  /** Новый масштаб вокруг точки (cx, cy) внутри окна. */
  const zoom = (factor: number, cx?: number, cy?: number) => {
    const el = box.current;
    if (!el) return;
    const px = cx ?? el.clientWidth / 2, py = cy ?? el.clientHeight / 2;
    setView((v) => {
      const scale = Math.min(max, Math.max(1, v.scale * factor));
      const k = scale / v.scale;
      return fit({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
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

  // Сдвиг хранится в пикселях: после поворота телефона он неверен, поэтому возвращаем всю картинку.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth !== width) { width = el.clientWidth; setView(HOME); }
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const down = (e: ReactPointerEvent) => {
    if (pointers.current.size === 0) dragged.current = false;
    const p = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, p);
    starts.current.set(e.pointerId, p);
  };
  const move = (e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    const el = box.current;
    if (!prev || !el) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    // При масштабе 1× не перехватываем одиночный палец, чтобы страница спокойно прокручивалась на телефоне.
    if (!other && scaleRef.current <= 1) return;
    const start = starts.current.get(e.pointerId) ?? prev;
    // Дрожь пальца до 7 px — всё ещё нажатие.
    if (!dragged.current && !other && Math.hypot(next.x - start.x, next.y - start.y) < 7) return;
    dragged.current = true;
    el.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, next);
    if (other) {
      const r = el.getBoundingClientRect();
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      if (before > 0) zoom(after / before, (next.x + other.x) / 2 - r.left, (next.y + other.y) / 2 - r.top);
    } else {
      setView((v) => fit({ ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y }));
    }
  };
  const up = (e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId);
    starts.current.delete(e.pointerId);
  };

  /** Приблизить и поставить в середину окна точку, заданную в процентах картинки. */
  const focus = (p: Point, scale: number) => {
    const el = box.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    setView(fit({ scale, x: w / 2 - (p.x / 100) * w * scale, y: h / 2 - (p.y / 100) * h * scale }));
  };

  return {
    view, box, dragged, zoom, focus,
    reset: () => setView(HOME),
    handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up },
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
  };
}
