import { useEffect, useMemo, useRef } from 'react';
import { StageFxCanvas } from '@/stage/StageFxCanvas';
import { CurtainStage2D } from '@/stage/scenes/CurtainStage2D';
import { HubStage2D } from '@/stage/scenes/HubStage2D';
import { PodiumStage2D } from '@/stage/scenes/PodiumStage2D';
import { RoundStage2D } from '@/stage/scenes/RoundStage2D';
import {
  TEAM_COLORS,
  type AppPhase,
  type GameMode,
  type StageTelemetry,
  type Team,
  type TeamStanding,
} from '@/types/game';

export interface Stage2DProps {
  phase: AppPhase;
  teams: Team[];
  activeTeamId: string | null;
  mode: GameMode;
  activeLetter?: string;
  streak: number;
  isUrgent: boolean;
  isCritical: boolean;
  podiumStandings: TeamStanding[];
  podiumBeat: 0 | 1 | 2 | 3 | 4;
  isCoChampions: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
}

function getSceneLabel(phase: AppPhase): string {
  if (phase === 'PRIVACY_CURTAIN') return 'CURTAIN';
  if (phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED') return 'ROUND';
  if (phase === 'PODIUM_SEQUENCE' || phase === 'PODIUM_FINAL') return 'PODIUM';
  if (phase === 'ROUND_RECAP' || phase === 'SUDDEN_DEATH') return 'RECAP';
  return 'HUB';
}

/**
 * Persistent root 2D arcade stage replacing the former Three.js WebGL Canvas.
 * Renders phase-specific illustrated SVG/CSS scenes at z-0, a lightweight
 * Canvas 2D particle/callout layer at z-[25], and exposes telemetry on window.
 */
export function Stage2D({
  phase,
  teams,
  activeTeamId,
  mode,
  activeLetter = 'A',
  streak,
  podiumStandings,
  podiumBeat,
  isCoChampions,
  reducedMotion,
  isMobile,
}: Stage2DProps) {
  const particleCountRef = useRef(0);
  const sceneLabel = getSceneLabel(phase);

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) ?? teams[0] ?? null,
    [teams, activeTeamId]
  );

  const teamColorHexes = useMemo(
    () => teams.map((t) => TEAM_COLORS[t.colorId]?.hex ?? '#FFB800'),
    [teams]
  );

  useEffect(() => {
    const readTelemetry = (): StageTelemetry => ({
      renderer: '2d',
      scene: sceneLabel,
      teamCount: teams.length,
      activeParticles: particleCountRef.current,
      dpr: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
    });

    window.__STAGEBOX_TELEMETRY__ = readTelemetry;
    return () => {
      if (window.__STAGEBOX_TELEMETRY__ === readTelemetry) {
        delete window.__STAGEBOX_TELEMETRY__;
      }
    };
  }, [sceneLabel, teams.length]);

  return (
    <>
      {(phase === 'HUB' ||
        phase === 'SETUP' ||
        phase === 'ROUND_RECAP' ||
        phase === 'SUDDEN_DEATH') && (
        <HubStage2D
          teams={teams}
          activeTeamId={activeTeamId}
          isRecap={phase === 'ROUND_RECAP' || phase === 'SUDDEN_DEATH'}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
      )}

      {phase === 'PRIVACY_CURTAIN' && (
        <CurtainStage2D
          activeTeam={activeTeam}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
      )}

      {(phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED') && (
        <RoundStage2D
          mode={mode}
          activeTeam={activeTeam}
          activeLetter={activeLetter}
          streak={streak}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
      )}

      {(phase === 'PODIUM_SEQUENCE' || phase === 'PODIUM_FINAL') && (
        <PodiumStage2D
          standings={podiumStandings}
          podiumBeat={podiumBeat}
          isCoChampions={isCoChampions}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
      )}

      <StageFxCanvas
        phase={phase}
        streak={streak}
        teamColors={teamColorHexes}
        reducedMotion={reducedMotion}
        particleCountRef={particleCountRef}
      />
    </>
  );
}
