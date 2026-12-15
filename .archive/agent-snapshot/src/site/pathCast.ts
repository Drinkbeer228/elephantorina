export type PathRole =
  | 'researcher'
  | 'doctor'
  | 'mechanic'
  | 'gardener'
  | 'traveler'
  | 'dogFriend'
  | 'reader'
  | 'observer';

export type CastSide = 'left' | 'right';
export type CastAttitude = 'stand' | 'sit' | 'peek' | 'crouch';

export interface NodeCastSlot {
  role: PathRole;
  side: CastSide;
  attitude: CastAttitude;
}

export interface SeparatorCastSlot {
  role: PathRole;
  side: CastSide;
  attitude: 'peek' | 'sit';
}

export interface UnitCastPlan {
  /** Node-adjacent characters keyed by index within the unit. */
  nodes: Record<number, NodeCastSlot>;
  /** Optional character peeking/resting at the unit separator above this unit (only for unitIndex > 0). */
  separator: SeparatorCastSlot | null;
}

export interface CastUnitInput {
  id: string;
  nodeCount: number;
  currentNodeIndex: number; // -1 if the active lesson is not in this unit
  waveOffsets: number[];
}

/**
 * Primary cast ensures every signature archetype appears early on the path
 * before cycling through supporting trail inhabitants.
 */
export const PRIMARY_PATH_ROLES: readonly PathRole[] = [
  'researcher',
  'dogFriend',
  'doctor',
  'mechanic',
  'traveler',
  'gardener',
  'reader',
  'observer',
];

const SEPARATOR_ROLES: readonly PathRole[] = ['traveler', 'gardener', 'observer', 'reader', 'researcher', 'dogFriend'];

function attitudeFor(role: PathRole, placement: 'node' | 'separator'): CastAttitude {
  if (placement === 'separator') {
    return role === 'observer' || role === 'traveler' || role === 'researcher' ? 'peek' : 'sit';
  }
  switch (role) {
    case 'dogFriend':
      return 'crouch';
    case 'reader':
      return 'sit';
    case 'gardener':
      return 'crouch';
    default:
      return 'stand';
  }
}

/** Choose the flank with more breathing room from the wave offset. */
export function wideSideForOffset(offset: number): CastSide {
  return offset >= 0 ? 'left' : 'right';
}

/** Guarantee `.node-tag` is always placed on the opposite side of any node character. */
export function tagOnRightForNode(offset: number, cast: NodeCastSlot | undefined): boolean {
  if (cast) return cast.side === 'left';
  return offset < 0;
}

/**
 * Computes a sparse, non-overlapping cast plan for every unit along a course path.
 * - Never places characters on adjacent nodes (minimum global index gap of 2).
 * - Places node characters on the wide flank of the S-curve so `.node-tag` stays unobstructed.
 * - Adds peeking/sitting characters at alternating unit separators (`unitIndex > 0`).
 */
export function planPathCast(units: readonly CastUnitInput[]): UnitCastPlan[] {
  const plans: UnitCastPlan[] = [];
  let globalOffset = 0;
  let lastGlobalNodeCast = -99;
  let nodeCastCursor = 0;
  let sepCastCursor = 0;

  // Track which roles appeared in node slots so separators pick complementary roles
  const nodeRolesOrder: PathRole[] = ['researcher', 'dogFriend', 'doctor', 'mechanic', 'reader', 'gardener', 'traveler', 'observer'];

  for (let ui = 0; ui < units.length; ui++) {
    const u = units[ui]!;
    const nodeSlots: Record<number, NodeCastSlot> = {};

    const pickNodeIndices = (): number[] => {
      if (u.nodeCount <= 0) return [];
      if (u.nodeCount === 1) {
        return globalOffset - lastGlobalNodeCast >= 2 ? [0] : [];
      }
      if (u.nodeCount <= 4) {
        if (u.currentNodeIndex >= 0 && globalOffset + u.currentNodeIndex - lastGlobalNodeCast >= 2) {
          return [u.currentNodeIndex];
        }
        const preferred = u.nodeCount >= 3 ? Math.min(u.nodeCount - 2, 2) : 1;
        for (const idx of [preferred, 1, 0, u.nodeCount - 1]) {
          if (idx >= 0 && idx < u.nodeCount && globalOffset + idx - lastGlobalNodeCast >= 2) {
            return [idx];
          }
        }
        return [];
      }
      // Longer units (5+ nodes): up to 2 spaced characters with at least 3 nodes between them.
      const chosen: number[] = [];
      const first =
        u.currentNodeIndex >= 0 && u.currentNodeIndex <= Math.floor(u.nodeCount / 2)
          ? u.currentNodeIndex
          : 1;
      if (globalOffset + first - lastGlobalNodeCast >= 2) {
        chosen.push(first);
      }
      const secondCandidate =
        u.currentNodeIndex > Math.floor(u.nodeCount / 2) && u.currentNodeIndex - first >= 3
          ? u.currentNodeIndex
          : u.nodeCount - 2;
      if (
        secondCandidate < u.nodeCount &&
        (chosen.length === 0 || secondCandidate - chosen[0]! >= 3) &&
        globalOffset + secondCandidate - lastGlobalNodeCast >= 2
      ) {
        chosen.push(secondCandidate);
      }
      return chosen;
    };

    const indices = pickNodeIndices();
    for (const idx of indices) {
      const role = nodeRolesOrder[nodeCastCursor % nodeRolesOrder.length]!;
      nodeCastCursor += 1;
      const offset = u.waveOffsets[idx] ?? 0;
      nodeSlots[idx] = {
        role,
        side: wideSideForOffset(offset),
        attitude: attitudeFor(role, 'node'),
      };
      lastGlobalNodeCast = globalOffset + idx;
    }

    let separator: SeparatorCastSlot | null = null;
    if (ui > 0 && ui % 2 === 1) {
      const role = SEPARATOR_ROLES[sepCastCursor % SEPARATOR_ROLES.length]!;
      sepCastCursor += 1;
      const side: CastSide = sepCastCursor % 2 === 1 ? 'right' : 'left';
      const att = attitudeFor(role, 'separator');
      separator = {
        role,
        side,
        attitude: att === 'peek' ? 'peek' : 'sit',
      };
    }

    plans.push({ nodes: nodeSlots, separator });
    globalOffset += u.nodeCount;
  }

  return plans;
}
