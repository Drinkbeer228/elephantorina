/** Значки интерфейса: чистый вектор, без внешних картинок. */
import type { ReactNode } from 'react';

const S = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const IconPath = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 14h18v12a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="#ffc800" />
    <path d="M16 14h9v12a3 3 0 0 1-3 3h-6z" fill="#f5a800" opacity=".45" />
    <path d="M4.2 15.6L16 5.2l11.8 10.4" fill="none" stroke="#ff4b4b" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="16" cy="17.5" r="3.4" fill="#78350f" />
    <rect x="14.5" y="23" width="3" height="2.4" rx="1.2" fill="#92400e" />
  </svg>
);

export const IconReview = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M7.5 14A9 9 0 0 1 23 8.8l2 2.2" stroke="#1cb0f6" strokeWidth="3.8" strokeLinecap="round" />
    <path d="M25.5 6.2V12h-5.8" stroke="#1cb0f6" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M24.5 18A9 9 0 0 1 9 23.2L7 21" stroke="#a855f7" strokeWidth="3.8" strokeLinecap="round" />
    <path d="M6.5 25.8V20h5.8" stroke="#a855f7" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconLibrary = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect x="6" y="4" width="20" height="23" rx="3.5" fill="#ff6b4a" />
    <path d="M6 7.5A3.5 3.5 0 0 1 9.5 4H11v23H9.5A3.5 3.5 0 0 1 6 23.5z" fill="#d94226" />
    <rect x="11" y="21.5" width="14" height="4.5" rx="1.5" fill="#fff7e6" />
    <path d="M19 23v6l2.5-1.7L24 29v-6z" fill="#1cb0f6" />
    <rect x="14" y="9" width="8.5" height="2.5" rx="1.25" fill="#ffd8cc" />
    <rect x="14" y="13.5" width="6" height="2.5" rx="1.25" fill="#ffd8cc" />
  </svg>
);

export const IconPractice = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <g transform="rotate(-38 16 16)">
      <rect x="9" y="14" width="14" height="4" rx="2" fill="#7dd3fc" />
      <rect x="4" y="11.5" width="3.5" height="9" rx="1.75" fill="#0ea5e9" />
      <rect x="7" y="9" width="4.5" height="14" rx="2.25" fill="#1cb0f6" />
      <rect x="20.5" y="9" width="4.5" height="14" rx="2.25" fill="#1cb0f6" />
      <rect x="24.5" y="11.5" width="3.5" height="9" rx="1.75" fill="#0ea5e9" />
    </g>
    <circle cx="24" cy="8.5" r="3.4" fill="#ff4b4b" />
  </svg>
);

export const IconProfile = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="13" fill="#334155" />
    <circle cx="8.2" cy="15.5" r="4.8" fill="#7793a1" />
    <circle cx="23.8" cy="15.5" r="4.8" fill="#7793a1" />
    <circle cx="16" cy="16" r="7.4" fill="#90abb9" />
    <circle cx="13.2" cy="14.6" r="2.2" fill="#fff" />
    <circle cx="18.8" cy="14.6" r="2.2" fill="#fff" />
    <circle cx="13.4" cy="14.8" r="1.15" fill="#1e293b" />
    <circle cx="18.6" cy="14.8" r="1.15" fill="#1e293b" />
    <path d="M16 17.2v4.6c0 1.4 1.1 2.2 2.2 1.8" fill="none" stroke="#90abb9" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M16 17.2v4.6c0 1.4 1.1 2.2 2.2 1.8" fill="none" stroke="#647d8c" strokeWidth="1" strokeLinecap="round" opacity=".55" />
  </svg>
);

export const IconCourses = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M4 9l8-3v17l-8 3z" fill="#58cc02" />
    <path d="M12 6l8 3v17l-8-3z" fill="#38bdf8" />
    <path d="M20 9l8-3v17l-8 3z" fill="#2bb673" />
    <path d="M7 18c4-2 7 1 11-1s4-3 7-2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".75" />
    <circle cx="22.5" cy="10.5" r="3" fill="#ffc800" />
  </svg>
);

export const IconQuests = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect x="5" y="10" width="22" height="16" rx="3" fill="#b45309" />
    <rect x="5" y="7" width="22" height="7" rx="3" fill="#d97706" />
    <path d="M5 13h22v2.5H5z" fill="#ffc800" />
    <path d="M5 7h4v19H5zM23 7h4v19h-4z" fill="#ffc800" opacity=".92" />
    <rect x="13" y="11.5" width="6" height="6.5" rx="2" fill="#fde047" />
    <circle cx="16" cy="14.2" r="1.2" fill="#78350f" />
    <path d="M16 14.5v2" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconLeague = ({ size = 28 }: { size?: number }) => (
  <svg className="nav-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 4l10 3.5v8c0 6.8-4.3 11.4-10 13.5-5.7-2.1-10-6.7-10-13.5v-8z" fill="#ffc800" />
    <path d="M9 9.5L22.5 23c2-2 3.5-4.7 3.5-7.5v-3L16 9z" fill="#fde047" opacity=".55" />
    <path d="M16 4l10 3.5v8c0 6.8-4.3 11.4-10 13.5z" fill="#f59e0b" opacity=".2" />
  </svg>
);
export const IconList = ({ size }: { size?: number }) => <S size={size}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></S>;
export const IconFlame = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" fill="currentColor" /></svg>;
export const IconStar = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" /></svg>;
export const IconBook = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z" fill="currentColor" /><path d="M12 6v13.5" stroke="var(--node-bg, #000)" strokeWidth="1.5" /></svg>;
export const IconCards = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="13" rx="2.5" fill="currentColor" opacity=".55" /><rect x="8" y="4" width="13" height="13" rx="2.5" fill="currentColor" /></svg>;
export const IconTrophy = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
export const IconLock = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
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
