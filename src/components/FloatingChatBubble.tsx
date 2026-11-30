import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { QuickReactionEmoji, RoomChatMessage, RoomRole } from '../types/duoplay';
import { LiveChatPanel } from './LiveChatPanel';

interface FloatingChatBubbleProps {
  messages: RoomChatMessage[];
  localRole: RoomRole;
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
  unreadCount,
  chatOpen,
  onToggleChat,
  onCloseChat,
  onSendMessage,
  onSendReaction,
}: FloatingChatBubbleProps) {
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

  // Show discreet 3-second toast preview next to the bubble when a new message arrives while closed
  useEffect(() => {
    if (messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (latest.id === lastSeenIdRef.current) return;
    lastSeenIdRef.current = latest.id;

    if (chatOpen || latest.sender === localRole) return;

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
    }, 3000);
  }, [messages, chatOpen, localRole]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <>
      {/* Compact Translucent Floating Chat Drawer (never hides the game board!) */}
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            key="floating-chat-panel"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.94 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-22 right-4 sm:right-6 z-50"
          >
            <LiveChatPanel
              messages={messages}
              localRole={localRole}
              onSendMessage={onSendMessage}
              onSendReaction={onSendReaction}
              variant="floating"
              onClose={onCloseChat}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Discreet 3-second Incoming Message Preview Bubble next to the Floating Button */}
      <AnimatePresence>
        {preview && !chatOpen && (
          <motion.button
            key={preview.id}
            type="button"
            data-testid="floating-chat-preview"
            onClick={() => {
              setPreview(null);
              onToggleChat();
            }}
            initial={{ opacity: 0, x: 14, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 10, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-8 right-22 z-40 max-w-[min(64vw,240px)] px-3.5 py-2 rounded-2xl rounded-br-sm bg-white/95 backdrop-blur-md border border-[#EAE4DC] shadow-[0_10px_28px_rgba(31,36,45,0.16)] text-left cursor-pointer"
          >
            <p className="text-xs font-bold text-[#1F242D] truncate">
              <span className="text-[#FF6B57] font-extrabold">{preview.senderName}:</span>{' '}
              <span>{preview.text}</span>{' '}
              <span aria-hidden="true">💬</span>
            </p>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Fluid Circular Floating Chat Bubble (Fixed bottom-right) */}
      <button
        type="button"
        data-testid="floating-chat-bubble"
        onClick={onToggleChat}
        aria-label={chatOpen ? 'Fermer le chat' : 'Ouvrir le chat'}
        aria-expanded={chatOpen}
        className="w-14 h-14 rounded-full bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-lg flex items-center justify-center fixed bottom-6 right-6 z-40 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer"
      >
        {chatOpen ? (
          <X className="w-6 h-6 shrink-0" />
        ) : (
          <svg
            viewBox="0 0 28 28"
            className="w-7 h-7 shrink-0"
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
            className="absolute -top-1 -right-1 min-w-[24px] h-[22px] px-1.5 rounded-full bg-[#DC2626] text-white text-[10px] font-black flex items-center justify-center border-2 border-[#FAF7F2] shadow-sm tabular-nums whitespace-nowrap"
          >
            • {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    </>
  );
}
