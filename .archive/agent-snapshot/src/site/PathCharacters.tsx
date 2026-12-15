import type { CSSProperties, ReactNode } from 'react';
import type { PathBiome } from './jungleLayout';
import type { CastAttitude, CastSide, PathRole } from './pathCast';

export interface PathCharacterProps {
  role: PathRole;
  side: CastSide;
  attitude: CastAttitude;
  variant?: 'node' | 'separator' | 'end';
  biome?: PathBiome;
  /** Optional index seed so duplicate roles on long paths animate out of phase. */
  phase?: number;
}

const OUTLINE = '#2c3a47';
const SKIN = '#9eb3c2';
const SKIN_LIGHT = '#b4c6d3';
const SKIN_DARK = '#8198a8';
const EAR_INNER = '#f1b9b6';
const CHEEK = '#f29f9d';

const ROLE_OFFSETS: Record<PathRole, number> = {
  researcher: 0.7,
  dogFriend: 2.4,
  doctor: 4.1,
  mechanic: 5.8,
  traveler: 1.5,
  gardener: 3.3,
  reader: 6.5,
  observer: 4.9,
};

function pivot(x: number, y: number): CSSProperties {
  return { transformOrigin: `${x}px ${y}px` };
}

function Shadow({ cx = 64, cy = 114, rx = 38 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse className="pc-shadow" cx={cx} cy={cy} rx={rx} ry="6.5" fill="rgba(15,23,42,.12)" />;
}

function GroundTuft({ x, y, biome = 'jungle' }: { x: number; y: number; biome?: PathBiome }) {
  const stroke = biome === 'savanna' ? '#9e8944' : '#5ea873';
  return (
    <g className="pc-tuft" style={pivot(x, y)} stroke={stroke} strokeWidth="2.1" strokeLinecap="round" fill="none" opacity="0.9">
      <path d={`M${x} ${y} Q${x - 3} ${y - 6} ${x - 6} ${y - 8}`} />
      <path d={`M${x} ${y} Q${x + 1} ${y - 7} ${x + 3} ${y - 10}`} />
      <path d={`M${x} ${y} Q${x + 5} ${y - 5} ${x + 8} ${y - 6}`} />
    </g>
  );
}

/** Shared storybook elephant head rigged with anatomical pivots for head, ears, blink, pupils, and trunk. */
function HeadBase({
  cx = 64,
  cy = 48,
  trunkD,
  trunkExtra,
  happyEyes = false,
  earBack = true,
  glasses = false,
  headExtra,
}: {
  cx?: number;
  cy?: number;
  trunkD: string;
  trunkExtra?: ReactNode;
  happyEyes?: boolean;
  earBack?: boolean;
  glasses?: boolean;
  headExtra?: ReactNode;
}) {
  return (
    <g className="pc-head" style={pivot(cx - 2, cy + 13)}>
      {earBack && (
        <g className="pc-ear-back" style={pivot(cx + 14, cy - 4)}>
          <path
            d={`M${cx + 13} ${cy - 17} C${cx + 28} ${cy - 27}, ${cx + 42} ${cy - 16}, ${cx + 39} ${cy + 2} C${cx + 36} ${cy + 16}, ${cx + 22} ${cy + 19}, ${cx + 13} ${cy + 11} Z`}
            fill={SKIN_DARK}
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d={`M${cx + 17} ${cy - 12} C${cx + 27} ${cy - 19}, ${cx + 35} ${cy - 11}, ${cx + 33} ${cy + 1} C${cx + 31} ${cy + 10}, ${cx + 22} ${cy + 12}, ${cx + 16} ${cy + 6} Z`}
            fill={EAR_INNER}
          />
        </g>
      )}

      {/* Main cranium */}
      <ellipse cx={cx} cy={cy} rx="22" ry="20" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.4" />
      <ellipse cx={cx + 5} cy={cy + 7} rx="4.5" ry="2.8" fill={CHEEK} opacity="0.6" />

      {/* Expressive eyes with natural blink & glance */}
      {happyEyes ? (
        <g className="pc-eyes-happy" style={pivot(cx + 10, cy - 3)} fill="none" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round">
          <path d={`M${cx + 2} ${cy - 2} Q${cx + 6} ${cy - 7} ${cx + 10} ${cy - 2}`} />
          <path d={`M${cx + 13} ${cy - 2} Q${cx + 16.5} ${cy - 7} ${cx + 20} ${cy - 2}`} />
        </g>
      ) : (
        <g className="pc-eyes" style={pivot(cx + 10, cy - 2)}>
          <circle cx={cx + 5} cy={cy - 2} r="3.4" fill="#fff" />
          <g className="pc-pupils" style={pivot(cx + 10, cy - 2)}>
            <circle cx={cx + 5.7} cy={cy - 2} r="2.2" fill={OUTLINE} />
            <circle cx={cx + 6.5} cy={cy - 3.1} r="0.9" fill="#fff" />
          </g>

          <circle cx={cx + 16} cy={cy - 2} r="3.1" fill="#fff" />
          <g className="pc-pupils" style={pivot(cx + 16, cy - 2)}>
            <circle cx={cx + 16.6} cy={cy - 2} r="2" fill={OUTLINE} />
            <circle cx={cx + 17.3} cy={cy - 3} r="0.85" fill="#fff" />
          </g>
        </g>
      )}

      {/* Subtle smile */}
      <path
        d={`M${cx + 3} ${cy + 10} Q${cx + 9} ${cy + 14.5} ${cx + 14} ${cy + 9.5}`}
        fill="none"
        stroke={OUTLINE}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {glasses && (
        <g fill="none" stroke="#92632b" strokeWidth="1.9">
          <circle cx={cx + 5.3} cy={cy - 2} r="5.2" fill="rgba(255,255,255,.18)" />
          <circle cx={cx + 16} cy={cy - 2} r="4.8" fill="rgba(255,255,255,.18)" />
          <path d={`M${cx + 10.4} ${cy - 2.5} L${cx + 11.4} ${cy - 2.5}`} />
          <path d={`M${cx - 0.1} ${cy - 2.5} L${cx - 8} ${cy - 4.5}`} />
        </g>
      )}

      {/* Head accessories (hats/caps/helmets move naturally with head) */}
      {headExtra}

      {/* Articulated Trunk */}
      <g className="pc-trunk" style={pivot(cx + 15, cy + 6)}>
        <path d={trunkD} fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {trunkExtra}
      </g>

      {/* Front ear */}
      <g className="pc-ear-front" style={pivot(cx - 12, cy - 2)}>
        <path
          d={`M${cx - 14} ${cy - 14} C${cx - 32} ${cy - 23}, ${cx - 43} ${cy - 8}, ${cx - 38} ${cy + 11} C${cx - 35} ${cy + 25}, ${cx - 21} ${cy + 27}, ${cx - 13} ${cy + 14} C${cx - 10} ${cy + 8}, ${cx - 10} ${cy - 6}, ${cx - 14} ${cy - 14} Z`}
          fill={SKIN}
          stroke={OUTLINE}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d={`M${cx - 18} ${cy - 9} C${cx - 30} ${cy - 15}, ${cx - 36} ${cy - 5}, ${cx - 33} ${cy + 9} C${cx - 30} ${cy + 18}, ${cx - 21} ${cy + 19}, ${cx - 16} ${cy + 10} Z`}
          fill={EAR_INNER}
        />
      </g>
    </g>
  );
}

function ResearcherArt({ biome = 'jungle' }: { biome?: PathBiome }) {
  if (biome === 'savanna') {
    return (
      <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
        <Shadow cx={60} cy={115} rx={37} />
        <GroundTuft x={22} y={113} biome="savanna" />

        {/* Tail */}
        <g className="pc-tail" style={pivot(30, 85)}>
          <path d="M30 85 Q21 89 19 98" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="18" cy="100" rx="3" ry="4" fill={SKIN_DARK} stroke={OUTLINE} strokeWidth="2" />
        </g>

        {/* Legs */}
        <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />

        {/* Upper body with khaki safari vest & hanging binoculars */}
        <g className="pc-torso" style={pivot(56, 94)}>
          <path d="M30 78 C29 58, 43 49, 59 50 C74 51, 83 63, 81 82 C79 95, 67 98, 53 98 C39 98, 31 90, 30 78 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
          <path d="M42 54 C54 51, 69 54, 77 65 L75 91 C63 94, 49 94, 39 89 Z" fill="#cbb282" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Vest pocket & neck cord */}
          <path d="M49 55 L54 70 M68 56 L62 70" stroke="#475569" strokeWidth="2" strokeLinecap="round" />

          {/* Twin-barrel safari binoculars resting cleanly on chest */}
          <g transform="translate(49, 67)">
            <rect x="0" y="1" width="7.5" height="14" rx="2.5" fill="#4f6375" stroke={OUTLINE} strokeWidth="1.9" />
            <rect x="8.5" y="1" width="7.5" height="14" rx="2.5" fill="#4f6375" stroke={OUTLINE} strokeWidth="1.9" />
            <rect x="1" y="12" width="5.5" height="3.2" rx="1" fill="#334155" />
            <rect x="9.5" y="12" width="5.5" height="3.2" rx="1" fill="#334155" />
            <line x1="6" y1="6" x2="10" y2="6" stroke={OUTLINE} strokeWidth="2" />
          </g>

          <HeadBase
            cx={61}
            cy={43}
            glasses
            trunkD="M77 49 C90 52, 95 60, 91 67 C88 71, 82 68, 84 63 C86 59, 82 55, 74 53 Z"
            headExtra={
              <g>
                {/* Classic safari pith helmet with ribbed dome & rounded brim */}
                <path d="M43 29 C46 15, 73 15, 77 28 Z" fill="#d3bd8d" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
                <path d="M44 26 Q60 28 76 26" stroke="#8c6d3f" strokeWidth="2.8" fill="none" />
                <ellipse cx="60" cy="20.5" rx="4.5" ry="2.2" fill="#e5d4aa" stroke={OUTLINE} strokeWidth="1.6" />
                <path d="M38 29 Q62 23 86 30 Q64 34 38 29 Z" fill="#e3cf9f" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
              </g>
            }
            trunkExtra={
              /* Water canteen / flask held cleanly in curled trunk */
              <g transform="translate(88, 56) rotate(-8)">
                <rect x="4" y="-3" width="4.5" height="4" rx="1" fill="#6b4c2b" stroke={OUTLINE} strokeWidth="1.6" />
                <ellipse cx="6.2" cy="7.5" rx="6.5" ry="7.5" fill="#9c794a" stroke={OUTLINE} strokeWidth="2" />
                <ellipse cx="6.2" cy="7.5" rx="3.4" ry="4.2" fill="#b48f5c" stroke="#70512a" strokeWidth="1.3" />
              </g>
            }
          />
        </g>
      </svg>
    );
  }

  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={60} cy={115} rx={37} />
      <GroundTuft x={22} y={113} />

      {/* Tail */}
      <g className="pc-tail" style={pivot(30, 85)}>
        <path d="M30 85 Q21 89 19 98" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="18" cy="100" rx="3" ry="4" fill={SKIN_DARK} stroke={OUTLINE} strokeWidth="2" />
      </g>

      {/* Legs planted on shadow */}
      <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />

      {/* Upper body */}
      <g className="pc-torso" style={pivot(56, 94)}>
        <path d="M30 78 C29 58, 43 49, 59 50 C74 51, 83 63, 81 82 C79 95, 67 98, 53 98 C39 98, 31 90, 30 78 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M42 54 C54 51, 69 54, 77 65 L75 91 C63 94, 49 94, 39 89 Z" fill="#b89f6d" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="46" y="72" width="11" height="10" rx="2.5" fill="#9c8353" stroke={OUTLINE} strokeWidth="1.8" />

        <HeadBase
          cx={61}
          cy={43}
          glasses
          trunkD="M77 49 C90 52, 95 60, 91 67 C88 71, 82 68, 84 63 C86 59, 82 55, 74 53 Z"
          headExtra={
            <g>
              <path d="M43 29 C46 18, 72 17, 77 28 Z" fill="#9c8353" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M40 29 Q62 24 85 31 Q64 33 40 29 Z" fill="#c7b07e" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
            </g>
          }
          trunkExtra={
            <g className="pc-pencil" style={pivot(91, 62)}>
              <g transform="translate(89, 54) rotate(24)">
                <rect x="0" y="0" width="4.5" height="16" rx="1.2" fill="#f59e0b" stroke={OUTLINE} strokeWidth="1.6" />
                <path d="M0 16 L2.25 21 L4.5 16 Z" fill="#fde68a" stroke={OUTLINE} strokeWidth="1.4" />
              </g>
            </g>
          }
        />

        {/* Open field notebook held steadily while writing */}
        <g className="pc-notebook" style={pivot(84, 72)}>
          <g transform="translate(80, 56) rotate(-8)">
            <rect x="0" y="6" width="28" height="24" rx="3" fill="#fffbeb" stroke={OUTLINE} strokeWidth="2.2" />
            <line x1="14" y1="6" x2="14" y2="30" stroke="#cbd5e1" strokeWidth="1.8" />
            <line x1="4" y1="12" x2="11" y2="12" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="4" y1="17" x2="11" y2="17" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="17" y1="13" x2="24" y2="13" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="21" cy="21" r="2.8" fill="none" stroke="#2bb673" strokeWidth="1.7" />
            <path d="M10 30 L10 34 L12 32 L14 34 L14 30" fill="#e55b48" />
          </g>
        </g>
      </g>
    </svg>
  );
}

function DoctorArt() {
  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={61} cy={115} rx={38} />
      <g className="pc-tail" style={pivot(29, 85)}>
        <path d="M29 85 Q20 90 19 99" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* Legs */}
      <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />

      <g className="pc-torso" style={pivot(58, 94)}>
        {/* White doctor coat */}
        <path d="M30 78 C29 58, 44 48, 60 50 C76 52, 84 64, 82 84 C80 96, 67 99, 53 99 C39 99, 31 90, 30 78 Z" fill="#f8fafc" stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M55 55 L60 95" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        <path d="M49 52 L57 62 L66 52" fill="#2bb673" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />

        {/* Stethoscope swings subtly */}
        <g className="pc-steth" style={pivot(58, 56)}>
          <path d="M46 54 C45 68, 56 76, 65 73 C73 70, 74 61, 70 55" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <circle cx="62" cy="77" r="4.2" fill="#94a3b8" stroke={OUTLINE} strokeWidth="1.9" />
        </g>

        <HeadBase
          cx={61}
          cy={43}
          happyEyes
          trunkD="M77 48 C91 49, 101 41, 101 32 C101 27, 94 27, 93 32 C92 38, 86 43, 75 44 Z"
          headExtra={
            <g>
              <path d="M46 25 C49 17, 72 17, 75 25 L76 31 L45 31 Z" fill="#ffffff" stroke={OUTLINE} strokeWidth="2.1" strokeLinejoin="round" />
              <path d="M60.5 20.5 V27.5 M57 24 H64" stroke="#e55b48" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          }
        />
      </g>

      {/* Medical satchel beside feet with animated peeking instrument & lid */}
      <g className="pc-satchel" transform="translate(82, 86)">
        {/* Peeking medical tool (thermometer / otoscope) */}
        <g className="pc-satchel-tool">
          <rect x="16" y="-4" width="4" height="12" rx="1.8" transform="rotate(14 18 2)" fill="#38bdf8" stroke={OUTLINE} strokeWidth="1.6" />
          <circle cx="19" cy="-4" r="2" fill="#e55b48" stroke={OUTLINE} strokeWidth="1.4" />
        </g>
        <path d="M8 4 C8 0, 18 0, 18 4" stroke={OUTLINE} strokeWidth="2.2" fill="none" />
        <rect x="0" y="4" width="26" height="20" rx="4" fill="#ffffff" stroke={OUTLINE} strokeWidth="2.2" />
        <g className="pc-satchel-lid">
          <path d="M0 7 C0 4, 2 4, 4 4 H22 C24 4, 26 4, 26 7 L24 10 H2 Z" fill="#f1f5f9" stroke={OUTLINE} strokeWidth="1.8" />
        </g>
        <path d="M13 10 V19 M8.5 14.5 H17.5" stroke="#e55b48" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function MechanicArt() {
  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={61} cy={115} rx={38} />
      <g className="pc-tail" style={pivot(29, 85)}>
        <path d="M29 85 Q20 89 19 98" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* Legs */}
      <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill="#3b6ea5" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill="#3b6ea5" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />

      <g className="pc-torso" style={pivot(58, 94)}>
        <path d="M30 78 C29 58, 44 49, 60 50 C76 52, 83 64, 81 83 C79 95, 67 98, 53 98 C39 98, 31 90, 30 78 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M36 66 L76 66 L76 92 C64 96, 48 96, 36 90 Z" fill="#3b6ea5" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M44 53 L44 68 M67 54 L67 68" stroke="#3b6ea5" strokeWidth="5" strokeLinecap="round" />
        <path d="M44 53 L44 68 M67 54 L67 68" stroke={OUTLINE} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="44" cy="68" r="2.2" fill="#f59e0b" />
        <circle cx="67" cy="68" r="2.2" fill="#f59e0b" />

        <HeadBase
          cx={61}
          cy={43}
          trunkD="M77 48 C90 48, 97 56, 94 64 C91 69, 84 67, 86 61 C88 57, 83 54, 74 52 Z"
          headExtra={
            <g>
              <path d="M44 28 C47 17, 73 17, 76 28 Z" fill="#e55b48" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M68 27 L84 29" stroke={OUTLINE} strokeWidth="2.6" strokeLinecap="round" />
              <rect x="49" y="21" width="11" height="7" rx="3" fill="#bae6fd" stroke={OUTLINE} strokeWidth="1.8" />
              <rect x="62" y="21" width="11" height="7" rx="3" fill="#bae6fd" stroke={OUTLINE} strokeWidth="1.8" />
            </g>
          }
          trunkExtra={
            <g className="pc-wrench" style={pivot(91, 61)}>
              <g transform="translate(88, 42) rotate(28)">
                <rect x="4" y="8" width="5.5" height="24" rx="2.2" fill="#cbd5e1" stroke={OUTLINE} strokeWidth="2" />
                <path d="M2 8 C1 2, 12 2, 11 8 L8.5 8 L8.5 5.5 L5 5.5 L5 8 Z" fill="#cbd5e1" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
              </g>
            </g>
          }
        />
      </g>

      {/* Toolbox & turning brass gear on ground */}
      <g transform="translate(84, 92)">
        <rect x="0" y="6" width="24" height="15" rx="3" fill="#e55b48" stroke={OUTLINE} strokeWidth="2" />
        <path d="M7 6 V2 H17 V6" stroke={OUTLINE} strokeWidth="2" />
        <g className="pc-gear">
          <circle cx="29" cy="15" r="6" fill="#f59e0b" stroke={OUTLINE} strokeWidth="1.8" />
          <path d="M29 7.5 V22.5 M21.5 15 H36.5 M23.8 9.8 L34.2 20.2 M34.2 9.8 L23.8 20.2" stroke={OUTLINE} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="29" cy="15" r="4.3" fill="#f59e0b" />
          <circle cx="29" cy="15" r="2" fill="#fff" />
        </g>
      </g>
    </svg>
  );
}

function GardenerArt({ attitude, biome = 'jungle' }: { attitude: CastAttitude; biome?: PathBiome }) {
  const sitting = attitude === 'sit' || attitude === 'peek';
  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={63} cy={115} rx={40} />
      <GroundTuft x={92} y={113} biome={biome} />

      {sitting ? (
        <>
          <ellipse cx="48" cy="105" rx="10" ry="7" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.2" />
          <ellipse cx="70" cy="105" rx="10" ry="7" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.2" />
        </>
      ) : (
        <>
          <g className="pc-tail" style={pivot(31, 86)}>
            <path d="M31 86 Q22 90 21 98" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
          <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        </>
      )}

      <g className="pc-torso" style={pivot(58, 96)}>
        {sitting ? (
          <path d="M35 84 C32 64, 46 52, 61 53 C76 54, 83 67, 81 84 C79 97, 67 104, 54 104 C41 104, 36 96, 35 84 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        ) : (
          <path d="M31 80 C30 60, 44 50, 60 51 C76 52, 83 64, 81 83 C79 96, 66 99, 53 99 C40 99, 32 91, 31 80 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        )}

        {/* Sage green gardener apron */}
        <path d="M42 62 L73 63 L75 94 C64 98, 49 98, 40 93 Z" fill="#2bb673" stroke={OUTLINE} strokeWidth="2.1" strokeLinejoin="round" />
        <rect x="49" y="75" width="16" height="10" rx="2.5" fill="#22995f" stroke={OUTLINE} strokeWidth="1.7" />

        <HeadBase
          cx={60}
          cy={45}
          happyEyes
          trunkD="M76 50 C88 53, 94 60, 90 67 C87 72, 81 69, 83 64 C85 60, 81 56, 73 54 Z"
          headExtra={
            <g>
              <ellipse cx="60" cy="27" rx="26" ry="5.5" fill="#fde047" stroke={OUTLINE} strokeWidth="2.1" />
              <path d="M44 26 C46 15, 73 15, 76 26 Z" fill="#facc15" stroke={OUTLINE} strokeWidth="2.1" />
              <path d="M45 24 Q60 27 75 24" stroke="#e55b48" strokeWidth="2.8" fill="none" />
            </g>
          }
          trunkExtra={
            <g className="pc-can" style={pivot(91, 66)}>
              <g transform="translate(86, 60)">
                <path d="M5 10 C5 3, 18 3, 18 10" stroke={OUTLINE} strokeWidth="2" fill="none" />
                <rect x="2" y="10" width="18" height="15" rx="3" fill="#38bdf8" stroke={OUTLINE} strokeWidth="2" />
                <path d="M20 18 L30 12 L32 15 L20 22 Z" fill="#38bdf8" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
              </g>
            </g>
          }
        />
      </g>

      {/* Water droplets falling from spout toward sprout */}
      <g className="pc-drops" fill="#38bdf8">
        <circle className="pc-drop pc-drop-1" cx="119" cy="79" r="1.5" />
        <circle className="pc-drop pc-drop-2" cx="121" cy="84" r="1.6" />
        <circle className="pc-drop pc-drop-3" cx="118" cy="89" r="1.4" />
      </g>

      {/* Green sprout swaying gently as it receives water */}
      <g className="pc-sprout" style={pivot(120, 112)}>
        <g transform="translate(114, 92)">
          <path d="M6 20 L6 6" stroke="#22995f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M6 12 C0 8, -2 2, 5 3 C7 4, 6 9, 6 12 Z" fill="#4ade80" stroke={OUTLINE} strokeWidth="1.7" />
          <path d="M6 9 C12 4, 15 1, 13 7 C11 11, 7 11, 6 9 Z" fill="#2bb673" stroke={OUTLINE} strokeWidth="1.7" />
        </g>
      </g>
    </svg>
  );
}

function TravelerArt({ attitude }: { attitude: CastAttitude }) {
  if (attitude === 'peek') {
    return (
      <svg className="pc-svg pc-svg-peek" viewBox="0 0 128 84" width={104} height={68} fill="none" aria-hidden="true">
        <path d="M18 78 Q64 68 110 78" stroke="var(--line)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <g className="pc-peek-body" style={pivot(62, 76)}>
          <HeadBase
            cx={62}
            cy={46}
            trunkD="M79 50 C92 50, 99 42, 97 35 C95 30, 89 32, 90 37 C91 42, 86 45, 76 46 Z"
            headExtra={
              <g>
                <ellipse cx="62" cy="27" rx="25" ry="5" fill="#d97706" stroke={OUTLINE} strokeWidth="2.1" />
                <path d="M47 26 C49 15, 75 15, 77 26 Z" fill="#f59e0b" stroke={OUTLINE} strokeWidth="2.1" />
                <path d="M48 24 Q62 27 76 24" stroke="#78350f" strokeWidth="2.5" />
              </g>
            }
            trunkExtra={
              <g className="pc-map" style={pivot(93, 41)}>
                <g transform="translate(91, 24) rotate(14)">
                  <rect x="0" y="0" width="9" height="22" rx="3" fill="#fef3c7" stroke={OUTLINE} strokeWidth="1.9" />
                  <line x1="0" y1="11" x2="9" y2="11" stroke="#e55b48" strokeWidth="2.2" />
                </g>
              </g>
            }
          />
        </g>
        <ellipse cx="42" cy="75" rx="9" ry="6" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.3" />
        <ellipse cx="82" cy="75" rx="9" ry="6" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.3" />
      </svg>
    );
  }

  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={61} cy={115} rx={38} />
      {/* Legs */}
      <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
      <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />

      <g className="pc-torso" style={pivot(58, 94)}>
        {/* Hiking backpack that gets adjusted */}
        <g className="pc-backpack" style={pivot(30, 70)}>
          <rect x="20" y="54" width="18" height="28" rx="6" fill="#d97706" stroke={OUTLINE} strokeWidth="2.3" />
          <rect x="21" y="48" width="16" height="7" rx="3.5" fill="#2bb673" stroke={OUTLINE} strokeWidth="2" />
        </g>

        <path d="M31 78 C30 58, 44 49, 60 50 C76 52, 83 64, 81 83 C79 95, 67 98, 53 98 C39 98, 32 90, 31 78 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M45 55 Q60 63 75 56 L72 64 Q60 70 48 63 Z" fill="#e55b48" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />

        <HeadBase
          cx={61}
          cy={43}
          trunkD="M77 48 C91 49, 98 57, 94 65 C91 70, 84 67, 86 62 C88 57, 83 54, 74 52 Z"
          headExtra={
            <g>
              <ellipse cx="61" cy="25" rx="25" ry="5" fill="#d97706" stroke={OUTLINE} strokeWidth="2.1" />
              <path d="M46 24 C48 13, 74 13, 76 24 Z" fill="#f59e0b" stroke={OUTLINE} strokeWidth="2.1" />
            </g>
          }
        />

        {/* Unfolded map gently raised while scanning */}
        <g className="pc-map" style={pivot(86, 68)}>
          <g transform="translate(84, 58) rotate(-6)">
            <path d="M0 4 L10 0 L20 4 L30 0 V22 L20 26 L10 22 L0 26 Z" fill="#fef3c7" stroke={OUTLINE} strokeWidth="2.1" strokeLinejoin="round" />
            <path d="M5 17 Q14 8 24 14" stroke="#e55b48" strokeWidth="2" strokeDasharray="3 2.5" strokeLinecap="round" fill="none" />
            <circle cx="25" cy="14" r="2.2" fill="#2bb673" />
          </g>
        </g>
      </g>
    </svg>
  );
}

function DogFriendArt({ biome = 'jungle' }: { biome?: PathBiome }) {
  return (
    <svg className="pc-svg" viewBox="0 0 144 124" width={116} height={100} fill="none" aria-hidden="true">
      <Shadow cx={72} cy={115} rx={52} />
      <GroundTuft x={16} y={113} biome={biome} />
      <GroundTuft x={126} y={113} biome={biome} />

      <g className="pc-tail" style={pivot(25, 84)}>
        <path d="M25 84 Q16 89 16 97" stroke={OUTLINE} strokeWidth="2.3" strokeLinecap="round" />
      </g>
      <ellipse cx="42" cy="105" rx="9" ry="6.5" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.2" />
      <ellipse cx="64" cy="105" rx="9" ry="6.5" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.2" />

      <g className="pc-torso" style={pivot(52, 98)}>
        <path d="M27 81 C26 62, 40 52, 55 53 C70 54, 77 66, 75 83 C73 96, 61 103, 48 103 C34 103, 28 94, 27 81 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M40 57 Q55 66 69 58 L61 69 Z" fill="#1d9bf0" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />

        <HeadBase
          cx={54}
          cy={45}
          happyEyes
          trunkD="M70 50 C84 53, 93 62, 95 72 C96 77, 89 79, 87 74 C85 67, 79 58, 67 55 Z"
        />
      </g>

      {/* Friendly golden puppy with articulated tail & joyful head tilt */}
      <g className="pc-dog" transform="translate(88, 71)">
        <g className="pc-dog-tail">
          <path d="M35 28 Q45 20 42 12" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <g className="pc-dog-body">
          <ellipse cx="24" cy="27" rx="12" ry="11" fill="#f59e0b" stroke={OUTLINE} strokeWidth="2.3" />
          <ellipse cx="18" cy="27" rx="5" ry="7" fill="#fef3c7" />
        </g>
        <ellipse cx="14" cy="38" rx="4.5" ry="3.5" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2" />
        <ellipse cx="26" cy="38" rx="4.5" ry="3.5" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2" />
        <g className="pc-dog-head">
          <circle cx="17" cy="12" r="10.5" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2.3" />
          <ellipse cx="24" cy="13" rx="4.2" ry="7" transform="rotate(-14 24 13)" fill="#b45309" stroke={OUTLINE} strokeWidth="2" />
          <ellipse cx="11" cy="14" rx="5" ry="3.8" fill="#fef3c7" stroke={OUTLINE} strokeWidth="1.8" />
          <circle cx="8.5" cy="12.5" r="2" fill={OUTLINE} />
          <circle cx="14" cy="9.5" r="1.8" fill={OUTLINE} />
          <path d="M12 20 Q18 22 24 19" stroke="#e55b48" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      </g>

      <path
        className="pc-heart"
        style={pivot(94.5, 53)}
        d="M89 51 C89 47.5, 94 47, 94.5 50 C95 47, 100 47.5, 100 51 C100 54.5, 94.5 57.5, 94.5 57.5 C94.5 57.5, 89 54.5, 89 51 Z"
        fill="#f87171"
      />
    </svg>
  );
}

function ReaderArt({ attitude }: { attitude: CastAttitude }) {
  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={62} cy={115} rx={42} />
      <ellipse cx="44" cy="105" rx="9" ry="6.5" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.2" />
      <ellipse cx="67" cy="105" rx="9" ry="6.5" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.2" />

      <g className="pc-torso" style={pivot(54, 98)}>
        <path d="M29 82 C28 63, 42 52, 57 53 C72 54, 79 67, 77 84 C75 97, 63 104, 50 104 C37 104, 30 95, 29 82 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M41 56 Q56 64 71 57 L68 65 Q56 71 44 64 Z" fill="#1d9bf0" stroke={OUTLINE} strokeWidth="2" />

        <HeadBase
          cx={56}
          cy={45}
          glasses
          trunkD="M72 50 C85 52, 91 61, 86 68 C83 72, 77 69, 80 64 C82 60, 78 56, 69 54 Z"
        />

        {/* Open book with animated page turn */}
        <g className="pc-book" style={pivot(86, 78)} transform="translate(76, 66) rotate(-6)">
          <path d="M0 4 Q14 0 14 4 Q14 0 28 4 V24 Q14 20 14 24 Q14 20 0 24 Z" fill="#ffffff" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="14" y1="4" x2="14" y2="24" stroke="#94a3b8" strokeWidth="1.8" />
          <line x1="4" y1="10" x2="10" y2="9" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="4" y1="15" x2="10" y2="14" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="18" y1="9" x2="24" y2="10" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="18" y1="14" x2="24" y2="15" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
          {/* Animated turning page */}
          <path
            className="pc-page"
            d="M14 4 Q21 1 26 4 V23 Q21 20 14 24 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {attitude !== 'peek' && (
        <g transform="translate(88, 96)">
          <rect x="0" y="6" width="24" height="7" rx="2" fill="#e55b48" stroke={OUTLINE} strokeWidth="1.9" />
          <rect x="3" y="0" width="20" height="6.5" rx="2" fill="#2bb673" stroke={OUTLINE} strokeWidth="1.9" />
        </g>
      )}
    </svg>
  );
}

function ObserverArt({ attitude, biome = 'jungle' }: { attitude: CastAttitude; biome?: PathBiome }) {
  if (attitude === 'peek') {
    return (
      <svg className="pc-svg pc-svg-peek" viewBox="0 0 128 84" width={104} height={68} fill="none" aria-hidden="true">
        <path d="M18 78 Q64 68 110 78" stroke="var(--line)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <g className="pc-peek-body" style={pivot(60, 76)}>
          <HeadBase
            cx={60}
            cy={46}
            trunkD="M77 50 C90 48, 99 42, 97 35 C95 31, 89 33, 90 38 C91 42, 85 45, 75 46 Z"
            headExtra={<path d="M44 27 C49 17, 73 17, 76 27 Z" fill="#2bb673" stroke={OUTLINE} strokeWidth="2.1" />}
            trunkExtra={
              <g className="pc-spyglass" style={pivot(86, 36)}>
                <g transform="translate(85, 31) rotate(-12)">
                  <rect x="0" y="2" width="16" height="6" rx="2" fill="#f59e0b" stroke={OUTLINE} strokeWidth="1.8" />
                  <rect x="15" y="1" width="9" height="8" rx="2" fill="#d97706" stroke={OUTLINE} strokeWidth="1.8" />
                </g>
              </g>
            }
          />
        </g>
        <ellipse cx="40" cy="75" rx="9" ry="6" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.3" />
        <ellipse cx="80" cy="75" rx="9" ry="6" fill={SKIN_LIGHT} stroke={OUTLINE} strokeWidth="2.3" />
      </svg>
    );
  }

  return (
    <svg className="pc-svg" viewBox="0 0 132 124" width={104} height={98} fill="none" aria-hidden="true">
      <Shadow cx={61} cy={115} rx={38} />
      <GroundTuft x={24} y={113} biome={biome} />
      <path d="M40 88 L40 110 C40 114, 52 114, 52 110 L52 90" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
      <path d="M62 88 L62 110 C62 114, 74 114, 74 110 L74 88" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
      <g className="pc-torso" style={pivot(58, 94)}>
        <path d="M30 78 C29 58, 44 49, 60 50 C76 52, 83 64, 81 83 C79 95, 67 98, 53 98 C39 98, 31 90, 30 78 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="2.4" />
        <path d="M42 56 L75 58 L73 86 C62 90, 49 90, 40 85 Z" fill="#2bb673" stroke={OUTLINE} strokeWidth="2.1" />
        <HeadBase
          cx={60}
          cy={43}
          trunkD="M77 48 C91 47, 98 40, 96 33 C94 29, 88 31, 89 36 C90 40, 84 44, 74 45 Z"
          headExtra={<path d="M44 25 C48 16, 72 16, 75 25 Z" fill="#2bb673" stroke={OUTLINE} strokeWidth="2.1" />}
          trunkExtra={
            <g className="pc-spyglass" style={pivot(86, 33)}>
              <g transform="translate(86, 28) rotate(-14)">
                <rect x="0" y="2" width="16" height="6" rx="2" fill="#f59e0b" stroke={OUTLINE} strokeWidth="1.8" />
                <rect x="15" y="1" width="9" height="8" rx="2" fill="#d97706" stroke={OUTLINE} strokeWidth="1.8" />
              </g>
            </g>
          }
        />
      </g>
    </svg>
  );
}

function CharacterArtwork({ role, attitude, biome }: { role: PathRole; attitude: CastAttitude; biome: PathBiome }) {
  switch (role) {
    case 'researcher':
      return <ResearcherArt biome={biome} />;
    case 'doctor':
      return <DoctorArt />;
    case 'mechanic':
      return <MechanicArt />;
    case 'gardener':
      return <GardenerArt attitude={attitude} biome={biome} />;
    case 'traveler':
      return <TravelerArt attitude={attitude} />;
    case 'dogFriend':
      return <DogFriendArt biome={biome} />;
    case 'reader':
      return <ReaderArt attitude={attitude} />;
    case 'observer':
      return <ObserverArt attitude={attitude} biome={biome} />;
  }
}

export function PathCharacter({ role, side, attitude, variant = 'node', biome = 'jungle', phase = 0 }: PathCharacterProps) {
  const faceInward = side === 'right';
  const baseOffset = ROLE_OFFSETS[role] + (phase % 7) * 1.15;
  const delay = -(baseOffset % 9.5).toFixed(2);
  const eyeDelay = -((baseOffset * 1.37) % 6.2).toFixed(2);
  const style = {
    ['--pc-delay' as string]: `${delay}s`,
    ['--pc-eye-delay' as string]: `${eyeDelay}s`,
  } as CSSProperties;

  return (
    <span
      className={`path-cast path-cast-${variant} path-cast-${attitude}${faceInward ? ' flip' : ''}`}
      data-role={role}
      data-side={side}
      style={style}
      aria-hidden="true"
    >
      <span className="path-cast-inner">
        <CharacterArtwork role={role} attitude={attitude} biome={biome} />
      </span>
    </span>
  );
}
