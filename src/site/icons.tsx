/** Значки интерфейса: чистый вектор, без внешних картинок. */
import type { ReactNode } from 'react';

const S = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

/** Значки меню — рисунки проекта (сделаны нейросетью), лежат в public/img/nav. */
const navImg = (name: string, size: number) => <img className="nav-ico" src={`${import.meta.env.BASE_URL}img/nav/${name}.png`} width={size} height={size} alt="" />;

export const IconPath = ({ size = 24 }: { size?: number }) => (
  <svg
    className="nav-ico"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 19l-5 2V6l5-2 6 2 5-2v15l-5 2-6-2z" />
    <path d="M9 4v15M15 6v15" />
    <path d="M12 10.5c1.1 0 1.8.6 1.8 1.4 0 1.1-1.8 1.5-1.8 2.6" strokeWidth="1.9" />
  </svg>
);

export const IconReview = ({ size = 28 }: { size?: number }) => navImg('review', size);

export const IconLibrary = ({ size = 24 }: { size?: number }) => (
  <svg
    className="nav-ico"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 5.5C5.2 4.3 8.1 4.3 12 6c3.9-1.7 6.8-1.7 9-.5V19c-2.2-1.2-5.1-1.2-9 .5-3.9-1.7-6.8-1.7-9-.5V5.5z" />
    <path d="M12 6v13.5" />
    <path d="M6.2 9.2c1.1-.3 2.3-.2 3.3.2M6.2 12.6c1.1-.3 2.3-.2 3.3.2M14.5 9.4c1-.4 2.2-.5 3.3-.2M14.5 12.8c1-.4 2.2-.5 3.3-.2" strokeWidth="1.6" />
  </svg>
);

export const IconCourses = ({ size = 28 }: { size?: number }) => navImg('courses', size);

export const IconQuests = ({ size = 28 }: { size?: number }) => navImg('quests', size);

export const IconLeague = ({ size = 28 }: { size?: number }) => navImg('league', size);
export const IconList = ({ size }: { size?: number }) => <S size={size}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></S>;
export const IconFlame = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" fill="currentColor" /></svg>;
export const IconStar = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" /></svg>;
export const IconBook = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z" fill="currentColor" /><path d="M12 6v13.5" stroke="var(--node-bg, #000)" strokeWidth="1.5" /></svg>;
export const IconCards = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="13" rx="2.5" fill="currentColor" opacity=".55" /><rect x="8" y="4" width="13" height="13" rx="2.5" fill="currentColor" /></svg>;
export const IconTrophy = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
export const IconLock = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
export const IconUnlock = ({ size = 18 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 7.6-1.7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
export const IconCheck = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.5 4.500L19 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const IconCross = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>;
export const IconBolt = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor" /></svg>;
export const IconMistake = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M12 7v6M12 16.500v.5" stroke="var(--on-chip,#fff)" strokeWidth="2.5" strokeLinecap="round" /></svg>;
export const IconSoundOn = ({ size = 18 }: { size?: number }) => <S size={size}><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></S>;
export const IconSoundOff = ({ size = 18 }: { size?: number }) => <S size={size}><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M22 9l-6 6M16 9l6 6" /></S>;
export const IconNotes = ({ size = 18 }: { size?: number }) => <S size={size}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /><path d="M8 7h8M8 11h6" /></S>;
export const IconArrowLeft = ({ size = 16 }: { size?: number }) => <S size={size}><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></S>;
export const IconGuidebook = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <rect x="6" y="3" width="14" height="18" rx="3" fill="currentColor" />
    <path d="M4 7.5h4M4 12h4M4 16.5h4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M10.5 8.5h6M10.5 12h6M10.5 15.5h4" stroke="var(--unit, #2e5a44)" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const IconSun = ({ size = 18 }: { size?: number }) => (
  <S size={size}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </S>
);
export const IconMoon = ({ size = 18 }: { size?: number }) => (
  <S size={size}>
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </S>
);

export const IconSettings = ({ size = 18 }: { size?: number }) => (
  <S size={size}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </S>
);

export const IconChevronDown = ({ size = 16 }: { size?: number }) => (
  <S size={size}>
    <path d="M6 9l6 6 6-6" />
  </S>
);

export const IconCourseBadge = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="3.5" width="19" height="17" rx="4.5" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="2" />
    <path d="M8.5 14.5c0-2.5 1.5-4.5 3.8-4.5 2 0 3.2 1.4 3.2 3.3 0 1.4.7 2.2 1.6 2.2.7 0 1.1-.4 1.2-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="11" cy="11.5" r="1" fill="currentColor" />
    <path d="M7.2 10.2c-1.4 0-2.2 1.1-2.2 2.5 0 1.3.7 2.3 1.9 2.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const LogoSlonovet = ({ height = 32 }: { height?: number }) => (
  <svg
    width={Math.round((height * 142) / 34)}
    height={height}
    viewBox="0 0 142 34"
    fill="none"
    stroke="currentColor"
    strokeWidth="4.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    shapeRendering="geometricPrecision"
    aria-hidden="true"
  >
    <path d="M14.4 13.8C13.2 12.6 11.4 12.3 9.6 12.5C6.8 12.7 5.2 14.3 5.2 16.2C5.2 18.4 7.6 19.3 10.2 19.9C12.8 20.5 15 21.5 15 23.9C15 26.2 12.8 27.7 9.8 27.7C7.6 27.7 5.8 27 4.8 25.9" />
    <path d="M22.8 5.6V27.5" />
    <ellipse cx="36.8" cy="20" rx="6.4" ry="7.6" />
    <path d="M51 12.8V27.5M51 18.4C51 14.1 54 12.4 57.4 12.4C60.9 12.4 63.4 14.4 63.4 18.6V27.5" />
    <ellipse cx="77.4" cy="20" rx="6.4" ry="7.6" />
    <path d="M91 12.8L97 27.4L103 12.8" />
    <path d="M110.2 19.8H122.4C122.4 15.2 120 12.4 116.2 12.4C112.4 12.4 109.9 15.4 109.9 20C109.9 24.8 112.6 27.6 116.7 27.6C119 27.6 120.6 27 121.8 26" />
    <path d="M131.6 6.8V24.1C131.6 26.8 133.2 27.7 136 27.5M127.6 13H135.8" />
  </svg>
);

export { ElephantMascot as Mascot, type MascotAnim, type Pose } from './Mascot';

export const IconChest = ({ size = 64, open = false }: { size?: number; open?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    {open ? <path d="M8 18 12 4h40l4 14z" fill="#b86e00" /> : <path d="M8 28V18c0-6 5-10 10-10h28c5 0 10 4 10 10v10z" fill="#ffc800" />}
    <rect x="8" y="28" width="48" height="28" rx="5" fill="#e0a100" />
    <rect x="13" y="32" width="38" height="19" rx="2" fill="#8a5200" />
    {open && <path d="M14 28c4-8 10-8 18-4 8-5 14-2 18 4z" fill="#ffe34d" />}
    <rect x="8" y="27" width="48" height="7" rx="2" fill="#fff000" />
    <rect x="26" y="24" width="12" height="14" rx="3" fill="#ffd900" />
    <circle cx="32" cy="30" r="2.4" fill="#8a5200" /><rect x="30.8" y="30" width="2.4" height="5" fill="#8a5200" />
  </svg>
);

/** Ряд из пяти звёзд: value 0–5. Заполненные — золотые, пустые приглушены. */
export const Stars5 = ({ value, size = 18 }: { value: number; size?: number }) => {
  const n = Math.min(5, Math.max(0, Math.round(value)));
  return (
    <span className="stars5" title={`${n}/5`} aria-label={`${n} из 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''}><IconStar size={size} /></span>
      ))}
    </span>
  );
};

