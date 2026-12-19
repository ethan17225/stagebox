import { StrictMode, act, useCallback, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PodiumOverlay } from '@/components/podium/PodiumOverlay';
import type { PodiumBeat } from '@/store/useGameStore';
import type { RoundSummary, TeamStanding } from '@/types/game';

vi.mock('@/engine/audioEngine', () => ({
  audioEngine: {
    playPodiumStep: vi.fn(),
    playDrumroll: vi.fn(),
    playVictoryFanfare: vi.fn(),
    playUiTap: vi.fn(),
  },
}));

vi.mock('@/engine/haptics', () => ({
  haptics: {
    tap: vi.fn(),
    victory: vi.fn(),
  },
}));

vi.mock('@/three/stageSignals', () => ({
  triggerConfettiBurst: vi.fn(),
}));

vi.mock('motion/react', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    footer: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => (
      <footer {...props}>{children}</footer>
    ),
  },
}));

import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { triggerConfettiBurst } from '@/three/stageSignals';

const THREE_TEAMS: TeamStanding[] = [
  {
    teamId: 't1',
    name: 'Rocket Crew',
    colorId: 'vermilion',
    totemId: 'ROCKET',
    score: 12,
    rank: 1,
    isTied: false,
    totalCorrect: 12,
    totalPassed: 1,
    bestStreak: 5,
    alphabetCompletions: 0,
  },
  {
    teamId: 't2',
    name: 'Cobalt Ducks',
    colorId: 'cobalt',
    totemId: 'DUCK',
    score: 8,
    rank: 2,
    isTied: false,
    totalCorrect: 8,
    totalPassed: 2,
    bestStreak: 3,
    alphabetCompletions: 0,
  },
  {
    teamId: 't3',
    name: 'Emerald Foxes',
    colorId: 'emerald',
    totemId: 'STAR',
    score: 5,
    rank: 3,
    isTied: false,
    totalCorrect: 5,
    totalPassed: 3,
    bestStreak: 2,
    alphabetCompletions: 0,
  },
];

const TWO_TEAMS: TeamStanding[] = THREE_TEAMS.slice(0, 2);

const TWO_CO_CHAMPS: TeamStanding[] = [
  { ...THREE_TEAMS[0], score: 7, rank: 1, isTied: true },
  { ...THREE_TEAMS[1], score: 7, rank: 1, isTied: true },
];

const TIED_SECOND_THREE_TEAMS: TeamStanding[] = [
  { ...THREE_TEAMS[0], score: 10, rank: 1, isTied: false },
  { ...THREE_TEAMS[1], score: 5, rank: 2, isTied: true },
  { ...THREE_TEAMS[2], score: 5, rank: 2, isTied: true },
];

const ROUNDS_HISTORY: RoundSummary[] = [
  {
    roundNumber: 1,
    turnIndex: 0,
    teamId: 't1',
    events: [],
    basePoints: 10,
    streakBonusTotal: 2,
    alphaBonusTotal: 0,
    passPenaltyTotal: 0,
    totalPoints: 12,
    correctCount: 10,
    passCount: 1,
    voidCount: 0,
    maxStreak: 5,
    alphabetCompletions: 0,
  },
];

function PodiumHarness({
  standings,
  isCoChampions = false,
  reducedMotion = false,
  beatsLog,
}: {
  standings: TeamStanding[];
  isCoChampions?: boolean;
  reducedMotion?: boolean;
  beatsLog: PodiumBeat[];
}) {
  const [beat, setBeat] = useState<PodiumBeat>(0);
  const handleBeatChange = useCallback(
    (next: PodiumBeat) => {
      beatsLog.push(next);
      setBeat(next);
    },
    [beatsLog]
  );

  return (
    <PodiumOverlay
      standings={standings}
      roundsHistory={ROUNDS_HISTORY}
      podiumBeat={beat}
      isCoChampions={isCoChampions}
      reducedMotion={reducedMotion}
      onBeatChange={handleBeatChange}
      onRematch={() => {}}
      onBackToHub={() => {}}
    />
  );
}

describe('PodiumOverlay under React StrictMode', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    vi.clearAllMocks();

    if (!window.matchMedia) {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('3-team match advances automatically 0 -> 1 -> 2 -> 3 -> 4 with 2nd before 3rd', async () => {
    const beats: PodiumBeat[] = [];
    await act(async () => {
      root.render(
        <StrictMode>
          <PodiumHarness standings={THREE_TEAMS} beatsLog={beats} />
        </StrictMode>
      );
    });

    expect(container.textContent).toContain('Lights down…');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(beats).toContain(1);
    expect(container.textContent).toContain('3rd Place: Emerald Foxes');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600); // 2200ms total
    });
    expect(beats).toContain(2);
    expect(container.textContent).toContain('2nd Place: Cobalt Ducks');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600); // 3800ms total
    });
    expect(beats).toContain(3);
    expect(container.textContent).toContain('Drumroll please…');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600); // 5400ms total
    });
    expect(beats).toContain(4);
    expect(new Set(beats)).toEqual(new Set([0, 1, 2, 3, 4]));

    expect(container.querySelector('[data-testid="winner-banner"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="match-stats-card"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="rematch-btn"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="back-to-hub-btn"]')).not.toBeNull();

    const standingsEl = container.querySelector('[data-testid="podium-standings"]')!;
    const standingsText = standingsEl.textContent ?? '';
    expect(standingsText.indexOf('2nd')).toBeGreaterThanOrEqual(0);
    expect(standingsText.indexOf('3rd')).toBeGreaterThanOrEqual(0);
    expect(standingsText.indexOf('2nd')).toBeLessThan(standingsText.indexOf('3rd'));

    expect(audioEngine.playPodiumStep).toHaveBeenCalledWith(3);
    expect(audioEngine.playPodiumStep).toHaveBeenCalledWith(2);
    expect(audioEngine.playDrumroll).toHaveBeenCalledTimes(1);
    expect(audioEngine.playVictoryFanfare).toHaveBeenCalledTimes(1);
    expect(triggerConfettiBurst).toHaveBeenCalledTimes(1);
    expect(haptics.victory).toHaveBeenCalledTimes(1);
  });

  it('2-team match skips beat 1 (0 -> 2 -> 3 -> 4) and finishes automatically', async () => {
    const beats: PodiumBeat[] = [];
    await act(async () => {
      root.render(
        <StrictMode>
          <PodiumHarness standings={TWO_TEAMS} beatsLog={beats} />
        </StrictMode>
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(beats).toContain(2);
    expect(beats).not.toContain(1);
    expect(container.textContent).toContain('2nd Place: Cobalt Ducks');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600); // 2400ms total
    });
    expect(beats).toContain(3);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600); // 4000ms total
    });
    expect(beats).toContain(4);
    expect(container.querySelector('[data-testid="winner-banner"]')?.textContent).toContain(
      'Rocket Crew'
    );
    expect(audioEngine.playPodiumStep).not.toHaveBeenCalledWith(3);
    expect(audioEngine.playPodiumStep).toHaveBeenCalledWith(2);
    expect(audioEngine.playDrumroll).toHaveBeenCalledTimes(1);
    expect(audioEngine.playVictoryFanfare).toHaveBeenCalledTimes(1);
  });

  it('2-team Co-Champions tie skips beats 1 and 2 (0 -> 3 -> 4) with non-empty pill', async () => {
    const beats: PodiumBeat[] = [];
    await act(async () => {
      root.render(
        <StrictMode>
          <PodiumHarness standings={TWO_CO_CHAMPS} isCoChampions beatsLog={beats} />
        </StrictMode>
      );
    });

    const pill = () => container.querySelector('.tactile-pill')?.textContent?.trim() ?? '';
    expect(pill()).toBe('Lights down…');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(beats).not.toContain(1);
    expect(beats).not.toContain(2);
    expect(beats).toContain(3);
    expect(pill()).toBe('Drumroll please…');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600); // 2400ms total
    });
    expect(beats).toContain(4);
    expect(container.querySelector('[data-testid="winner-banner"]')?.textContent).toContain(
      'Co-Champions!'
    );
    expect(audioEngine.playPodiumStep).not.toHaveBeenCalled();
    expect(audioEngine.playDrumroll).toHaveBeenCalledTimes(1);
    expect(audioEngine.playVictoryFanfare).toHaveBeenCalledTimes(1);
  });

  it('reducedMotion={true} advances automatically to beat 4 after 180ms', async () => {
    const beats: PodiumBeat[] = [];
    await act(async () => {
      root.render(
        <StrictMode>
          <PodiumHarness standings={THREE_TEAMS} reducedMotion beatsLog={beats} />
        </StrictMode>
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(180);
    });
    expect(beats).toContain(4);
    expect(container.querySelector('[data-testid="winner-banner"]')).not.toBeNull();
    expect(audioEngine.playVictoryFanfare).toHaveBeenCalledTimes(1);
  });

  it('clicking Skip reveal immediately shows beat 4 and does not reset on later timers', async () => {
    const beats: PodiumBeat[] = [];
    await act(async () => {
      root.render(
        <StrictMode>
          <PodiumHarness standings={THREE_TEAMS} beatsLog={beats} />
        </StrictMode>
      );
    });

    const skipBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Skip reveal')
    );
    expect(skipBtn).toBeDefined();

    await act(async () => {
      skipBtn!.click();
    });
    expect(container.querySelector('[data-testid="winner-banner"]')).not.toBeNull();
    expect(audioEngine.playVictoryFanfare).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(container.querySelector('[data-testid="winner-banner"]')).not.toBeNull();
    expect(audioEngine.playVictoryFanfare).toHaveBeenCalledTimes(1);
    expect(audioEngine.playPodiumStep).not.toHaveBeenCalled();
    expect(audioEngine.playDrumroll).not.toHaveBeenCalled();
  });

  it('labels both tied 2nd-place teams as 2nd (Tied) instead of 3rd', async () => {
    const beats: PodiumBeat[] = [];
    await act(async () => {
      root.render(
        <StrictMode>
          <PodiumHarness standings={TIED_SECOND_THREE_TEAMS} beatsLog={beats} />
        </StrictMode>
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(container.textContent).toContain('2nd Place (Tied): Emerald Foxes');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(container.textContent).toContain('2nd Place (Tied): Cobalt Ducks');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3200);
    });

    const standingsText =
      container.querySelector('[data-testid="podium-standings"]')?.textContent ?? '';
    expect(standingsText).toContain('2nd (Tied) • Cobalt Ducks (5)');
    expect(standingsText).toContain('2nd (Tied) • Emerald Foxes (5)');
    expect(standingsText).not.toContain('3rd');
  });
});
