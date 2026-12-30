/** Значки интерфейса: чистый вектор, без внешних картинок. */
import type { ReactNode } from 'react';

const S = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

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

export const IconStar = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" /></svg>;
export const IconBook = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z" fill="currentColor" /><path d="M12 6v13.5" stroke="var(--node-bg, #000)" strokeWidth="1.5" /></svg>;
export const IconTrophy = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
export const IconLock = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
export const IconCheck = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.5 4.500L19 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const IconCross = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>;
export const IconNotes = ({ size = 18 }: { size?: number }) => <S size={size}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /><path d="M8 7h8M8 11h6" /></S>;
export const IconArrowLeft = ({ size = 16 }: { size?: number }) => <S size={size}><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></S>;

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

export { ElephantMascot as Mascot, type MascotAnim, type Pose } from './Mascot';

