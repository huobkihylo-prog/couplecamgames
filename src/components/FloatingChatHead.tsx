import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import type {
  QuickReactionEmoji,
  RoomChatMessage,
  RoomReactionKind,
  RoomRole,
  RoomSeatIndex,
} from '../types/duoplay';
import { LiveChatPanel } from './LiveChatPanel';
import { useI18n } from '../i18n/LanguageContext';
import {
  CHAT_HEAD_SIZE,
  clampChatHeadY,
  clampDragPoint,
  computeDrawerAnchor,
  detectVirtualKeyboardOpen,
  getInwardDirection,
  getSnappedX,
  isDragDistance,
  loadPersistedChatHeadPosition,
  savePersistedChatHeadPosition,
  snapToNearestEdge,
  type ChatHeadBounds,
  type ChatHeadPosition,
} from '../utils/chatHeadPhysics';

interface FloatingChatHeadProps {
  messages: RoomChatMessage[];
  localRole: RoomRole;
  localSeat: RoomSeatIndex;
  unreadCount: number;
  chatOpen: boolean;
  onToggleChat: () => void;
  onCloseChat: () => void;
  onSendMessage: (text: string) => Promise<void> | void;
  onSendReaction: (emoji: QuickReactionEmoji) => Promise<void> | void;
  onSendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean> | void;
  reactionCooldownActive: boolean;
  reactionSfxMuted: boolean;
  onToggleReactionSfxMuted: () => void;
  quickBluffChips?: readonly string[];
  /** Extra bottom clearance in px on mobile viewports (< 1024px), e.g., above fixed Lobby bottom dock */
  mobileBottomSafeMargin?: number;
  /** When true (e.g., 8-Ball Pool), anchors the floating chat button cleanly in the bottom-left corner */
  anchorBottomLeft?: boolean;
}

interface PreviewBubble {
  id: string;
  senderName: string;
  text: string;
}

function getViewportBounds(mobileBottomSafeMargin?: number): ChatHeadBounds {
  if (typeof window === 'undefined') {
    return { viewportWidth: 1024, viewportHeight: 768 };
  }
  const vv = window.visualViewport;
  const vw = vv ? Math.round(vv.width) : window.innerWidth;
  const bottomSafeMargin =
    typeof mobileBottomSafeMargin === 'number' && vw < 1024
      ? mobileBottomSafeMargin
      : undefined;
  return {
    viewportWidth: vw,
    viewportHeight: window.innerHeight,
    visualViewportHeight: vv ? Math.round(vv.height) : window.innerHeight,
    visualViewportOffsetTop: vv ? Math.round(vv.offsetTop) : 0,
    bottomSafeMargin,
  };
}

function computeAnchorBottomLeftY(b: ChatHeadBounds): number {
  const isPortraitMobile = b.viewportWidth < 768 && b.viewportWidth < b.viewportHeight;
  const bottomInset = isPortraitMobile ? 82 : 14;
  return Math.max(72, b.viewportHeight - CHAT_HEAD_SIZE - bottomInset);
}

/**
 * Magnetic Messenger-style Draggable Floating Chat Head.
 *
 * - Unified Pointer Events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `setPointerCapture`)
 * - Tap (< 6px) toggles chat drawer; Drag (>= 6px) moves at 60fps via `translate3d` with `scale(1.08)`
 * - Magnetic spring snap (`280ms cubic-bezier(0.22, 1, 0.36, 1)`) to nearest left/right edge (`12px` margin)
 * - Safely clamped between top navbar (`72px`) and bottom dice bar (`92px`), auto-reclamped on resize
 * - Direction-aware 2.8s cream-glass preview pill (`max-w-[200px]`) and direction-aware floating drawer
 * - Uses `window.visualViewport` to position the floating chat drawer cleanly above mobile keyboards
 */
export function FloatingChatHead({
  messages,
  localRole,
  localSeat,
  unreadCount,
  chatOpen,
  onToggleChat,
  onCloseChat,
  onSendMessage,
  onSendReaction,
  onSendRoomReaction,
  reactionCooldownActive,
  reactionSfxMuted,
  onToggleReactionSfxMuted,
  quickBluffChips,
  mobileBottomSafeMargin,
  anchorBottomLeft = false,
}: FloatingChatHeadProps) {
  const { t } = useI18n();
  const [bounds, setBounds] = useState<ChatHeadBounds>(() =>
    getViewportBounds(mobileBottomSafeMargin),
  );
  const [snappedPos, setSnappedPos] = useState<ChatHeadPosition>(() => {
    const initialBounds = getViewportBounds(mobileBottomSafeMargin);
    if (anchorBottomLeft) {
      return {
        edge: 'left',
        y: computeAnchorBottomLeftY(initialBounds),
      };
    }
    return loadPersistedChatHeadPosition(initialBounds);
  });
  const [dragCoord, setDragCoord] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [preview, setPreview] = useState<PreviewBubble | null>(null);

  const lastSeenMsgIdRef = useRef<string | null>(
    messages.length > 0 ? messages[messages.length - 1].id : null,
  );
  const previewTimerRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);

  // Pointer drag tracking refs
  const pointerIdRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ clientX: number; clientY: number; headX: number; headY: number } | null>(
    null,
  );
  const didDragRef = useRef(false);
  const liveCoordRef = useRef<{ x: number; y: number } | null>(null);

  // Track window resize, orientation change, and mobile visualViewport (virtual keyboard)
  useEffect(() => {
    const handleLayoutResize = () => {
      const nextBounds = getViewportBounds(mobileBottomSafeMargin);
      setBounds(nextBounds);
      setSnappedPos((prev) =>
        anchorBottomLeft
          ? {
              edge: 'left',
              y: computeAnchorBottomLeftY(nextBounds),
            }
          : {
              edge: prev.edge,
              y: clampChatHeadY(prev.y, nextBounds),
            },
      );
    };
    const handleVisualViewportChange = () => {
      setBounds(getViewportBounds(mobileBottomSafeMargin));
    };

    handleLayoutResize();
    window.addEventListener('resize', handleLayoutResize);
    window.addEventListener('orientationchange', handleLayoutResize);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', handleVisualViewportChange);
    vv?.addEventListener('scroll', handleVisualViewportChange);

    return () => {
      window.removeEventListener('resize', handleLayoutResize);
      window.removeEventListener('orientationchange', handleLayoutResize);
      vv?.removeEventListener('resize', handleVisualViewportChange);
      vv?.removeEventListener('scroll', handleVisualViewportChange);
    };
  }, [mobileBottomSafeMargin, anchorBottomLeft]);

  // Snap to bottom-left when entering 8-Ball Pool, and restore persisted edge when leaving
  useEffect(() => {
    const nextBounds = getViewportBounds(mobileBottomSafeMargin);
    if (anchorBottomLeft) {
      setDragCoord(null);
      setSnappedPos({
        edge: 'left',
        y: computeAnchorBottomLeftY(nextBounds),
      });
    } else {
      setSnappedPos(loadPersistedChatHeadPosition(nextBounds));
    }
  }, [anchorBottomLeft, mobileBottomSafeMargin]);

  // Show direction-aware cream-glass preview pill for 2.8s when a new remote message arrives while closed
  useEffect(() => {
    if (messages.length === 0) {
      lastSeenMsgIdRef.current = null;
      return;
    }
    const latest = messages[messages.length - 1];
    if (latest.id === lastSeenMsgIdRef.current) return;
    lastSeenMsgIdRef.current = latest.id;

    const isFromPartner =
      typeof latest.senderSeat === 'number'
        ? latest.senderSeat !== localSeat
        : latest.sender !== localRole;
    if (!chatOpen && isFromPartner) {
      setPreview({
        id: latest.id,
        senderName: latest.senderName,
        text: latest.text,
      });
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
      previewTimerRef.current = window.setTimeout(() => {
        setPreview(null);
        previewTimerRef.current = null;
      }, 2800);
    }
  }, [messages, chatOpen, localRole, localSeat]);

  useEffect(() => {
    if (chatOpen) {
      setPreview(null);
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
    }
  }, [chatOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && chatOpen) {
        onCloseChat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    };
  }, [chatOpen, onCloseChat]);

  const restingX = useMemo(() => getSnappedX(snappedPos.edge, bounds), [snappedPos.edge, bounds]);
  const renderX = dragCoord ? dragCoord.x : restingX;
  const renderY = dragCoord ? dragCoord.y : snappedPos.y;
  const inwardDir = getInwardDirection(snappedPos.edge);

  const isKeyboardOpen = detectVirtualKeyboardOpen(
    bounds.viewportHeight,
    bounds.visualViewportHeight ?? bounds.viewportHeight,
  );

  const drawerRect = useMemo(
    () => computeDrawerAnchor(snappedPos, bounds, 340, 410),
    [snappedPos, bounds],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      // Only handle primary pointer (left mouse / touch / pen)
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const curX = dragCoord ? dragCoord.x : getSnappedX(snappedPos.edge, bounds);
      const curY = dragCoord ? dragCoord.y : snappedPos.y;
      pointerIdRef.current = e.pointerId;
      pointerStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        headX: curX,
        headY: curY,
      };
      liveCoordRef.current = { x: curX, y: curY };
      didDragRef.current = false;
      setIsSnapping(false);

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic pointer events in headless tests may not have an active browser pointer
      }
    },
    [bounds, dragCoord, snappedPos],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (pointerIdRef.current !== e.pointerId || !pointerStartRef.current) return;
      const dx = e.clientX - pointerStartRef.current.clientX;
      const dy = e.clientY - pointerStartRef.current.clientY;

      if (!didDragRef.current && isDragDistance(dx, dy)) {
        didDragRef.current = true;
        setIsDragging(true);
        setPreview(null);
      }

      if (didDragRef.current) {
        const clamped = clampDragPoint(
          pointerStartRef.current.headX + dx,
          pointerStartRef.current.headY + dy,
          bounds,
        );
        liveCoordRef.current = clamped;
        setDragCoord(clamped);
      }
    },
    [bounds],
  );

  const finishPointerInteraction = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
      if (pointerIdRef.current !== e.pointerId) return;
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      const wasDrag = didDragRef.current;
      const finalCoord = liveCoordRef.current;

      pointerIdRef.current = null;
      pointerStartRef.current = null;
      liveCoordRef.current = null;
      didDragRef.current = false;

      if (wasDrag && finalCoord) {
        const snapped = snapToNearestEdge(finalCoord.x, finalCoord.y, bounds);
        setIsDragging(false);
        setIsSnapping(true);
        setDragCoord(null);
        setSnappedPos(snapped);
        savePersistedChatHeadPosition(snapped);
        if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
        snapTimerRef.current = window.setTimeout(() => {
          setIsSnapping(false);
          snapTimerRef.current = null;
        }, 300);
      } else {
        setIsDragging(false);
        setDragCoord(null);
        if (!cancelled) {
          onToggleChat();
        }
      }
    },
    [bounds, onToggleChat],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onToggleChat();
      }
    },
    [onToggleChat],
  );

  return (
    <>
      {/* Transparent 1-Tap Click-Away Backdrop (zero screen darkening) */}
      {chatOpen && (
        <div
          data-testid="floating-chat-backdrop"
          aria-hidden="true"
          onClick={onCloseChat}
          className="fixed inset-0 z-[54] bg-transparent"
        />
      )}

      {/* Direction-Aware Floating Chat Drawer anchored to the chat head's snapped edge */}
      {chatOpen && (
        <div
          data-testid="floating-chat-drawer-wrapper"
          data-anchor-edge={snappedPos.edge}
          data-keyboard-open={isKeyboardOpen ? 'true' : 'false'}
          style={{
            left: drawerRect.left,
            top: drawerRect.top,
            width: drawerRect.width,
            height: drawerRect.height,
          }}
          className="fixed z-[55] chat-preview-slide-in transition-[top,height] duration-150 ease-out"
        >
          <LiveChatPanel
            messages={messages}
            localRole={localRole}
            localSeat={localSeat}
            onSendMessage={onSendMessage}
            onSendReaction={onSendReaction}
            onSendRoomReaction={onSendRoomReaction}
            reactionCooldownActive={reactionCooldownActive}
            reactionSfxMuted={reactionSfxMuted}
            onToggleReactionSfxMuted={onToggleReactionSfxMuted}
            variant="floating"
            quickBluffChips={quickBluffChips}
            onClose={onCloseChat}
          />
        </div>
      )}

      {/* Magnetic Draggable Chat Head + Direction-Aware Preview Pill */}
      {!(chatOpen && isKeyboardOpen) && (
      <div
        data-testid="floating-chat-head-container"
        data-edge={snappedPos.edge}
        data-anchored-bottom-left={anchorBottomLeft ? 'true' : 'false'}
        data-dragging={isDragging ? 'true' : 'false'}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: CHAT_HEAD_SIZE,
          height: CHAT_HEAD_SIZE,
          transform: `translate3d(${renderX}px, ${renderY}px, 0)`,
          transition:
            isSnapping && !isDragging
              ? 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
          willChange: 'transform',
        }}
        className="z-[56] pointer-events-none"
      >
        {/* Smart Direction-Aware Toast Preview Pill (slides inward, max-w-[200px]) */}
        {!chatOpen && !isDragging && preview && (
          <div
            key={preview.id}
            data-testid="floating-chat-preview"
            data-expand-dir={inwardDir}
            style={{
              top: '50%',
              transform: 'translateY(-50%)',
              ...(inwardDir === 'left'
                ? { right: CHAT_HEAD_SIZE + 10 }
                : { left: CHAT_HEAD_SIZE + 10 }),
            }}
            className="pointer-events-none absolute max-w-[200px] px-3 py-1.5 rounded-2xl bg-[#FFFDF9]/95 backdrop-blur-md border border-[#EAE4DC] shadow-[0_10px_24px_rgba(31,36,45,0.14)] text-xs text-[#1F242D] chat-preview-slide-in"
          >
            <p className="text-[10px] font-extrabold text-[#FF6B57] truncate leading-tight">
              {preview.senderName}
            </p>
            <p className="font-semibold text-[#1F242D] truncate leading-snug">
              {preview.text}
            </p>
          </div>
        )}

        {/* Glossy 3D Coral Chat Head Button */}
        <button
          type="button"
          data-testid="floating-chat-bubble-btn"
          data-edge={snappedPos.edge}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishPointerInteraction(e, false)}
          onPointerCancel={(e) => finishPointerInteraction(e, true)}
          onKeyDown={handleKeyDown}
          aria-expanded={chatOpen}
          aria-label={chatOpen ? t.chatCloseAria : t.chatDragAria}
          style={{
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            transform: isDragging ? 'scale(1.08)' : 'scale(1)',
            boxShadow: isDragging
              ? '0 18px 36px rgba(255, 107, 87, 0.45), 0 6px 14px rgba(31, 36, 45, 0.16)'
              : undefined,
          }}
          className={`pointer-events-auto relative w-[54px] h-[54px] rounded-full flex items-center justify-center transition-[transform,box-shadow,background-color] duration-150 cursor-grab active:cursor-grabbing ${
            chatOpen
              ? 'tactile-btn-dark text-white border-2 border-white'
              : 'tactile-btn-coral text-white border-2 border-white'
          }`}
        >
          {chatOpen ? <X className="w-5 h-5" /> : <MessageCircle className="w-6 h-6" />}

          {!chatOpen && unreadCount > 0 && (
            <span
              data-testid="chat-unread-badge"
              className="absolute -top-1 -end-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#1F242D] text-white text-[10px] font-black flex items-center justify-center border-2 border-white shadow-sm animate-bounce tabular-nums"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
      )}
    </>
  );
}
