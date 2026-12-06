/** Значки интерфейса: чистый вектор, без внешних картинок. */
import type { ReactNode } from 'react';

const S = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const IconPath = ({ size }: { size?: number }) => <S size={size}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></S>;
export const IconReview = ({ size }: { size?: number }) => <S size={size}><path d="M4 12a8 8 0 0 1 14-5.3L20 9" /><path d="M20 4v5h-5" /><path d="M20 12a8 8 0 0 1-14 5.3L4 15" /><path d="M4 20v-5h5" /></S>;
export const IconLibrary = ({ size }: { size?: number }) => <S size={size}><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /><path d="M9 7h6" /></S>;
export const IconPractice = ({ size }: { size?: number }) => <S size={size}><path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12" /></S>;
export const IconProfile = ({ size }: { size?: number }) => <S size={size}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></S>;
export const IconList = ({ size }: { size?: number }) => <S size={size}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></S>;
export const IconFlame = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" fill="currentColor" /></svg>;
export const IconStar = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" /></svg>;
export const IconBook = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z" fill="currentColor" /><path d="M12 6v13.5" stroke="var(--node-bg, #000)" strokeWidth="1.5" /></svg>;
export const IconCards = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="13" rx="2.5" fill="currentColor" opacity=".55" /><rect x="8" y="4" width="13" height="13" rx="2.5" fill="currentColor" /></svg>;
export const IconTrophy = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
export const IconLock = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
export const IconCheck = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.5 4.500L19 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const IconBolt = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor" /></svg>;
export const IconMistake = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M12 7v6M12 16.500v.5" stroke="var(--on-chip,#fff)" strokeWidth="2.5" strokeLinecap="round" /></svg>;

/** Слонёнок-проводник: позы с листа персонажа (`public/mascot`). Картинка декоративная, подписи у неё нет. */
export type Pose = 'front' | 'threeq' | 'side' | 'joy' | 'curious' | 'thinking' | 'surprise' | 'sad' | 'hello' | 'explain' | 'congrats' | 'onward';

/** `idle` — дыхание по кругу; `enter` — появление с пружинкой, затем дыхание; `cheer` — радостный подскок; `wobble` — покачивание; `none` — без движения. */
export type MascotAnim = 'idle' | 'enter' | 'cheer' | 'wobble' | 'none';

/** Позы, разрезанные на слои (`scripts/mascot/split-puppet.py`): ухо и хвост двигаются отдельно от тела. Слои — полноразмерные WebP той же сетки, что и поза. */
const PUPPETS: Partial<Record<Pose, { w: number; h: number }>> = { joy: { w: 331, h: 380 } };

/** Картинка лежит внутри обёртки: движется и отбрасывает контур обёртка, поэтому анимация не пересчитывает filter. */
export function Mascot({ pose = 'hello', size = 120, anim = 'idle' }: { pose?: Pose; size?: number; anim?: MascotAnim }) {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const puppet = PUPPETS[pose];
  if (puppet) {
    const layer = (name: string) => <img className={`puppet-layer puppet-${name}`} src={`${base}mascot/puppet/${pose}-${name}.webp`} alt="" decoding="async" draggable={false} />;
    return (
      <span className="mascot" data-anim={anim}>
        <span className="puppet" style={{ height: size, width: (size * puppet.w) / puppet.h }}>{layer('base')}{layer('tail')}{layer('ear')}</span>
      </span>
    );
  }
  return (
    <span className="mascot" data-anim={anim}>
      <img className="mascot-img" src={`${base}mascot/${pose}.webp`} alt="" width={size} height={size} style={{ height: size, width: 'auto', maxWidth: size * 1.4 }} decoding="async" draggable={false} />
    </span>
  );
}
