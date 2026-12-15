/** Lottie-сцена: подгружает лёгкий `lottie-web` и JSON только когда сцена показана, поэтому основной бандл не растёт. */
import { useEffect, useRef, useState } from 'react';

type Props = {
  /** Путь к JSON относительно `public/`, например `anim/lab.json`. */
  src: string;
  loop?: boolean;
  autoplay?: boolean;
  /** Ширина сцены в пикселях; высота берётся по `ratio`, поэтому место резервируется до загрузки. */
  size?: number;
  /** Ширина к высоте исходной анимации. */
  ratio?: number;
  className?: string;
};

/** «Меньше движения»: системная настройка или флажок, который станция ставит внутри Research Station (src/app/embed.ts). */
function wantsReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('ers-reduced-motion');
}

/** Декоративная анимация без подписи. Сбой загрузки молча убирает сцену. При «меньше движения» показывает первый кадр без воспроизведения. */
export function LottieScene({ src, loop = true, autoplay = true, size = 240, ratio = 1, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let dead = false;
    let anim: import('lottie-web').AnimationItem | undefined;
    let watcher: IntersectionObserver | undefined;
    const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
    (async () => {
      try {
        const [mod, res] = await Promise.all([import('lottie-web/build/player/lottie_light'), fetch(`${base}${src}`)]);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (dead) return;
        const still = wantsReducedMotion();
        anim = mod.default.loadAnimation({ container: el, renderer: 'svg', loop, autoplay: autoplay && !still, animationData: data, rendererSettings: { preserveAspectRatio: 'xMidYMid meet' } });
        if (still) { anim.goToAndStop(0, true); return; }
        // Пока сцена вне экрана, она стоит: не тратим процессор на невидимое.
        watcher = new IntersectionObserver(([e]) => { if (!anim) return; if (e!.isIntersecting) { if (autoplay) anim.play(); } else anim.pause(); });
        watcher.observe(el);
      } catch {
        if (!dead) setFailed(true);
      }
    })();
    return () => { dead = true; watcher?.disconnect(); anim?.destroy(); };
  }, [src, loop, autoplay]);

  if (failed) return null;
  return <div ref={box} className={`lottie-scene${className ? ` ${className}` : ''}`} style={{ width: size, maxWidth: '100%', aspectRatio: String(ratio) }} aria-hidden="true" />;
}
