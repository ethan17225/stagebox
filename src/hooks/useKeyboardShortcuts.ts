import { useEffect } from 'react';
import type { AppPhase } from '@/types/game';

export interface UseKeyboardShortcutsOptions {
  phase: AppPhase;
  hasBlockingTiePrompt?: boolean;
  onCorrect: () => void;
  onPass: () => void;
  onUndo: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onContinue: () => void;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('[contenteditable="true"], [contenteditable=""]')) return true;
  if (target.closest('dialog')) return true;
  return false;
}

function hasOpenModalDialog(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector('dialog[open]') !== null;
}

/**
 * Global desktop keyboard shortcuts with strict input/dialog focus guards.
 * PrivacyCurtain handles Space/Enter tap-to-start 3-2-1 countdown internally.
 */
export function useKeyboardShortcuts({
  phase,
  hasBlockingTiePrompt = false,
  onCorrect,
  onPass,
  onUndo,
  onTogglePause,
  onToggleMute,
  onContinue,
}: UseKeyboardShortcutsOptions): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key;
      const lower = key.toLowerCase();

      // Allow P to resume directly from PauseModal (<dialog open>), where focus sits inside the dialog
      if (phase === 'ROUND_PAUSED' && lower === 'p') {
        const t = e.target;
        const typing =
          t instanceof HTMLElement &&
          (t.tagName === 'INPUT' ||
            t.tagName === 'TEXTAREA' ||
            t.tagName === 'SELECT' ||
            t.isContentEditable);
        if (!typing) {
          e.preventDefault();
          onTogglePause();
          return;
        }
      }

      if (isInteractiveTarget(e.target) || hasOpenModalDialog()) return;

      // Global mute toggle
      if (lower === 'm') {
        e.preventDefault();
        onToggleMute();
        return;
      }

      if (phase === 'ROUND_ACTIVE') {
        if (e.code === 'Space' || key === ' ') {
          e.preventDefault();
          onCorrect();
          return;
        }
        if (lower === 's' || key === 'Backspace') {
          e.preventDefault();
          onPass();
          return;
        }
        if (lower === 'z') {
          e.preventDefault();
          onUndo();
          return;
        }
        if (lower === 'p') {
          e.preventDefault();
          onTogglePause();
          return;
        }
      }

      if (phase === 'ROUND_PAUSED') {
        if (lower === 'p') {
          e.preventDefault();
          onTogglePause();
          return;
        }
      }

      if (phase === 'ROUND_RECAP' && !hasBlockingTiePrompt) {
        if (key === 'Enter') {
          e.preventDefault();
          onContinue();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    phase,
    hasBlockingTiePrompt,
    onCorrect,
    onPass,
    onUndo,
    onTogglePause,
    onToggleMute,
    onContinue,
  ]);
}
