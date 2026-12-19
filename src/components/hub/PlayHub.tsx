import { useState, type JSX } from 'react';
import { Play, SlidersHorizontal, Sparkles } from 'lucide-react';
import { TopBar } from '@/components/hud/TopBar';
import { ModeCard } from '@/components/hub/ModeCard';
import { ResumeMatchBanner } from '@/components/hub/ResumeMatchBanner';
import { TeamRosterEditor } from '@/components/hub/TeamRosterEditor';
import { TactileButton } from '@/components/ui/TactileButton';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { useDeviceCapabilities } from '@/hooks/useDeviceCapabilities';
import { useGameStore } from '@/store/useGameStore';
import { useTeamStore } from '@/store/useTeamStore';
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
  const teamCount = useTeamStore((s) => s.teams.length);
  const { isMobile } = useDeviceCapabilities();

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

  const quickPlayVariant = selectedMode === 'CHARADES' ? 'charades' : 'alpha';

  return (
    <div className="pointer-events-none relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden">
      <TopBar
        onOpenWordStudio={onOpenWordStudio}
        onOpenHistory={onOpenHistory}
        asHeading
      />

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)]">
        {/* Desktop left ~55% tactile controls panel / Mobile bottom ~68% thumb-reachable stack */}
        <div className="order-2 flex min-h-0 flex-col justify-end lg:order-1 lg:justify-center">
          <div className="pointer-events-auto stagebox-scroll max-h-[60dvh] overflow-y-auto px-safe pb-safe pt-2 sm:px-5 lg:max-h-full lg:px-8 lg:py-4">
            <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3.5 rounded-[28px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--stage-cream)]/92 p-4 shadow-[0_8px_0_var(--ink-shadow)] backdrop-blur-xs sm:gap-4 sm:p-5 lg:mx-0 lg:bg-[var(--stage-cream)]/88 lg:p-6">
              {/* Tagline pill */}
              <div className="hidden items-center gap-2 sm:flex">
                <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] px-3 py-1 text-xs font-extrabold tracking-wide text-[var(--ink-primary)] uppercase shadow-[0_2px_0_var(--ink-shadow)]">
                  <Sparkles size={13} strokeWidth={2.75} aria-hidden="true" />
                  Party Game Studio
                </span>
                <span className="text-xs font-bold text-[var(--ink-muted)]">
                  Pick a mode, pass the screen, steal the show.
                </span>
              </div>

              {/* Resumable match banner */}
              <ResumeMatchBanner onResumeMatch={onResumeMatch} />

              {/* Dual hero ModeCards */}
              <section aria-label="Choose game mode" className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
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

              {/* Teams-only live strip + editor trigger */}
              <TeamRosterEditor compact={isMobile} />

              {/* Sub-15s boot primary CTA + Customize Rules secondary CTA */}
              <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-[1.45fr_1fr] sm:gap-3">
                <TactileButton
                  variant={quickPlayVariant}
                  size="xl"
                  fullWidth
                  onClick={handleQuickPlay}
                  className="!min-h-[58px] !rounded-[20px] !text-lg sm:!min-h-[62px] sm:!text-xl"
                >
                  <Play size={22} strokeWidth={3} fill="currentColor" aria-hidden="true" />
                  Quick Play {MODE_META[selectedMode].shortTitle}
                </TactileButton>

                <TactileButton
                  variant="neutral"
                  size="lg"
                  fullWidth
                  onClick={handleOpenSetup}
                  className="!min-h-[52px] !rounded-[20px] !text-base sm:!min-h-[62px]"
                >
                  <SlidersHorizontal size={19} strokeWidth={2.75} aria-hidden="true" />
                  Customize Rules
                </TactileButton>
              </div>
            </div>
          </div>
        </div>

        {/* Open transparent window for the interactive 2D mascot stage */}
        <div
          aria-hidden="true"
          className="order-1 flex min-h-[34dvh] flex-1 items-end justify-center pb-2 lg:order-2 lg:min-h-0 lg:items-end lg:justify-center lg:pb-7"
        >
          <div className="hidden items-center gap-2 rounded-full border-2 border-[var(--ink-primary)] bg-white/90 px-4 py-1.5 text-xs font-extrabold tracking-wide text-[var(--ink-primary)] shadow-[0_3px_0_var(--ink-shadow)] lg:inline-flex">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--action-correct)]" />
            Live 2D Stage · {teamCount} {teamCount === 1 ? 'Team' : 'Teams'} · Tap mascots!
          </div>
        </div>
      </main>
    </div>
  );
}
