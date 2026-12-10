export type ChatHeadEdge = 'left' | 'right';

export interface ChatHeadPosition {
  edge: ChatHeadEdge;
  /** Vertical position in pixels from the top of the viewport */
  y: number;
}

export interface ChatHeadBounds {
  viewportWidth: number;
  viewportHeight: number;
  /** Optional visualViewport height when a mobile virtual keyboard shrinks the visible area */
  visualViewportHeight?: number;
  /** Optional visualViewport vertical scroll offset on iOS Safari */
  visualViewportOffsetTop?: number;
  /** Optional explicit keyboard-open override */
  keyboardOpen?: boolean;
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
export const VIRTUAL_KEYBOARD_THRESHOLD_PX = 110;
export const CHAT_HEAD_DISMISS_RADIUS_PX = 68;
export const CHAT_HEAD_DISMISS_BOTTOM_OFFSET_PX = 56;

/**
 * Pure detector for an open mobile virtual keyboard based on the delta
 * between layout viewport height and visualViewport height.
 */
export function detectVirtualKeyboardOpen(
  layoutHeight: number,
  visualHeight: number,
  threshold = VIRTUAL_KEYBOARD_THRESHOLD_PX,
): boolean {
  if (!Number.isFinite(layoutHeight) || !Number.isFinite(visualHeight)) return false;
  return layoutHeight - visualHeight >= threshold;
}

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
 * Center coordinates (px) of the Messenger-style bottom-center circular ✕ dismiss zone.
 */
export function getDismissZoneCenter(bounds: ChatHeadBounds): { x: number; y: number } {
  const topMin = bounds.topSafeMargin ?? CHAT_HEAD_TOP_SAFE;
  return {
    x: Math.round(bounds.viewportWidth / 2),
    y: Math.round(Math.max(topMin, bounds.viewportHeight - CHAT_HEAD_DISMISS_BOTTOM_OFFSET_PX)),
  };
}

/**
 * Returns true when the dragged chat head's center is within the magnetic dismiss radius
 * of the bottom-center circular ✕ drop target.
 */
export function isWithinDismissZone(
  headX: number,
  headY: number,
  bounds: ChatHeadBounds,
  radiusPx = CHAT_HEAD_DISMISS_RADIUS_PX,
): boolean {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const headCenterX = headX + size / 2;
  const headCenterY = headY + size / 2;
  const target = getDismissZoneCenter(bounds);
  return Math.hypot(headCenterX - target.x, headCenterY - target.y) <= radiusPx;
}

/**
 * Clamps an arbitrary in-flight drag coordinate within safe screen margins.
 * When `allowBottomDismissZone` is true, relaxes the bottom Y clamp so the user
 * can comfortably drag the bubble down into the bottom-center circular ✕ dismiss target.
 */
export function clampDragPoint(
  x: number,
  y: number,
  bounds: ChatHeadBounds,
  allowBottomDismissZone = false,
): { x: number; y: number } {
  const size = bounds.headSize ?? CHAT_HEAD_SIZE;
  const margin = bounds.edgeMargin ?? CHAT_HEAD_EDGE_MARGIN;
  const maxX = Math.max(margin, bounds.viewportWidth - margin - size);
  const clampedY = allowBottomDismissZone
    ? (() => {
        const topMin = bounds.topSafeMargin ?? CHAT_HEAD_TOP_SAFE;
        const maxY = Math.max(topMin, bounds.viewportHeight - 16 - size);
        return Number.isFinite(y) ? Math.round(Math.min(maxY, Math.max(topMin, y))) : Math.round(maxY);
      })()
    : clampChatHeadY(y, bounds);
  return {
    x: Math.round(Math.min(maxX, Math.max(margin, x))),
    y: clampedY,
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
 * inside viewport bounds regardless of whether the chat head is snapped left or right,
 * and smoothly docks right above the mobile virtual keyboard via visualViewport metrics.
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

  const left =
    pos.edge === 'right'
      ? Math.max(margin, bounds.viewportWidth - margin - w)
      : margin;

  const visHeight =
    typeof bounds.visualViewportHeight === 'number' && bounds.visualViewportHeight > 0
      ? bounds.visualViewportHeight
      : bounds.viewportHeight;
  const visOffsetTop =
    typeof bounds.visualViewportOffsetTop === 'number' && Number.isFinite(bounds.visualViewportOffsetTop)
      ? Math.max(0, bounds.visualViewportOffsetTop)
      : 0;

  const keyboardOpen =
    bounds.keyboardOpen === true ||
    detectVirtualKeyboardOpen(bounds.viewportHeight, visHeight);

  if (keyboardOpen) {
    const kbPad = 8;
    const minTop = visOffsetTop + kbPad;
    const maxBottom = visOffsetTop + visHeight - kbPad;
    const availableHeight = Math.max(180, maxBottom - minTop);
    const h = Math.min(drawerHeight, availableHeight);
    const top = Math.max(minTop, maxBottom - h);
    return {
      left: Math.round(left),
      top: Math.round(top),
      width: Math.round(w),
      height: Math.round(h),
    };
  }

  const h = Math.min(drawerHeight, Math.max(260, visHeight - 96));

  // Prefer opening above the chat head if it's in the lower half, otherwise align near it
  const preferAboveTop = pos.y - h - 10;
  const preferBelowTop = pos.y + size + 10;
  const minTop = visOffsetTop + 64;
  const maxTop = Math.max(minTop, visOffsetTop + visHeight - margin - h);

  let top: number;
  if (preferAboveTop >= minTop) {
    top = preferAboveTop;
  } else if (preferBelowTop + h <= visOffsetTop + visHeight - margin) {
    top = preferBelowTop;
  } else {
    top = Math.min(maxTop, Math.max(minTop, visOffsetTop + visHeight - margin - h - 64));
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
