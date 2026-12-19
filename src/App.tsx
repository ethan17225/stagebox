import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ToastContainer } from '@/components/ui';
import { PlayHub } from '@/components/hub/PlayHub';
import { HistoryModal } from '@/components/hub/HistoryModal';
import { WordPackManager } from '@/components/hub/WordPackManager';
import { MatchSetupSheet } from '@/components/setup/MatchSetupSheet';
import { ActiveRoundOverlay } from '@/components/round/ActiveRoundOverlay';
import { PauseModal } from '@/components/round/PauseModal';
import { PrivacyCurtain } from '@/components/round/PrivacyCurtain';
import { RoundRecap } from '@/components/recap/RoundRecap';
import { TieResolutionPrompt } from '@/components/recap/TieResolutionPrompt';
import { PodiumOverlay } from '@/components/podium/PodiumOverlay';
import { ALL_BUILT_IN_PACKS } from '@/data';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { timerController } from '@/engine/timerController';
import { wakeLockManager } from '@/engine/wakeLock';
import { useDeviceCapabilities } from '@/hooks/useDeviceCapabilities';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { syncBuiltInPacks } from '@/persistence/db';
import { useGameStore } from '@/store/useGameStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useTeamStore } from '@/store/useTeamStore';
import { useToastStore } from '@/store/useToastStore';
import { CelebrationFxCanvas } from '@/components/fx/CelebrationFxCanvas';
import { triggerCardDecision, triggerRoundBurst } from '@/engine/fxSignals';
import { TEAM_COLORS, type GameMode } from '@/types/game';

const PHASE_TITLES: Record<string, string> = {
  HUB: 'STAGEBOX — Party Word Game Studio',
  SETUP: 'Match Setup | STAGEBOX',
  PRIVACY_CURTAIN: 'Pass the Device | STAGEBOX',
  ROUND_ACTIVE: 'Active Round | STAGEBOX',
  ROUND_PAUSED: 'Paused | STAGEBOX',
  ROUND_RECAP: 'Round Recap | STAGEBOX',
  SUDDEN_DEATH: 'Tiebreaker | STAGEBOX',
  PODIUM_SEQUENCE: 'Podium Reveal | STAGEBOX',
  PODIUM_FINAL: 'Podium Finale | STAGEBOX',
};

export function App() {
  const { isMobile, isLandscape, reducedMotion } = useDeviceCapabilities();

  // Game store slices
  const phase = useGameStore((s) => s.phase);
  const rules = useGameStore((s) => s.rules);
  const matchTeams = useGameStore((s) => s.teams);
  const turnOrder = useGameStore((s) => s.turnOrder);
  const currentRoundNumber = useGameStore((s) => s.currentRoundNumber);
  const currentTurnIndex = useGameStore((s) => s.currentTurnIndex);
  const teamScores = useGameStore((s) => s.teamScores);
  const teamAlphaLetters = useGameStore((s) => s.teamAlphaLetters);
  const roundsHistory = useGameStore((s) => s.roundsHistory);
  const activeRound = useGameStore((s) => s.activeRound);
  const lastRecap = useGameStore((s) => s.lastRecap);
  const suddenDeathTeamIds = useGameStore((s) => s.suddenDeathTeamIds);
  const pendingTieTeamIds = useGameStore((s) => s.pendingTieTeamIds);
  const isCoChampions = useGameStore((s) => s.isCoChampions);
  const podiumBeat = useGameStore((s) => s.podiumBeat);
  const raceTriggeredInRound = useGameStore((s) => s.raceTriggeredInRound);
  const teamAlphaCompleted = useGameStore((s) => s.teamAlphaCompleted);

  const startQuickMatch = useGameStore((s) => s.startQuickMatch);
  const startMatch = useGameStore((s) => s.startMatch);
  const updateRules = useGameStore((s) => s.updateRules);
  const beginRound = useGameStore((s) => s.beginRound);
  const pauseRound = useGameStore((s) => s.pauseRound);
  const resumeRound = useGameStore((s) => s.resumeRound);
  const registerCorrect = useGameStore((s) => s.registerCorrect);
  const registerPass = useGameStore((s) => s.registerPass);
  const undoLastAction = useGameStore((s) => s.undoLastAction);
  const handleTimerExpired = useGameStore((s) => s.handleTimerExpired);
  const overrideRoundEventOutcome = useGameStore((s) => s.overrideRoundEventOutcome);
  const commitRecapAndContinue = useGameStore((s) => s.commitRecapAndContinue);
  const startSuddenDeath = useGameStore((s) => s.startSuddenDeath);
  const crownCoChampions = useGameStore((s) => s.crownCoChampions);
  const finishEarlyToPodium = useGameStore((s) => s.finishEarlyToPodium);
  const setPodiumBeat = useGameStore((s) => s.setPodiumBeat);
  const rematch = useGameStore((s) => s.rematch);
  const returnToHub = useGameStore((s) => s.returnToHub);
  const resumeFromSnapshot = useGameStore((s) => s.resumeFromSnapshot);
  const recomputeStandings = useGameStore((s) => s.recomputeStandings);

  const hubTeams = useTeamStore((s) => s.teams);

  // Settings store
  const masterVolume = useSettingsStore((s) => s.masterVolume);
  const muted = useSettingsStore((s) => s.muted);
  const reducedMotionOverride = useSettingsStore((s) => s.reducedMotionOverride);
  const showVietnameseMeaning = useSettingsStore((s) => s.showVietnameseMeaning);
  const showKeyboardHints = useSettingsStore((s) => s.showKeyboardHints);
  const toggleMuted = useSettingsStore((s) => s.toggleMuted);
  const toggleVietnameseMeaning = useSettingsStore((s) => s.toggleVietnameseMeaning);

  // Toast & live-region announcements
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);
  const pushToast = useToastStore((s) => s.pushToast);
  const clearToasts = useToastStore((s) => s.clearToasts);
  const announce = useToastStore((s) => s.announce);
  const announcement = useToastStore((s) => s.announcement);

  // Local UI state for sheets/modals & high-frequency timer display
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupMidMatch, setSetupMidMatch] = useState(false);
  const [wordStudioOpen, setWordStudioOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [passShakeSeq, setPassShakeSeq] = useState(0);

  const prevPhaseRef = useRef(phase);
  const lastAlphaBonusRef = useRef<number | undefined>(undefined);
  const lastUrgentSecRef = useRef<number>(-1);

  // Sync built-in word packs into IndexedDB & attach Web Audio unlock listeners on mount
  useEffect(() => {
    audioEngine.attachUnlockListeners();
    void syncBuiltInPacks(ALL_BUILT_IN_PACKS).catch(() => {});
    return () => {
      audioEngine.detachUnlockListeners();
    };
  }, []);

  // Keep AudioEngine synced with user volume & mute settings
  useEffect(() => {
    audioEngine.setVolume(masterVolume);
    audioEngine.setMuted(muted);
  }, [masterVolume, muted]);

  // Clear stale Hub/action toasts when entering dramatic Curtain or Podium phases
  useEffect(() => {
    if (phase === 'PRIVACY_CURTAIN' || phase === 'PODIUM_SEQUENCE') {
      clearToasts();
    }
  }, [phase, clearToasts]);

  // Apply explicit reduced-motion override attribute on root <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-reduced-motion', reducedMotionOverride);
  }, [reducedMotionOverride]);

  // Update document.title dynamically per phase
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = PHASE_TITLES[phase] ?? 'STAGEBOX';
    }
  }, [phase]);

  // Manage Screen Wake Lock across active party gameplay phases
  useEffect(() => {
    const needsWakeLock =
      phase === 'PRIVACY_CURTAIN' ||
      phase === 'ROUND_ACTIVE' ||
      phase === 'ROUND_PAUSED' ||
      phase === 'SUDDEN_DEATH';

    if (needsWakeLock) {
      void wakeLockManager.acquire();
    } else {
      void wakeLockManager.release();
    }
  }, [phase]);

  // Release wake lock & stop timer on full unmount
  useEffect(() => {
    return () => {
      timerController.stop();
      void wakeLockManager.release();
    };
  }, []);

  // TimerController lifecycle synced cleanly with ROUND_ACTIVE / ROUND_PAUSED
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = phase;

    if (phase === 'ROUND_ACTIVE' && activeRound) {
      if (prevPhase === 'ROUND_PAUSED' && timerController.getRemainingMs() > 0) {
        setRemainingMs(timerController.getRemainingMs());
        timerController.resume();
        return;
      }

      lastUrgentSecRef.current = -1;
      setRemainingMs(activeRound.remainingMs);

      timerController.start(activeRound.remainingMs, {
        onTick: (sec, ms) => {
          setRemainingMs(ms);
          if (sec > 0 && sec <= 10 && sec !== lastUrgentSecRef.current) {
            lastUrgentSecRef.current = sec;
            audioEngine.playTickUrgent(sec);
            if (sec <= 3) {
              haptics.urgentTick();
            }
          }
          if (sec === 10) {
            announce('10 seconds left', 'assertive');
          }
        },
        onSubSecond: (ms) => {
          setRemainingMs(ms);
        },
        onExpire: () => {
          setRemainingMs(0);
          audioEngine.playBuzzer();
          haptics.buzzer();
          announce('Time is up!', 'assertive');
          handleTimerExpired();
        },
      });
      return;
    }

    if (phase === 'ROUND_PAUSED') {
      const pausedMs = timerController.pause();
      setRemainingMs(pausedMs || activeRound?.remainingMs || 0);
      return;
    }

    timerController.stop();
    setRemainingMs(0);
  }, [phase, activeRound?.startedAtMs, announce, handleTimerExpired]);

  // Detect A→Z wrap bonus during active round
  useEffect(() => {
    const ts = activeRound?.lastAlphaBonusTriggeredAt;
    if (!ts || ts === lastAlphaBonusRef.current) return;
    lastAlphaBonusRef.current = ts;
    audioEngine.playAlphaComplete();
    triggerRoundBurst('ALPHA', activeRound?.currentStreak ?? 0, rules.alphaCompleteBonusPoints);
    haptics.victory();
    pushToast({
      message: `ALPHABET COMPLETE! +${rules.alphaCompleteBonusPoints} Bonus!`,
      tone: 'gold',
      durationMs: 2800,
    });
    announce(`Alphabet complete! Plus ${rules.alphaCompleteBonusPoints} bonus points!`, 'assertive');
  }, [activeRound?.lastAlphaBonusTriggeredAt, rules.alphaCompleteBonusPoints, pushToast, announce]);

  // Derived active team & standings
  const isHubPhase = phase === 'HUB' || phase === 'SETUP';
  const activeTeams = isHubPhase
    ? hubTeams
    : matchTeams.length >= 2
      ? matchTeams
      : hubTeams;

  const currentTeamId = useMemo(() => {
    if (phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED') {
      return activeRound?.teamId ?? null;
    }
    if (phase === 'ROUND_RECAP') {
      return lastRecap?.teamId ?? null;
    }
    if (suddenDeathTeamIds.length > 0) {
      return suddenDeathTeamIds[currentTurnIndex] ?? null;
    }
    return turnOrder[currentTurnIndex] ?? activeTeams[0]?.id ?? null;
  }, [
    phase,
    activeRound?.teamId,
    lastRecap?.teamId,
    suddenDeathTeamIds,
    turnOrder,
    currentTurnIndex,
    activeTeams,
  ]);

  const currentTeam = useMemo(
    () => activeTeams.find((t) => t.id === currentTeamId) ?? activeTeams[0] ?? null,
    [activeTeams, currentTeamId]
  );

  const standings = useMemo(() => {
    return recomputeStandings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, lastRecap, roundsHistory, matchTeams, rules, teamAlphaLetters, teamScores, recomputeStandings]);

  const tiedTeams = useMemo(
    () => activeTeams.filter((t) => pendingTieTeamIds.includes(t.id)),
    [activeTeams, pendingTieTeamIds]
  );

  // Action handlers
  const handleCorrect = useCallback(() => {
    const res = registerCorrect();
    if (!res.ok) return;
    const streak = res.event?.streakAtTime ?? 1;
    audioEngine.playCorrect(streak);
    triggerCardDecision('CORRECT');
    triggerRoundBurst('CORRECT', streak, res.event?.awardedPoints ?? 1);
    haptics.streakHit(streak);
    if (res.event) {
      announce(`Correct: ${res.event.wordText}. Streak ${streak}.`);
    }
  }, [registerCorrect, announce]);

  const handlePassBlocked = useCallback(() => {
    setPassShakeSeq((s) => s + 1);
    haptics.pass();
    pushToast({
      message: 'No passes left',
      tone: 'urgent',
      durationMs: 2000,
    });
    announce('No passes left');
  }, [pushToast, announce]);

  const handlePass = useCallback(() => {
    const res = registerPass();
    if (!res.ok) {
      if (res.reason === 'PASS_LIMIT_REACHED') {
        handlePassBlocked();
      }
      return;
    }
    audioEngine.playPass();
    triggerCardDecision('PASS');
    triggerRoundBurst('PASS');
    haptics.pass();
    if (res.event) {
      announce(`Passed: ${res.event.wordText}.`);
    }
  }, [registerPass, handlePassBlocked, announce]);

  const handleUndo = useCallback(() => {
    const res = undoLastAction();
    if (!res.ok) return;
    audioEngine.playUndo();
    triggerCardDecision('FLIP_IN');
    haptics.undo();
    if (res.undone) {
      announce(`Undid ${res.undone.outcome.toLowerCase()} for ${res.undone.wordText}.`);
    }
  }, [undoLastAction, announce]);

  const handleTogglePause = useCallback(() => {
    audioEngine.playUiTap();
    if (phase === 'ROUND_ACTIVE') {
      pauseRound();
    } else if (phase === 'ROUND_PAUSED') {
      resumeRound();
    }
  }, [phase, pauseRound, resumeRound]);

  const handleToggleMute = useCallback(() => {
    toggleMuted();
  }, [toggleMuted]);

  const handleContinueRecap = useCallback(() => {
    audioEngine.playUiTap();
    commitRecapAndContinue();
  }, [commitRecapAndContinue]);

  const handleOpenSetup = useCallback(
    (midMatch = false, mode?: GameMode) => {
      audioEngine.playUiTap();
      if (mode && !midMatch) {
        updateRules({ mode });
      }
      setSetupMidMatch(midMatch);
      setSetupOpen(true);
    },
    [updateRules]
  );

  const handleQuickPlay = useCallback(
    (mode: GameMode) => {
      audioEngine.unlock();
      audioEngine.playUiTap();
      startQuickMatch(mode, hubTeams);
    },
    [startQuickMatch, hubTeams]
  );

  const handleStartFromSetup = useCallback(() => {
    setSetupOpen(false);
    setSetupMidMatch(false);
    audioEngine.unlock();
    audioEngine.playUiTap();
    startMatch(hubTeams);
  }, [startMatch, hubTeams]);

  const handleResumeMatch = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    resumeFromSnapshot();
  }, [resumeFromSnapshot]);

  // Global desktop keyboard shortcuts
  useKeyboardShortcuts({
    phase,
    hasBlockingTiePrompt: phase === 'SUDDEN_DEATH' || pendingTieTeamIds.length >= 2,
    onCorrect: handleCorrect,
    onPass: handlePass,
    onUndo: handleUndo,
    onTogglePause: handleTogglePause,
    onToggleMute: handleToggleMute,
    onContinue: handleContinueRecap,
  });

  // Compute recap continue CTA label
  const recapContinueLabel = useMemo(() => {
    if (suddenDeathTeamIds.length > 0) {
      return currentTurnIndex + 1 < suddenDeathTeamIds.length
        ? 'Next Tied Team'
        : 'Check Winner!';
    }
    if (currentTurnIndex + 1 < turnOrder.length) {
      const nextId = turnOrder[currentTurnIndex + 1];
      const nextTeam = activeTeams.find((t) => t.id === nextId);
      return nextTeam ? `Next: ${nextTeam.name}` : 'Next Team';
    }
    const alphaDone =
      rules.mode === 'ALPHA_CLUES' &&
      rules.alphaEndCondition === 'COMPLETE_ALPHABET' &&
      (raceTriggeredInRound !== null ||
        Object.values(teamAlphaCompleted).some(Boolean));
    const fixedDone =
      !(
        rules.mode === 'ALPHA_CLUES' &&
        rules.alphaEndCondition === 'COMPLETE_ALPHABET'
      ) && currentRoundNumber >= rules.roundsPerTeam;
    if (alphaDone || fixedDone) {
      return 'See Final Results';
    }
    return `Start Round ${currentRoundNumber + 1}`;
  }, [
    suddenDeathTeamIds,
    currentTurnIndex,
    turnOrder,
    activeTeams,
    rules.mode,
    rules.alphaEndCondition,
    rules.roundsPerTeam,
    raceTriggeredInRound,
    teamAlphaCompleted,
    currentRoundNumber,
  ]);

  const startingLetterForCurtain =
    rules.mode === 'ALPHA_CLUES' && currentTeam
      ? rules.alphaResetPerRound
        ? rules.alphaRangeStart
        : teamAlphaLetters[currentTeam.id] ?? rules.alphaRangeStart
      : undefined;

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden">
      {/* Phase Router */}
      {(phase === 'HUB' || phase === 'SETUP') && (
        <PlayHub
          onOpenWordStudio={() => {
            audioEngine.playUiTap();
            setWordStudioOpen(true);
          }}
          onOpenHistory={() => {
            audioEngine.playUiTap();
            setHistoryOpen(true);
          }}
          onOpenSetup={(mode) => handleOpenSetup(false, mode)}
          onQuickPlay={handleQuickPlay}
          onResumeMatch={handleResumeMatch}
        />
      )}

      {phase === 'PRIVACY_CURTAIN' && currentTeam && (
        <PrivacyCurtain
          team={currentTeam}
          mode={rules.mode}
          roundNumber={currentRoundNumber}
          totalRounds={rules.roundsPerTeam}
          isSuddenDeath={suddenDeathTeamIds.length > 0}
          isAlphaRace={
            rules.mode === 'ALPHA_CLUES' &&
            rules.alphaEndCondition === 'COMPLETE_ALPHABET'
          }
          startingLetter={startingLetterForCurtain}
          alphaRangeStart={rules.alphaRangeStart}
          alphaRangeEnd={rules.alphaRangeEnd}
          muted={muted}
          showVietnameseMeaning={showVietnameseMeaning}
          reducedMotion={reducedMotion}
          onReveal={() => {
            beginRound();
            triggerCardDecision('FLIP_IN');
          }}
          onToggleMute={handleToggleMute}
          onToggleVi={toggleVietnameseMeaning}
          onBackToHub={() => returnToHub()}
        />
      )}

      {(phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED') &&
        activeRound &&
        currentTeam && (
          <ActiveRoundOverlay
            activeRound={activeRound}
            team={currentTeam}
            rules={rules}
            teamTotalScore={teamScores[currentTeam.id] ?? 0}
            remainingMs={remainingMs}
            muted={muted}
            showVietnameseMeaning={showVietnameseMeaning}
            showKeyboardHints={showKeyboardHints}
            isMobile={isMobile}
            isLandscape={isLandscape}
            isPaused={phase === 'ROUND_PAUSED'}
            reducedMotion={reducedMotion}
            passShakeSeq={passShakeSeq}
            onCorrect={handleCorrect}
            onPass={handlePass}
            onPassBlocked={handlePassBlocked}
            onUndo={handleUndo}
            onPause={pauseRound}
            onToggleMute={handleToggleMute}
            onToggleVi={toggleVietnameseMeaning}
          />
        )}

      <PauseModal
        open={phase === 'ROUND_PAUSED' && !setupOpen}
        onResume={resumeRound}
        onEditRules={() => handleOpenSetup(true)}
        onFinishEarly={finishEarlyToPodium}
        onQuitToHub={() => returnToHub()}
      />

      {phase === 'ROUND_RECAP' && lastRecap && currentTeam && (
        <RoundRecap
          recap={lastRecap}
          team={currentTeam}
          rules={rules}
          standings={standings}
          showVietnameseMeaning={showVietnameseMeaning}
          continueLabel={recapContinueLabel}
          onToggleOutcome={(eventId) => {
            audioEngine.playUiTap();
            overrideRoundEventOutcome(eventId);
          }}
          onContinue={handleContinueRecap}
          onEditRules={() => handleOpenSetup(true)}
          onFinishEarly={finishEarlyToPodium}
        />
      )}

      {phase === 'SUDDEN_DEATH' && (
        <div
          className="theater-stage fixed inset-0 z-20 flex items-center justify-center px-safe pt-safe pb-safe"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 45%, rgba(239,68,68,0.22) 0%, rgba(255,190,11,0.08) 38%, transparent 66%),
              radial-gradient(rgba(250,246,236,0.05) 1.2px, transparent 1.2px)
            `,
            backgroundSize: '100% 100%, 26px 26px',
          }}
        >
          <div className="w-full max-w-xl">
            <TieResolutionPrompt
              tiedTeams={tiedTeams.length >= 2 ? tiedTeams : activeTeams.slice(0, 2)}
              onStartSuddenDeath={(ids) => {
                audioEngine.playUiTap();
                startSuddenDeath(ids);
              }}
              onCrownCoChampions={() => {
                audioEngine.playUiTap();
                crownCoChampions();
              }}
            />
          </div>
        </div>
      )}

      {(phase === 'PODIUM_SEQUENCE' || phase === 'PODIUM_FINAL') && (
        <PodiumOverlay
          standings={standings}
          roundsHistory={roundsHistory}
          podiumBeat={podiumBeat}
          isCoChampions={isCoChampions}
          reducedMotion={reducedMotion}
          onBeatChange={setPodiumBeat}
          onRematch={rematch}
          onBackToHub={() => returnToHub({ clearSnapshot: true })}
        />
      )}

      {/* Setup / Mid-Match Rules Sheet */}
      <MatchSetupSheet
        open={setupOpen}
        isMidMatch={setupMidMatch}
        onClose={() => {
          setSetupOpen(false);
          setSetupMidMatch(false);
        }}
        onStartMatch={handleStartFromSetup}
      />

      {/* Word Pack Studio */}
      <WordPackManager
        open={wordStudioOpen}
        onClose={() => setWordStudioOpen(false)}
      />

      {/* Match History */}
      <HistoryModal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />

      {/* Auto-sleeping Celebration FX Layer (confetti, starbursts, callouts, streak embers) */}
      <CelebrationFxCanvas
        phase={phase}
        streak={activeRound?.currentStreak ?? 0}
        teamColors={activeTeams.map((t) => TEAM_COLORS[t.colorId].hex)}
        reducedMotion={reducedMotion}
      />

      {/* Non-blocking Toasts */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Centralized Screen Reader Live Regions */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement.polite}
      </div>
      <div className="visually-hidden" aria-live="assertive" aria-atomic="true">
        {announcement.assertive}
      </div>
    </div>
  );
}
