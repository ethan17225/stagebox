import { AnimatePresence, motion } from 'motion/react';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warn' | 'gold' | 'urgent';
  actionLabel?: string;
  onAction?: () => void;
}

export interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const TONE_CLASSES: Record<NonNullable<ToastItem['tone']>, string> = {
  info: 'bg-[var(--ink-primary)] text-[var(--stage-cream)]',
  success: 'bg-[var(--action-correct)] text-white',
  warn: 'bg-[var(--action-pass)] text-[var(--ink-primary)]',
  gold: 'bg-[var(--accent-gold)] text-[var(--ink-primary)]',
  urgent: 'bg-[var(--action-urgent)] text-white',
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed left-1/2 top-[max(4.5rem,calc(var(--safe-top)+4rem))] z-50 flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 460, damping: 30 }}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-full border-[2.5px] border-[var(--ink-primary)] px-4 py-2 text-sm font-extrabold shadow-[0_4px_0_var(--ink-shadow)] ${
              TONE_CLASSES[toast.tone ?? 'info']
            }`}
          >
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  onDismiss(toast.id);
                }}
                className="cursor-pointer rounded-full border-[2px] border-current px-2.5 py-0.5 text-xs font-extrabold underline-offset-2 hover:underline"
              >
                {toast.actionLabel}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
