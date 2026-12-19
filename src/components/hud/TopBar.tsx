import { useEffect, useId, useRef, useState, type JSX } from 'react';
import {
  BookOpen,
  History,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TogglePill } from '@/components/ui/TogglePill';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { useSettingsStore } from '@/store/useSettingsStore';
import type { ReducedMotionOverride } from '@/types/game';

export interface TopBarProps {
  onOpenWordStudio: () => void;
  onOpenHistory: () => void;
  asHeading?: boolean;
}

export function TopBar({
  onOpenWordStudio,
  onOpenHistory,
  asHeading = true,
}: TopBarProps): JSX.Element {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const volumeSliderId = useId();

  const masterVolume = useSettingsStore((s) => s.masterVolume);
  const muted = useSettingsStore((s) => s.muted);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const showVietnameseMeaning = useSettingsStore((s) => s.showVietnameseMeaning);
  const reducedMotionOverride = useSettingsStore((s) => s.reducedMotionOverride);

  const setMasterVolume = useSettingsStore((s) => s.setMasterVolume);
  const toggleMuted = useSettingsStore((s) => s.toggleMuted);
  const setHapticsEnabled = useSettingsStore((s) => s.setHapticsEnabled);
  const setShowVietnameseMeaning = useSettingsStore((s) => s.setShowVietnameseMeaning);
  const setReducedMotionOverride = useSettingsStore((s) => s.setReducedMotionOverride);

  useEffect(() => {
    audioEngine.setVolume(masterVolume);
    audioEngine.setMuted(muted);
  }, [masterVolume, muted]);

  useEffect(() => {
    if (!popoverOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !popoverRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setPopoverOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  const handleVolumeChange = (nextPercent: number) => {
    const normalized = Math.max(0, Math.min(1, nextPercent / 100));
    setMasterVolume(normalized);
    audioEngine.setVolume(normalized);
    if (muted && normalized > 0) {
      toggleMuted();
      audioEngine.setMuted(false);
    }
  };

  const playTestChime = () => {
    audioEngine.unlock();
    if (!muted && masterVolume > 0) {
      audioEngine.playCorrect(2);
    }
  };

  const wordmark = (
    <span className="inline-flex items-center gap-2.5 sm:gap-3">
      {/* Layered tactile card-stack STAGEBOX emblem */}
      <span
        aria-hidden="true"
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-gold)] shadow-[0_3px_0_var(--ink-shadow)] sm:h-11 sm:w-11"
      >
        <svg viewBox="0 0 28 28" className="relative z-10 h-6 w-6" fill="none">
          <rect
            x="4"
            y="8"
            width="15"
            height="14"
            rx="3.5"
            transform="rotate(-8 4 8)"
            fill="#FF4D5A"
            stroke="#15141F"
            strokeWidth="2.2"
          />
          <rect
            x="9"
            y="6"
            width="15"
            height="15"
            rx="3.5"
            transform="rotate(6 9 6)"
            fill="#FFFFFF"
            stroke="#15141F"
            strokeWidth="2.2"
          />
          <path d="M13 13.5L15.2 15.8L19.5 11.2" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
          STAGEBOX
        </span>
        <span className="hidden text-[10px] font-extrabold tracking-[0.14em] text-[var(--ink-muted)] uppercase sm:block">
          Party Studio
        </span>
      </span>
    </span>
  );

  return (
    <header className="relative z-30 mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-safe pt-safe pb-2 sm:px-6 lg:px-8 lg:pt-5">
      <div className="flex items-center gap-2">
        {asHeading ? (
          <h1 className="m-0 leading-none">{wordmark}</h1>
        ) : (
          <div className="leading-none">{wordmark}</div>
        )}
      </div>

      <nav aria-label="Studio tools" className="relative flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            audioEngine.unlock();
            audioEngine.playUiTap();
            haptics.tap();
            onOpenWordStudio();
          }}
          aria-label="Open Word Studio"
          className="tactile-btn !min-h-[44px] !rounded-[14px] px-3 sm:px-3.5"
          style={{
            ['--btn-depth' as string]: '4px',
            ['--btn-bg' as string]: 'var(--surface-card)',
            ['--btn-fg' as string]: 'var(--ink-primary)',
          }}
        >
          <BookOpen size={18} strokeWidth={2.5} aria-hidden="true" />
          <span className="hidden text-sm font-bold sm:inline">Words</span>
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.unlock();
            audioEngine.playUiTap();
            haptics.tap();
            onOpenHistory();
          }}
          aria-label="Open Match History"
          className="tactile-btn !min-h-[44px] !rounded-[14px] px-3 sm:px-3.5"
          style={{
            ['--btn-depth' as string]: '4px',
            ['--btn-bg' as string]: 'var(--surface-card)',
            ['--btn-fg' as string]: 'var(--ink-primary)',
          }}
        >
          <History size={18} strokeWidth={2.5} aria-hidden="true" />
          <span className="hidden text-sm font-bold sm:inline">History</span>
        </button>

        <button
          ref={triggerRef}
          type="button"
          aria-label={
            muted
              ? 'Sound muted — open audio and display settings'
              : 'Audio and display settings'
          }
          aria-expanded={popoverOpen}
          aria-controls={popoverId}
          onClick={() => {
            audioEngine.unlock();
            haptics.tap();
            setPopoverOpen((prev) => !prev);
          }}
          className="tactile-btn !min-h-[44px] !min-w-[44px] !rounded-[14px] px-2.5 sm:px-3"
          style={{
            ['--btn-depth' as string]: '4px',
            ['--btn-bg' as string]: muted
              ? 'var(--action-urgent-tint)'
              : 'var(--surface-card)',
            ['--btn-fg' as string]: muted
              ? 'var(--action-urgent-shadow)'
              : 'var(--ink-primary)',
          }}
        >
          {muted ? (
            <VolumeX size={18} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <SlidersHorizontal size={18} strokeWidth={2.5} aria-hidden="true" />
          )}
          <span className="hidden text-sm font-bold sm:inline">
            {muted ? 'Muted' : 'Settings'}
          </span>
        </button>

        {popoverOpen && (
          <div
            ref={popoverRef}
            id={popoverId}
            role="region"
            aria-label="Audio and display preferences"
            className="popover-enter tactile-card absolute top-[calc(100%+10px)] right-0 z-50 w-[min(92vw,328px)] space-y-3.5 bg-[var(--stage-cream)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Studio Controls
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  toggleMuted();
                  haptics.tap();
                }}
                aria-pressed={muted}
                className="tactile-btn tactile-btn-sm !min-h-[38px] px-3 text-xs"
                style={{
                  ['--btn-bg' as string]: muted
                    ? 'var(--action-urgent)'
                    : 'var(--action-correct)',
                  ['--btn-fg' as string]: '#FFFFFF',
                  ['--btn-shadow' as string]: muted
                    ? 'var(--action-urgent-shadow)'
                    : 'var(--action-correct-shadow)',
                }}
              >
                {muted ? (
                  <>
                    <VolumeX size={14} strokeWidth={2.75} aria-hidden="true" />
                    Muted
                  </>
                ) : (
                  <>
                    <Volume2 size={14} strokeWidth={2.75} aria-hidden="true" />
                    Sound On
                  </>
                )}
              </button>
            </div>

            <div className="rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[var(--ink-secondary)]">
                <label htmlFor={volumeSliderId}>Master Volume</label>
                <span className="font-mono-tabular">
                  {muted ? '0%' : `${Math.round(masterVolume * 100)}%`}
                </span>
              </div>
              <input
                id={volumeSliderId}
                type="range"
                min={0}
                max={100}
                step={2}
                value={muted ? 0 : Math.round(masterVolume * 100)}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                onPointerUp={playTestChime}
                onTouchEnd={playTestChime}
                onKeyUp={(e) => {
                  if (
                    e.key === 'ArrowLeft' ||
                    e.key === 'ArrowRight' ||
                    e.key === 'ArrowUp' ||
                    e.key === 'ArrowDown'
                  ) {
                    playTestChime();
                  }
                }}
                className="h-2.5 w-full cursor-pointer appearance-none rounded-full border-2 border-[var(--ink-primary)] bg-[var(--surface-muted)] accent-[var(--accent-alpha)]"
              />
            </div>

            <TogglePill
              checked={showVietnameseMeaning}
              onChange={(checked) => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                haptics.tap();
                setShowVietnameseMeaning(checked);
              }}
              label="Vietnamese meanings"
              description="Show Nghĩa tiếng Việt hints on word cards"
              accentColor="var(--accent-alpha)"
            />

            <TogglePill
              checked={hapticsEnabled}
              onChange={(checked) => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                setHapticsEnabled(checked);
              }}
              label="Haptic buzz"
              description="Tactile vibration on taps and countdowns"
              accentColor="var(--action-correct)"
            />

            <div>
              <div className="mb-1.5 text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                Motion
              </div>
              <SegmentedControl<ReducedMotionOverride>
                ariaLabel="Motion preference"
                size="sm"
                fullWidth
                value={reducedMotionOverride}
                onChange={(val) => {
                  audioEngine.unlock();
                  audioEngine.playUiTap();
                  haptics.tap();
                  setReducedMotionOverride(val);
                }}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'no-preference', label: 'Full' },
                  { value: 'reduce', label: 'Reduce' },
                ]}
              />
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
