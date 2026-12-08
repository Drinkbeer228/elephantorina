export const BOLUS_ANCHOR_KEY = 'slonolingo.bolus.v1';
export const BOLUS_START_ID = '__start__';

export interface BolusNodeRef {
  id: string;
  kind: 'lesson' | 'review' | 'chest';
  done: boolean;
  /** Закрытые узлы (в т.ч. недоступное повторение) не могут быть точкой стояния Болюса. */
  locked?: boolean;
}

export interface BolusPlacement {
  /** Node ID where Bolus stands, or BOLUS_START_ID at the route start (empty course). */
  anchorId: string;
  /** True when anchored on a course node (false only for the start position). */
  onCompletedNode: boolean;
  /** Flat index of the anchored node in the course node list (-1 when at start). */
  nodeIndex: number;
}

/**
 * Болюс стоит на ближайшем доступном непройденном игровом узле (урок или повторение):
 * игрок сразу видит, что играть дальше. Сундуки, пройденные узлы и закрытые повторения пропускаются.
 */
export function getBolusPlacement(nodes: readonly BolusNodeRef[]): BolusPlacement {
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if ((n.kind === 'lesson' || n.kind === 'review') && !n.done && !n.locked) {
      return { anchorId: n.id, onCompletedNode: true, nodeIndex: i };
    }
  }
  // Всё пройдено: стоим на последнем игровом узле курса.
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i]!;
    if (n.kind === 'lesson' || n.kind === 'review') {
      return { anchorId: n.id, onCompletedNode: true, nodeIndex: i };
    }
  }
  return { anchorId: BOLUS_START_ID, onCompletedNode: false, nodeIndex: -1 };
}

export type BolusAnchorMap = Record<string, string>;

export function loadBolusAnchors(storage?: Pick<Storage, 'getItem'> | null): BolusAnchorMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(BOLUS_ANCHOR_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as BolusAnchorMap) : {};
  } catch {
    return {};
  }
}

export function saveBolusAnchors(map: BolusAnchorMap, storage?: Pick<Storage, 'setItem'> | null): void {
  if (!storage) return;
  try {
    storage.setItem(BOLUS_ANCHOR_KEY, JSON.stringify(map));
  } catch {
    /* storage unavailable */
  }
}

export interface BolusTransitionDecision {
  /** When non-null, Bolus should animate a jump from `fromId` to `toId`. */
  jump: { fromId: string; toId: string } | null;
  nextStoredAnchor: string;
}

/**
 * Decides whether Bolus should animate a forward jump or appear immediately
 * on the saved progress anchor without replaying old jumps on re-entry.
 */
export function resolveBolusTransition(
  nodes: readonly BolusNodeRef[],
  previousStoredAnchor: string | undefined,
  placement: BolusPlacement,
): BolusTransitionDecision {
  const targetId = placement.anchorId;

  // First time seeing this course with already-saved progress -> snap immediately (no old jump replay).
  if (previousStoredAnchor === undefined) {
    return { jump: null, nextStoredAnchor: targetId };
  }

  // Same anchor as last seen -> stay put (re-entry/reload).
  if (previousStoredAnchor === targetId) {
    return { jump: null, nextStoredAnchor: targetId };
  }

  // Only jump forward to a newly completed level node within normal progression distance.
  if (!placement.onCompletedNode) {
    return { jump: null, nextStoredAnchor: targetId };
  }

  const prevIndex =
    previousStoredAnchor === BOLUS_START_ID
      ? -1
      : nodes.findIndex((n) => n.id === previousStoredAnchor);

  if (previousStoredAnchor !== BOLUS_START_ID && prevIndex === -1) {
    return { jump: null, nextStoredAnchor: targetId };
  }

  const delta = placement.nodeIndex - prevIndex;
  if (delta <= 0 || delta > 4) {
    return { jump: null, nextStoredAnchor: targetId };
  }

  return {
    jump: { fromId: previousStoredAnchor, toId: targetId },
    nextStoredAnchor: targetId,
  };
}

export interface JumpKeyframe {
  offset: number;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotateDeg: number;
}

/** Generates smooth anticipation -> parabolic hop -> soft landing keyframes from delta (dx, dy) to (0, 0). */
export function buildJumpKeyframes(dx: number, dy: number): JumpKeyframe[] {
  const dist = Math.hypot(dx, dy);
  const downwardDrop = dy < 0 ? Math.abs(dy) * 0.55 : 0;
  const arc = Math.min(120, Math.max(42, dist * 0.3, downwardDrop + Math.abs(dx) * 0.12 + 26));
  const lean = dx === 0 ? 0 : Math.max(-7, Math.min(7, -dx * 0.05));

  const pt = (u: number) => {
    const x = dx * (1 - u);
    const linearY = dy * (1 - u);
    const lift = arc * 4 * u * (1 - u);
    return { x: Math.round(x * 10) / 10, y: Math.round((linearY - lift) * 10) / 10 };
  };

  const p1 = pt(0.24);
  const p2 = pt(0.5);
  const p3 = pt(0.78);

  return [
    { offset: 0, x: dx, y: dy, scaleX: 1, scaleY: 1, rotateDeg: 0 },
    { offset: 0.14, x: dx, y: dy + 3, scaleX: 1.1, scaleY: 0.86, rotateDeg: 0 },
    { offset: 0.34, x: p1.x, y: p1.y, scaleX: 0.92, scaleY: 1.09, rotateDeg: lean },
    { offset: 0.54, x: p2.x, y: p2.y, scaleX: 0.96, scaleY: 1.04, rotateDeg: lean * 0.4 },
    { offset: 0.72, x: p3.x, y: p3.y, scaleX: 0.93, scaleY: 1.07, rotateDeg: -lean * 0.3 },
    { offset: 0.84, x: 0, y: 2, scaleX: 1.09, scaleY: 0.88, rotateDeg: 0 },
    { offset: 0.93, x: 0, y: -1, scaleX: 0.98, scaleY: 1.03, rotateDeg: 0 },
    { offset: 1, x: 0, y: 0, scaleX: 1, scaleY: 1, rotateDeg: 0 },
  ];
}
