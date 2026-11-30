import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, Sparkles } from 'lucide-react';

export interface AppToast {
  id: number;
  message: string;
  tone?: 'success' | 'info' | 'accent';
}

interface ToastStackProps {
  toasts: AppToast[];
}

/**
 * Whisper-thin, non-disturbing top-edge micro-toast:
 * - Strictly `pointer-events-none` so it NEVER blocks taps on the board, dice, or toolbar
 * - Renders ONLY the single latest toast (replacing previous immediately, zero stacking)
 */
export function ToastStack({ toasts }: ToastStackProps) {
  const activeToast = toasts.length > 0 ? toasts[toasts.length - 1] : null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed top-2 left-1/2 -translate-x-1/2 z-50 px-3 max-w-[92vw]"
    >
      <AnimatePresence mode="wait">
        {activeToast && (
          <motion.div
            key={activeToast.id}
            data-testid="app-toast"
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/92 backdrop-blur-md border border-[#EAE4DC] text-[#1F242D] text-[11px] font-bold shadow-[0_6px_20px_rgba(31,36,45,0.10)] whitespace-nowrap max-w-full"
          >
            {activeToast.tone === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
            ) : activeToast.tone === 'accent' ? (
              <Sparkles className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
            ) : (
              <Info className="w-3.5 h-3.5 text-[#7C5CFC] shrink-0" />
            )}
            <span className="truncate">{activeToast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
