export type ChatHeadEdge = 'left' | 'right';

export interface ChatHeadPosition {
  edge: ChatHeadEdge;
  /** Vertical position in pixels from the top of the viewport */
  y: number;
}

export interface ChatHeadBounds {
  viewportWidth: number;
  viewportHeight: number;
  headSize?: number;
  edgeMargin?: number;
  topSafeMargin?: number;
  bottomSafeMargin?: number;
}

export const CHAT_HEAD_SIZE = 54;
export const CHAT_HEAD_EDGE_MARGIN = 12;
export const CHAT_HEAD_TOP_SAFE = 72;
export const CHAT_HEAD_BOTTOM_SAFE = 92;
export const CHAT_HEAD_DRAG_THRESHOLD_PX = 6;
export const CHAT_HEAD_STORAGE_KEY = 'titritgames_chat_head_pos_v1';

/**
 * Pure tap-vs-drag detector: movement strictly under 6px counts as a tap.
 */
export function isDragDistance(dx: number, dy: number, threshold = CHAT_HEAD_DRAG_THRESHOLD_PX): boolean {
  return Math.hypot(dx, dy) >= threshold;
}

/**
 * Clamps vertical Y position so the chat head never collides with the top navbar (72px)
 * or the bottom dice/action bar (92px).
 */
export function clampChatHeadY(y: number, bounds: ChatHeadBounds): number {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const topMin = bounds.topSafeMargin ?? CHAT_HEAD_TOP_SAFE;
  const bottomMargin = bounds.bottomSafeMargin ?? CHAT_HEAD_BOTTOM_SAFE;
  const maxY = Math.max(topMin, bounds.viewportHeight - bottomMargin - size);
  if (!Number.isFinite(y)) {
    return Math.round(maxY);
  }
  return Math.round(Math.min(maxY, Math.max(topMin, y)));
}

/**
 * Computes the snapped horizontal X coordinate (in px from left edge) for a given side edge.
 */
export function getSnappedX(edge: ChatHeadEdge, bounds: ChatHeadBounds): number {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const margin = bounds.edgeMargin ?? CHAT_HEAD_EDGE_MARGIN;
  if (edge === 'left') {
    return margin;
  }
  return Math.max(margin, Math.round(bounds.viewportWidth - margin - size));
}

/**
 * Clamps an arbitrary in-flight drag coordinate within safe screen margins.
 */
export function clampDragPoint(
  x: number,
  y: number,
  bounds: ChatHeadBounds,
): { x: number; y: number } {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const margin = bounds.edgeMargin ?? CHAT_HEAD_EDGE_MARGIN;
  const maxX = Math.max(margin, bounds.viewportWidth - margin - size);
  return {
    x: Math.round(Math.min(maxX, Math.max(margin, x))),
    y: clampChatHeadY(y, bounds),
  };
}

/**
 * Magnetically snaps a released drag coordinate to the nearest left or right screen edge
 * while preserving safely clamped vertical Y.
 */
export function snapToNearestEdge(
  x: number,
  y: number,
  bounds: ChatHeadBounds,
): ChatHeadPosition {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const centerX = x + size / 2;
  const edge: ChatHeadEdge = centerX < bounds.viewportWidth / 2 ? 'left' : 'right';
  return {
    edge,
    y: clampChatHeadY(y, bounds),
  };
}

/**
 * Computes the default resting position (bottom-right, safely above bottom dice bar).
 */
export function getDefaultChatHeadPosition(bounds: ChatHeadBounds): ChatHeadPosition {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const bottomMargin = bounds.bottomSafeMargin ?? CHAT_HEAD_BOTTOM_SAFE;
  const idealY = bounds.viewportHeight - bottomMargin - size;
  return {
    edge: 'right',
    y: clampChatHeadY(idealY, bounds),
  };
}

/**
 * Direction in which preview pills and drawers expand inward toward screen center.
 * - Snapped to right edge -> expands to the LEFT.
 * - Snapped to left edge -> expands to the RIGHT.
 */
export function getInwardDirection(edge: ChatHeadEdge): 'left' | 'right' {
  return edge === 'right' ? 'left' : 'right';
}

/**
 * Computes safe floating drawer anchor style coordinates so the drawer stays fully
 * inside viewport bounds regardless of whether the chat head is snapped left or right.
 */
export function computeDrawerAnchor(
  pos: ChatHeadPosition,
  bounds: ChatHeadBounds,
  drawerWidth = 340,
  drawerHeight = 395,
): { left: number; top: number; width: number; height: number } {
  const margin = bounds.edgeMargin ?? CHAT_HEAD_EDGE_MARGIN;
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const w = Math.min(drawerWidth, Math.max(240, bounds.viewportWidth - margin * 2));
  const h = Math.min(drawerHeight, Math.max(260, bounds.viewportHeight - 96));

  const left =
    pos.edge === 'right'
      ? Math.max(margin, bounds.viewportWidth - margin - w)
      : margin;

  // Prefer opening above the chat head if it's in the lower half, otherwise align near it
  const preferAboveTop = pos.y - h - 10;
  const preferBelowTop = pos.y + size + 10;
  const minTop = 64;
  const maxTop = Math.max(minTop, bounds.viewportHeight - margin - h);

  let top: number;
  if (preferAboveTop >= minTop) {
    top = preferAboveTop;
  } else if (preferBelowTop + h <= bounds.viewportHeight - margin) {
    top = preferBelowTop;
  } else {
    top = Math.min(maxTop, Math.max(minTop, bounds.viewportHeight - margin - h - 64));
  }

  return {
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(w),
    height: Math.round(h),
  };
}

export function loadPersistedChatHeadPosition(bounds: ChatHeadBounds): ChatHeadPosition {
  if (typeof window === 'undefined') {
    return getDefaultChatHeadPosition(bounds);
  }
  try {
    const raw = window.localStorage.getItem(CHAT_HEAD_STORAGE_KEY);
    if (!raw) return getDefaultChatHeadPosition(bounds);
    const parsed = JSON.parse(raw) as Partial<ChatHeadPosition>;
    if (parsed.edge !== 'left' && parsed.edge !== 'right') {
      return getDefaultChatHeadPosition(bounds);
    }
    const y = typeof parsed.y === 'number' && Number.isFinite(parsed.y)
      ? clampChatHeadY(parsed.y, bounds)
      : getDefaultChatHeadPosition(bounds).y;
    return { edge: parsed.edge, y };
  } catch {
    return getDefaultChatHeadPosition(bounds);
  }
}

export function savePersistedChatHeadPosition(pos: ChatHeadPosition): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CHAT_HEAD_STORAGE_KEY,
      JSON.stringify({ edge: pos.edge, y: Math.round(pos.y) }),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
