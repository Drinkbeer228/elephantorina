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
export const IconCheck = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.5 4.500L19 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const IconBolt = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor" /></svg>;
export const IconMistake = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M12 7v6M12 16.500v.5" stroke="var(--on-chip,#fff)" strokeWidth="2.5" strokeLinecap="round" /></svg>;

/** Слонёнок-проводник: простой вектор в палитре сайта. `mood` меняет глаза и рот. */
export function Mascot({ mood = 'hi', size = 120 }: { mood?: 'hi' | 'think' | 'cheer'; size?: number }) {
  return (
    <svg className="mascot" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="">
      <ellipse cx="60" cy="108" rx="34" ry="6" fill="#000" opacity=".18" />
      <path d="M30 70c0-24 14-40 32-40s32 16 32 40c0 18-12 32-32 32S30 88 30 70z" fill="var(--m-body,#8ea6b0)" />
      <path d="M26 54c-14-4-18 14-8 24 6 6 14 2 16-6z" fill="var(--m-ear,#7a929c)" />
      <path d="M94 54c14-4 18 14 8 24-6 6-14 2-16-6z" fill="var(--m-ear,#7a929c)" />
      <path d="M60 70c-2 14-1 26 8 30 5 2 9-1 9-5 0-3-3-4-5-3-3 1-5-3-4-9z" fill="var(--m-body,#8ea6b0)" stroke="var(--m-line,#5f7882)" strokeWidth="1.5" />
      <path d="M44 88c-3 4-1 9 3 8M76 88c3 4 1 9-3 8" stroke="#f6f1e4" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="48" cy="60" r="6" fill="#fff" /><circle cx="72" cy="60" r="6" fill="#fff" />
      <circle cx={mood === 'think' ? 50 : 48} cy={mood === 'think' ? 58 : 61} r="2.8" fill="#1b2622" /><circle cx={mood === 'think' ? 74 : 72} cy={mood === 'think' ? 58 : 61} r="2.8" fill="#1b2622" />
      {mood === 'cheer' && <path d="M52 76q8 8 16 0" stroke="#1b2622" strokeWidth="2.5" strokeLinecap="round" fill="none" />}
      {mood === 'hi' && <path d="M54 78q6 4 12 0" stroke="#1b2622" strokeWidth="2.2" strokeLinecap="round" fill="none" />}
      {mood === 'think' && <path d="M55 79h10" stroke="#1b2622" strokeWidth="2.2" strokeLinecap="round" />}
    </svg>
  );
}
