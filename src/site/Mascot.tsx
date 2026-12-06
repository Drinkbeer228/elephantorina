import type { ReactNode } from 'react';

export type Pose =
  | 'front'
  | 'threeq'
  | 'side'
  | 'joy'
  | 'curious'
  | 'thinking'
  | 'surprise'
  | 'sad'
  | 'hello'
  | 'explain'
  | 'congrats'
  | 'onward';

export type MascotAnim = 'idle' | 'enter' | 'cheer' | 'wobble' | 'none';

const TRUNK_PATH: Record<Pose, string> = {
  hello: 'M90 60 C106 60, 118 48, 120 33 C121 26, 114 23, 111 29 C108 37, 102 49, 88 50 Z',
  onward: 'M90 60 C107 60, 120 50, 122 36 C123 29, 116 26, 112 32 C108 40, 101 50, 88 50 Z',
  joy: 'M90 59 C108 58, 120 44, 121 29 C122 22, 115 20, 111 26 C108 35, 101 47, 88 49 Z',
  congrats: 'M90 59 C108 58, 120 44, 121 29 C122 22, 115 20, 111 26 C108 35, 101 47, 88 49 Z',
  explain: 'M90 62 C105 63, 116 55, 117 42 C118 36, 111 34, 108 39 C105 46, 99 52, 88 52 Z',
  curious: 'M90 63 C106 66, 113 58, 111 49 C109 43, 102 44, 103 50 C104 54, 98 55, 88 53 Z',
  thinking: 'M90 63 C102 68, 104 79, 95 81 C89 82, 87 75, 92 73 C95 72, 95 66, 88 55 Z',
  surprise: 'M90 61 C104 61, 114 55, 115 45 C115 39, 109 38, 106 43 C104 49, 98 52, 88 52 Z',
  sad: 'M90 64 C99 71, 101 84, 97 92 C95 96, 88 94, 90 88 C92 81, 91 71, 86 58 Z',
  front: 'M90 63 C102 67, 109 75, 108 84 C107 89, 100 89, 100 83 C100 76, 96 68, 87 56 Z',
  threeq: 'M90 62 C104 65, 113 71, 112 80 C111 85, 104 85, 104 79 C104 72, 98 65, 88 54 Z',
  side: 'M90 62 C105 64, 115 68, 116 76 C116 81, 109 82, 108 76 C107 70, 99 64, 88 54 Z',
};

function Eyes({ pose }: { pose: Pose }) {
  if (pose === 'joy' || pose === 'congrats') {
    return (
      <g className="m-eyes-happy" fill="none" stroke="#263844" strokeWidth="2.8" strokeLinecap="round">
        <path d="M74 47 Q78 41 82 47" />
        <path d="M90 47 Q94 41 98 47" />
      </g>
    );
  }
  const dy = pose === 'thinking' ? -1.4 : pose === 'sad' ? 1.2 : 0;
  const dx = pose === 'thinking' ? 1.2 : 0;
  const r = pose === 'surprise' ? 4.4 : 3.8;
  return (
    <g className="m-eyes">
      <g className="m-eye-l">
        <circle cx={78} cy={46} r={r + 1.2} fill="#fff" />
        <circle cx={78 + dx} cy={46 + dy} r={r - 0.5} fill="#23323d" />
        <circle cx={79.2 + dx} cy={44.6 + dy} r={1.2} fill="#fff" />
      </g>
      <g className="m-eye-r">
        <circle cx={93} cy={46} r={r + 0.8} fill="#fff" />
        <circle cx={93 + dx} cy={46 + dy} r={r - 0.8} fill="#23323d" />
        <circle cx={94 + dx} cy={44.6 + dy} r={1.1} fill="#fff" />
      </g>
    </g>
  );
}

function Brows({ pose }: { pose: Pose }) {
  if (pose === 'sad') {
    return (
      <g fill="none" stroke="#314552" strokeWidth="2.2" strokeLinecap="round">
        <path d="M73 40 L81 38" />
        <path d="M90 38 L98 40" />
      </g>
    );
  }
  if (pose === 'curious' || pose === 'thinking') {
    return (
      <g fill="none" stroke="#314552" strokeWidth="2.2" strokeLinecap="round">
        <path d="M73 39 Q78 36 82 39" />
        <path d="M89 36 Q94 33 98 37" />
      </g>
    );
  }
  if (pose === 'surprise') {
    return (
      <g fill="none" stroke="#314552" strokeWidth="2.2" strokeLinecap="round">
        <path d="M73 36 Q78 33 82 36" />
        <path d="M89 36 Q94 33 98 36" />
      </g>
    );
  }
  return (
    <g fill="none" stroke="#314552" strokeWidth="2.1" strokeLinecap="round">
      <path d="M74 39 Q78 37 82 39" />
      <path d="M90 39 Q94 37 97 39" />
    </g>
  );
}

function Mouth({ pose }: { pose: Pose }) {
  if (pose === 'sad') {
    return <path d="M78 65 Q83 61 88 64" fill="none" stroke="#263844" strokeWidth="2.4" strokeLinecap="round" />;
  }
  if (pose === 'surprise') {
    return <circle cx="84" cy="64" r="3" fill="#e06f72" stroke="#263844" strokeWidth="2.1" />;
  }
  if (pose === 'thinking') {
    return <path d="M78 63 Q83 64 87 62" fill="none" stroke="#263844" strokeWidth="2.3" strokeLinecap="round" />;
  }
  if (pose === 'joy' || pose === 'congrats' || pose === 'hello' || pose === 'onward') {
    return (
      <g>
        <path d="M76 59 Q83 69 90 59 Z" fill="#e57373" stroke="#263844" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M79 62 Q83 66 87 62" fill="#f7a8a8" />
      </g>
    );
  }
  return <path d="M77 60 Q83 66 89 59" fill="none" stroke="#263844" strokeWidth="2.4" strokeLinecap="round" />;
}

function Accents({ pose }: { pose: Pose }): ReactNode {
  if (pose === 'congrats' || pose === 'joy') {
    return (
      <g className="m-sparkles" fill="none" strokeLinecap="round">
        <path d="M118 14 V22 M114 18 H122" stroke="#f59e0b" strokeWidth="2.4" />
        <circle cx="24" cy="28" r="2.6" fill="#34c77b" />
        <circle cx="126" cy="54" r="2.2" fill="#1d9bf0" />
      </g>
    );
  }
  if (pose === 'curious') {
    return (
      <g className="m-spark-q">
        <circle cx="118" cy="26" r="2.2" fill="#1d9bf0" />
        <path d="M114 16 C114 12, 122 12, 122 16 C122 19, 118 19, 118 22" fill="none" stroke="#1d9bf0" strokeWidth="2.3" strokeLinecap="round" />
      </g>
    );
  }
  if (pose === 'thinking') {
    return (
      <g className="m-thought" fill="#94a3b8" opacity=".85">
        <circle cx="109" cy="29" r="2" />
        <circle cx="115" cy="22" r="2.8" />
        <circle cx="122" cy="14" r="3.8" />
      </g>
    );
  }
  return null;
}

export function ElephantMascot({ pose = 'hello', size = 120, anim = 'idle' }: { pose?: Pose; size?: number; anim?: MascotAnim }) {
  const waveLeg = pose === 'hello';
  const strideLeg = pose === 'onward' || pose === 'joy' || pose === 'congrats';
  return (
    <span className="mascot" data-anim={anim} data-pose={pose}>
      <svg
        className="mascot-svg"
        width={size}
        height={size}
        viewBox="0 0 140 132"
        fill="none"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
      >
        <ellipse className="m-shadow" cx="64" cy="121" rx="34" ry="6" fill="rgba(15,23,42,.12)" />

        <Accents pose={pose} />

        {/* Back ear */}
        <g className="m-ear-back">
          <path d="M88 30 C105 18, 121 28, 118 47 C115 62, 102 66, 90 58 Z" fill="#829eab" stroke="#263844" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M92 34 C103 26, 113 33, 111 46 C109 55, 100 58, 92 52 Z" fill="#f5b8b8" />
        </g>

        {/* Tail */}
        <g className="m-tail">
          <path d="M29 84 C19 88, 17 97, 15 103" stroke="#263844" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M15 102 C11 105, 11 111, 15 112 C19 112, 20 106, 15 102 Z" fill="#5e7885" stroke="#263844" strokeWidth="2.2" strokeLinejoin="round" />
        </g>

        {/* Body & legs */}
        <g className="m-body">
          {/* Far legs */}
          <path d="M46 92 L46 113 C46 117, 57 117, 57 113 L57 94" fill="#7793a1" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          {waveLeg ? (
            <path d="M77 82 C88 82, 98 76, 102 69 C105 64, 98 58, 93 63 C89 67, 83 70, 76 70" fill="#8ca7b5" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          ) : strideLeg ? (
            <path d="M76 88 C86 92, 96 99, 98 106 C99 111, 88 114, 85 108 C82 103, 77 99, 72 97" fill="#8ca7b5" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="M74 92 L74 114 C74 118, 86 118, 86 114 L86 92" fill="#7793a1" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* Torso */}
          <path d="M29 79 C28 57, 45 45, 65 48 C83 50, 91 65, 89 83 C87 99, 71 106, 53 105 C38 104, 30 94, 29 79 Z" fill="#90abb9" stroke="#263844" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M44 98 C57 101, 71 98, 79 90" stroke="#76919f" strokeWidth="3" strokeLinecap="round" opacity=".55" />

          {/* Near back leg */}
          <path d="M34 86 L34 115 C34 120, 48 120, 48 115 L48 93" fill="#90abb9" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M36 116 A2 2 0 0 1 40 116 M41 116 A2 2 0 0 1 45 116" stroke="#f5d0c5" strokeWidth="2.6" strokeLinecap="round" />

          {/* Near front leg */}
          <path d="M62 88 L62 116 C62 121, 76 121, 76 116 L76 92" fill="#90abb9" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M64 117 A2 2 0 0 1 68 117 M69 117 A2 2 0 0 1 73 117" stroke="#f5d0c5" strokeWidth="2.6" strokeLinecap="round" />
        </g>

        {/* Head, trunk, front ear */}
        <g className="m-head">
          {/* Hair tuft */}
          <path d="M67 22 C65 16, 68 12, 71 17 C73 11, 77 12, 76 18 C80 14, 83 17, 78 23" fill="#7793a1" stroke="#263844" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Head */}
          <ellipse cx="75" cy="48" rx="25" ry="23" fill="#9ab5c3" stroke="#263844" strokeWidth="2.6" />

          {/* Cheek */}
          <ellipse cx="74" cy="56" rx="5.5" ry="3.5" fill="#f4a6a6" opacity=".65" />

          {/* Trunk */}
          <g className="m-trunk">
            <path d={TRUNK_PATH[pose]} fill="#9ab5c3" stroke="#263844" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          <Brows pose={pose} />
          <Eyes pose={pose} />
          <Mouth pose={pose} />

          {/* Front ear */}
          <g className="m-ear-front">
            <path d="M56 32 C37 22, 21 35, 25 56 C28 73, 44 76, 56 64 C60 58, 61 41, 56 32 Z" fill="#90abb9" stroke="#263844" strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M51 37 C38 30, 28 39, 31 54 C33 65, 44 67, 51 58 C54 53, 54 42, 51 37 Z" fill="#f7c0c0" />
          </g>
        </g>
      </svg>
    </span>
  );
}
