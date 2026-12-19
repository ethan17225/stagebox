import { useState, type JSX } from 'react';
import {
  Clock,
  Layers,
  Play,
  Repeat,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { TopBar } from '@/components/hud/TopBar';
import { ModeCard } from '@/components/hub/ModeCard';
import { ResumeMatchBanner } from '@/components/hub/ResumeMatchBanner';
import { TeamRosterEditor } from '@/components/hub/TeamRosterEditor';
import { TactileButton } from '@/components/ui/TactileButton';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { useDeviceCapabilities } from '@/hooks/useDeviceCapabilities';
import { loadLastRules } from '@/persistence/localPrefs';
import { useGameStore } from '@/store/useGameStore';
import { MODE_META, type GameMode } from '@/types/game';

export interface PlayHubProps {
  onOpenWordStudio: () => void;
  onOpenHistory: () => void;
  onOpenSetup: (mode?: GameMode) => void;
  onQuickPlay: (mode: GameMode) => void;
  onResumeMatch: () => void;
}

export function PlayHub({
  onOpenWordStudio,
  onOpenHistory,
  onOpenSetup,
  onQuickPlay,
  onResumeMatch,
}: PlayHubProps): JSX.Element {
  const initialMode = useGameStore((s) => s.rules.mode);
  const [selectedMode, setSelectedMode] = useState<GameMode>(initialMode);
  const { isMobile } = useDeviceCapabilities();

  const previewRules = loadLastRules(selectedMode);
  const isAlpha = selectedMode === 'ALPHA_CLUES';
  const modeAccent = isAlpha ? 'var(--accent-alpha)' : 'var(--accent-charades)';

  const handleQuickPlay = () => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    haptics.tap();
    onQuickPlay(selectedMode);
  };

  const handleOpenSetup = () => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    haptics.tap();
    onOpenSetup(selectedMode);
  };

  return (
    <div
      className="studio-grid relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden"
      style={{
        backgroundImage: `
          radial-gradient(circle at 18% 22%, ${isAlpha ? 'rgba(37,99,235,0.12)' : 'rgba(255,77,90,0.12)'} 0%, transparent 46%),
          radial-gradient(circle at 86% 78%, rgba(255,190,11,0.14) 0%, transparent 44%),
          radial-gradient(rgba(21,20,31,0.065) 1.35px, transparent 1.35px)
        `,
        backgroundSize: '100% 100%, 100% 100%, 22px 22px',
      }}
    >
      <TopBar
        onOpenWordStudio={onOpenWordStudio}
        onOpenHistory={onOpenHistory}
        asHeading
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-safe pb-safe pt-2 sm:px-6 lg:px-8 lg:py-6">
        <div className="grid w-full grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:items-center lg:gap-8">
          {/* Left Stage Showcase: Hero Copy + Dual Game Showcards */}
          <div className="flex flex-col gap-4 lg:col-span-7 lg:gap-5">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] px-3 py-1 text-[11px] font-extrabold tracking-wider text-[var(--ink-primary)] uppercase shadow-[0_2px_0_var(--ink-shadow)]">
                  <Sparkles size={13} strokeWidth={2.75} aria-hidden="true" />
                  Pass-and-Play Party Studio
                </span>
                <span
                  className="hidden items-center gap-1.5 rounded-full border-2 border-[var(--ink-primary)]/20 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-[var(--ink-secondary)] sm:inline-flex"
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: modeAccent }}
                  />
                  2–8 Teams · Instant Play
                </span>
              </div>

              <h2 className="font-display m-0 text-3xl font-extrabold leading-[1.06] tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-[2.9rem]">
                Pick a mode, pass the screen,{' '}
                <span
                  className="inline-block underline decoration-[4px] underline-offset-[7px]"
                  style={{ textDecorationColor: modeAccent }}
                >
                  steal the show.
                </span>
              </h2>
            </div>

            {/* Resumable unfinished match banner */}
            <ResumeMatchBanner onResumeMatch={onResumeMatch} />

            {/* Dual Game Showcards */}
            <section
              aria-label="Choose game mode"
              className="grid grid-cols-2 gap-2.5 sm:gap-4"
            >
              <ModeCard
                mode="CHARADES"
                selected={selectedMode === 'CHARADES'}
                onSelect={setSelectedMode}
                compact={isMobile}
              />
              <ModeCard
                mode="ALPHA_CLUES"
                selected={selectedMode === 'ALPHA_CLUES'}
                onSelect={setSelectedMode}
                compact={isMobile}
              />
            </section>
          </div>

          {/* Right Command Deck: Rules Snapshot + Team Roster + Launch Buttons */}
          <aside className="tactile-card flex flex-col gap-4 bg-[var(--surface-card)]/96 p-4 sm:p-5 lg:col-span-5 lg:p-6">
            {/* Live rule snapshot chips */}
            <div className="flex flex-wrap items-center gap-1.5 border-b-2 border-dashed border-[var(--ink-primary)]/15 pb-3">
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)] px-2 py-0.5 text-[10.5px] font-extrabold text-white sm:px-2.5 sm:py-1 sm:text-[11px]"
                style={{ backgroundColor: modeAccent }}
              >
                <Layers size={11} strokeWidth={2.75} aria-hidden="true" />
                {MODE_META[selectedMode].shortTitle}
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)]/25 bg-[var(--surface-muted)] px-2 py-0.5 font-mono-tabular text-[10.5px] font-bold text-[var(--ink-secondary)] sm:px-2.5 sm:py-1 sm:text-[11px]">
                <Clock size={11} strokeWidth={2.5} aria-hidden="true" />
                {previewRules.roundDurationSec}s
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)]/25 bg-[var(--surface-muted)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-secondary)] sm:px-2.5 sm:py-1 sm:text-[11px]">
                <Repeat size={11} strokeWidth={2.5} aria-hidden="true" />
                {isAlpha && previewRules.alphaEndCondition === 'COMPLETE_ALPHABET'
                  ? `${previewRules.alphaRangeStart}→${previewRules.alphaRangeEnd} Race`
                  : `${previewRules.roundsPerTeam} ${previewRules.roundsPerTeam === 1 ? 'round' : 'rounds'}`}
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)]/25 bg-[var(--surface-muted)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-secondary)] sm:px-2.5 sm:py-1 sm:text-[11px]">
                <SkipForward size={11} strokeWidth={2.5} aria-hidden="true" />
                {previewRules.passLimitPerRound === null
                  ? 'Free pass'
                  : `${previewRules.passLimitPerRound} pass`}
              </span>
            </div>

            {/* Expressive interactive roster grid */}
            <TeamRosterEditor compact={isMobile} />

            {/* Launch Controls */}
            <div className="flex flex-col gap-2.5 pt-1">
              <TactileButton
                variant={isAlpha ? 'alpha' : 'charades'}
                size="xl"
                fullWidth
                onClick={handleQuickPlay}
                className="!min-h-[60px] !rounded-[20px] !text-lg sm:!min-h-[64px] sm:!text-xl"
              >
                <Play size={22} strokeWidth={3} fill="currentColor" aria-hidden="true" />
                Quick Play {MODE_META[selectedMode].shortTitle}
              </TactileButton>

              <TactileButton
                variant="neutral"
                size="lg"
                fullWidth
                onClick={handleOpenSetup}
                className="!min-h-[50px] !rounded-[18px] !text-base"
              >
                <SlidersHorizontal size={18} strokeWidth={2.75} aria-hidden="true" />
                Customize Rules
              </TactileButton>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
