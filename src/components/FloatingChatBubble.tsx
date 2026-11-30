import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type {
  QuickReactionEmoji,
  RoomChatMessage,
  RoomRole,
  RoomSeatIndex,
} from '../types/duoplay';
import { useI18n } from '../i18n/LanguageContext';
import { LiveChatPanel } from './LiveChatPanel';

interface FloatingChatBubbleProps {
  messages: RoomChatMessage[];
  localRole: RoomRole;
  localSeat?: RoomSeatIndex;
  unreadCount: number;
  chatOpen: boolean;
  onToggleChat: () => void;
  onCloseChat: () => void;
  onSendMessage: (text: string) => Promise<void> | void;
  onSendReaction: (emoji: QuickReactionEmoji) => Promise<void> | void;
}

interface PreviewToast {
  id: string;
  senderName: string;
  text: string;
}

export function FloatingChatBubble({
  messages,
  localRole,
  localSeat,
  unreadCount,
  chatOpen,
  onToggleChat,
  onCloseChat,
  onSendMessage,
  onSendReaction,
}: FloatingChatBubbleProps) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<PreviewToast | null>(null);
  const lastSeenIdRef = useRef<string>(messages.length > 0 ? messages[messages.length - 1].id : '');
  const timerRef = useRef<number | null>(null);

  // Clear preview immediately when chat is opened
  useEffect(() => {
    if (chatOpen) {
      setPreview(null);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (messages.length > 0) {
        lastSeenIdRef.current = messages[messages.length - 1].id;
      }
    }
  }, [chatOpen, messages]);

  // Show single non-blocking 2.8s cream-glass preview pill next to the bubble when closed
  useEffect(() => {
    if (messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (latest.id === lastSeenIdRef.current) return;
    lastSeenIdRef.current = latest.id;

    const isMine =
      typeof latest.senderSeat === 'number' && localSeat !== undefined
        ? latest.senderSeat === localSeat
        : latest.sender === localRole;

    if (chatOpen || isMine) return;

    setPreview({
      id: latest.id,
      senderName: latest.senderName,
      text: latest.text,
    });

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setPreview(null);
      timerRef.current = null;
    }, 2800);
  }, [messages, chatOpen, localRole, localSeat]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const previewInitial = preview ? preview.senderName.trim().slice(0, 1).toUpperCase() || '?' : '';

  return (
    <>
      {/* Transparent 1-tap click-away layer — NO screen darkening */}
      {chatOpen && (
        <div
          data-testid="floating-chat-backdrop"
          aria-hidden="true"
          onClick={onCloseChat}
          className="fixed inset-0 z-[54] bg-transparent"
        />
      )}

      {/* Compact Translucent Floating Chat Drawer */}
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            key="floating-chat-panel"
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-20 right-4 sm:right-5 z-[55]"
          >
            <LiveChatPanel
              messages={messages}
              localRole={localRole}
              localSeat={localSeat}
              onSendMessage={onSendMessage}
              onSendReaction={onSendReaction}
              variant="floating"
              onClose={onCloseChat}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-disturbing pointer-events-none 2.8s cream-glass preview pill (never blocks board taps!) */}
      <AnimatePresence mode="wait">
        {preview && !chatOpen && (
          <motion.div
            key={preview.id}
            data-testid="floating-chat-preview"
            initial={{ opacity: 0, x: 12, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 8, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed bottom-7 right-21 z-[54] max-w-[220px] px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md border border-[#EAE4DC] shadow-[0_6px_18px_rgba(31,36,45,0.12)] flex items-center gap-1.5"
          >
            <span className="w-5 h-5 rounded-full bg-[#FFE8E2] text-[#FF6B57] text-[10px] font-black flex items-center justify-center shrink-0">
              {previewInitial}
            </span>
            <p className="text-[11px] font-semibold text-[#1F242D] truncate">
              <span className="text-[#FF6B57] font-extrabold">{preview.senderName}:</span>{' '}
              <span>{preview.text}</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tactile 3D Circular Floating Chat Bubble (Fixed bottom-5 right-5) */}
      <button
        type="button"
        data-testid="floating-chat-bubble"
        onClick={onToggleChat}
        aria-label={chatOpen ? t.chatCloseAria : t.chatOpenAria}
        aria-expanded={chatOpen}
        className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#FF6B57] hover:bg-[#F25743] text-white border-b-4 border-[#CC4432] shadow-[0_10px_24px_rgba(255,107,87,0.38)] flex items-center justify-center fixed bottom-5 right-5 z-[56] transition-all duration-200 hover:scale-105 active:scale-95 active:border-b-0 active:translate-y-0.5 cursor-pointer"
      >
        {chatOpen ? (
          <X className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
        ) : (
          <svg
            viewBox="0 0 28 28"
            className="w-6 h-6 sm:w-7 sm:h-7 shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M14 4.5C8.5 4.5 4.2 8.2 4.2 12.9C4.2 15.5 5.6 17.8 7.8 19.3L6.6 23.5L11.1 21.3C12 21.5 13 21.6 14 21.6C19.5 21.6 23.8 17.9 23.8 13.2C23.8 8.3 19.5 4.5 14 4.5Z"
              fill="currentColor"
              fillOpacity="0.18"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <circle cx="10.2" cy="13.1" r="1.4" fill="currentColor" className="animate-pulse" />
            <circle
              cx="14"
              cy="13.1"
              r="1.4"
              fill="currentColor"
              className="animate-pulse"
              style={{ animationDelay: '180ms' }}
            />
            <circle
              cx="17.8"
              cy="13.1"
              r="1.4"
              fill="currentColor"
              className="animate-pulse"
              style={{ animationDelay: '360ms' }}
            />
          </svg>
        )}

        {unreadCount > 0 && !chatOpen && (
          <span
            data-testid="floating-chat-unread"
            className="absolute -top-1 -right-1 min-w-[22px] h-[20px] px-1.5 rounded-full bg-[#DC2626] text-white text-[10px] font-black flex items-center justify-center border-2 border-[#FAF7F2] shadow-sm tabular-nums whitespace-nowrap animate-bounce"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    </>
  );
}
