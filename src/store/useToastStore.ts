import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { ToastItem as BaseToastItem } from '@/components/ui/ToastContainer';

export type ToastTone = NonNullable<BaseToastItem['tone']>;

export interface ToastItem extends BaseToastItem {
  durationMs?: number;
}

export interface AnnouncementState {
  polite: string;
  assertive: string;
  seq: number;
}

interface ToastStoreState {
  toasts: ToastItem[];
  announcement: AnnouncementState;
  pushToast: (input: Omit<ToastItem, 'id'> & { id?: string }) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  announce: (message: string, urgency?: 'polite' | 'assertive') => void;
}

const DEFAULT_TOAST_DURATION_MS = 3200;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let toastCounter = 0;

function clearTimer(id: string): void {
  const existing = timers.get(id);
  if (existing !== undefined) {
    clearTimeout(existing);
    timers.delete(id);
  }
}

export const useToastStore = create<ToastStoreState>()(
  subscribeWithSelector((set, get) => ({
    toasts: [],
    announcement: {
      polite: '',
      assertive: '',
      seq: 0,
    },

    pushToast: (input) => {
      toastCounter += 1;
      const id = input.id ?? `toast-${Date.now()}-${toastCounter}`;
      const durationMs = input.durationMs ?? DEFAULT_TOAST_DURATION_MS;
      const item: ToastItem = {
        ...input,
        id,
        tone: input.tone ?? 'info',
        durationMs,
      };

      clearTimer(id);

      set((state) => {
        const withoutSame = state.toasts.filter((t) => t.id !== id);
        return { toasts: [...withoutSame.slice(-3), item] };
      });

      if (durationMs > 0 && typeof setTimeout === 'function') {
        const timerId = setTimeout(() => {
          get().dismissToast(id);
        }, durationMs);
        timers.set(id, timerId);
      }

      return id;
    },

    dismissToast: (id) => {
      clearTimer(id);
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    },

    clearToasts: () => {
      for (const id of timers.keys()) {
        clearTimer(id);
      }
      set({ toasts: [] });
    },

    announce: (message, urgency = 'polite') => {
      const trimmed = message.trim();
      if (!trimmed) return;
      set((state) => ({
        announcement: {
          polite: urgency === 'polite' ? trimmed : state.announcement.polite,
          assertive:
            urgency === 'assertive' ? trimmed : state.announcement.assertive,
          seq: state.announcement.seq + 1,
        },
      }));
    },
  })),
);
