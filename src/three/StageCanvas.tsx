import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import type { AppPhase, GameMode, StageTelemetry, Team, TeamStanding } from '@/types/game';
import { CameraRig } from '@/three/CameraRig';
import { LightingRig } from '@/three/LightingRig';
import { HubScene } from '@/three/scenes/HubScene';
import { CurtainScene } from '@/three/scenes/CurtainScene';
import { RoundScene } from '@/three/scenes/RoundScene';
import { PodiumScene } from '@/three/scenes/PodiumScene';

export interface StageCanvasProps {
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
  roundScoreDelta?: number;
}

function getSceneLabel(phase: AppPhase): string {
  if (phase === 'PRIVACY_CURTAIN') return 'CURTAIN';
  if (phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED') return 'ROUND';
  if (phase === 'PODIUM_SEQUENCE' || phase === 'PODIUM_FINAL') return 'PODIUM';
  if (phase === 'ROUND_RECAP' || phase === 'SUDDEN_DEATH') return 'RECAP';
  return 'HUB';
}

function TelemetryBridge({
  sceneLabel,
  teamCount,
}: {
  sceneLabel: string;
  teamCount: number;
}) {
  const { gl } = useThree();

  useEffect(() => {
    const readTelemetry = (): StageTelemetry => ({
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      dpr: gl.getPixelRatio(),
      scene: sceneLabel,
      teamCount,
    });

    window.__STAGEBOX_TELEMETRY__ = readTelemetry;
    return () => {
      if (window.__STAGEBOX_TELEMETRY__ === readTelemetry) {
        delete window.__STAGEBOX_TELEMETRY__;
      }
    };
  }, [gl, sceneLabel, teamCount]);

  return null;
}

interface ErrorBoundaryProps {
  isTheater: boolean;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class StageErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Gracefully fall back to 2D studio backdrop so gameplay stays 100% playable.
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return <FallbackBackdrop isTheater={this.props.isTheater} />;
    }
    return this.props.children;
  }
}

function FallbackBackdrop({ isTheater }: { isTheater: boolean }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        background: isTheater
          ? 'radial-gradient(circle at 50% 35%, #2A2D42 0%, #181924 72%)'
          : 'radial-gradient(circle at 50% 25%, #FFFFFF 0%, #FBF7EE 55%, #F2ECDF 100%)',
      }}
    />
  );
}

/**
 * Single persistent root `<Canvas>` never unmounted between phases.
 * Respects mobile DPR caps, 0 real-time shadow maps, zero post-processing,
 * WebGL context-loss recovery, and exposes `window.__STAGEBOX_TELEMETRY__()`.
 */
export function StageCanvas({
  phase,
  teams,
  activeTeamId,
  mode,
  activeLetter = 'A',
  streak,
  isUrgent,
  isCritical,
  podiumStandings,
  podiumBeat,
  isCoChampions,
  reducedMotion,
  isMobile,
}: StageCanvasProps) {
  const [contextLost, setContextLost] = useState(false);
  const [dpr, setDpr] = useState<number>(() => {
    const cap = isMobile ? 1.5 : 2;
    if (typeof window === 'undefined') return 1;
    return Math.min(window.devicePixelRatio || 1, cap);
  });

  useEffect(() => {
    const cap = isMobile ? 1.5 : 2;
    if (typeof window !== 'undefined') {
      setDpr(Math.min(window.devicePixelRatio || 1, cap));
    }
  }, [isMobile]);

  const isTheater =
    phase === 'PRIVACY_CURTAIN' ||
    phase === 'PODIUM_SEQUENCE' ||
    phase === 'PODIUM_FINAL';

  const sceneLabel = getSceneLabel(phase);

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) ?? teams[0] ?? null,
    [teams, activeTeamId]
  );

  const handleCreated = useCallback(({ gl }: { gl: { domElement: HTMLCanvasElement } }) => {
    const dom = gl.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onLost, false);
    dom.addEventListener('webglcontextrestored', onRestored, false);
  }, []);

  return (
    <StageErrorBoundary isTheater={isTheater}>
      {contextLost && <FallbackBackdrop isTheater={isTheater} />}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          visibility: contextLost ? 'hidden' : 'visible',
        }}
      >
        <Canvas
          dpr={dpr}
          shadows={false}
          camera={{ fov: isMobile ? 55 : 40, near: 0.1, far: 60, position: [0, 2, 6.6] }}
          gl={{
            antialias: !isMobile,
            alpha: false,
            powerPreference: isMobile ? 'default' : 'high-performance',
            stencil: false,
          }}
          onCreated={handleCreated}
        >
          <PerformanceMonitor
            onDecline={() => setDpr(1)}
            onIncline={() => {
              const cap = isMobile ? 1.5 : 2;
              setDpr(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, cap));
            }}
          />
          <TelemetryBridge sceneLabel={sceneLabel} teamCount={teams.length} />
          <LightingRig
            phase={phase}
            streak={streak}
            isUrgent={isUrgent}
            isCritical={isCritical}
            reducedMotion={reducedMotion}
          />
          <CameraRig
            phase={phase}
            streak={streak}
            isUrgent={isUrgent}
            isMobile={isMobile}
            reducedMotion={reducedMotion}
          />

          {(phase === 'HUB' ||
            phase === 'SETUP' ||
            phase === 'ROUND_RECAP' ||
            phase === 'SUDDEN_DEATH') && (
            <HubScene
              teams={teams}
              activeTeamId={activeTeamId}
              isRecap={phase === 'ROUND_RECAP' || phase === 'SUDDEN_DEATH'}
              isMobile={isMobile}
              reducedMotion={reducedMotion}
            />
          )}

          {phase === 'PRIVACY_CURTAIN' && (
            <CurtainScene activeTeam={activeTeam} reducedMotion={reducedMotion} />
          )}

          {(phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED') && (
            <RoundScene
              mode={mode}
              activeLetter={activeLetter}
              streak={streak}
              reducedMotion={reducedMotion}
            />
          )}

          {(phase === 'PODIUM_SEQUENCE' || phase === 'PODIUM_FINAL') && (
            <PodiumScene
              standings={podiumStandings}
              podiumBeat={podiumBeat}
              isCoChampions={isCoChampions}
              isMobile={isMobile}
              reducedMotion={reducedMotion}
            />
          )}
        </Canvas>
      </div>
    </StageErrorBoundary>
  );
}
