import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TEAM_COLORS, type TeamStanding } from '@/types/game';
import { triggerConfettiBurst } from '@/three/stageSignals';
import { TeamTotem, createSoftShadowTexture } from '@/three/models/TeamTotem';
import { Trophy3D } from '@/three/models/Trophy3D';
import { ConfettiBurst3D } from '@/three/models/ConfettiBurst3D';

export interface PodiumSceneProps {
  standings: TeamStanding[];
  podiumBeat: 0 | 1 | 2 | 3 | 4;
  isCoChampions: boolean;
  isMobile?: boolean;
  reducedMotion?: boolean;
}

const BRONZE = '#CD7F32';
const SILVER = '#D0D5DD';
const GOLD = '#FFB800';

/**
 * Dramatic Kahoot-style 3D podium theater:
 * beat 0 = darken stage
 * beat 1 = 3rd pedestal rises (hidden smoothly for 2-team matches)
 * beat 2 = 2nd pedestal rises
 * beat 3 = drumroll sweeping spotlight cones
 * beat 4 = 1st pedestal slams up + trophy descends + confetti burst!
 * Supports tied co-champions standing side-by-side cleanly on a widened gold pedestal.
 */
export function PodiumScene({
  standings,
  podiumBeat,
  isCoChampions,
  isMobile = false,
  reducedMotion = false,
}: PodiumSceneProps) {
  const ped1Ref = useRef<THREE.Group>(null);
  const ped2Ref = useRef<THREE.Group>(null);
  const ped3Ref = useRef<THREE.Group>(null);
  const trophyGroupRef = useRef<THREE.Group>(null);
  const coneLeftRef = useRef<THREE.Mesh>(null);
  const coneRightRef = useRef<THREE.Mesh>(null);
  const lastBeatRef = useRef<number>(-1);

  const shadowTex = useMemo(() => createSoftShadowTexture(), []);

  useEffect(() => {
    return () => {
      shadowTex?.dispose();
    };
  }, [shadowTex]);

  // Bucket standings cleanly for 1st, 2nd, 3rd (handles ties & 2-team matches!)
  const { firstGroup, secondTeam, thirdTeam, showThird } = useMemo(() => {
    const sorted = [...standings].sort((a, b) => a.rank - b.rank || b.score - a.score);
    const winners = isCoChampions
      ? sorted.filter((s) => s.rank === 1)
      : sorted.length > 0
        ? [sorted[0]]
        : [];
    const remaining = sorted.filter((s) => !winners.some((w) => w.teamId === s.teamId));
    const second = remaining[0] ?? null;
    const third = remaining[1] ?? null;
    return {
      firstGroup: winners,
      secondTeam: second,
      thirdTeam: third,
      showThird: third !== null && standings.length >= 3,
    };
  }, [standings, isCoChampions]);

  // Trigger confetti burst when beat 4 arrives
  useEffect(() => {
    if (podiumBeat === 4 && lastBeatRef.current !== 4) {
      triggerConfettiBurst();
    }
    lastBeatRef.current = podiumBeat;
  }, [podiumBeat]);

  const goldWidth = useMemo(() => {
    if (firstGroup.length >= 3) return 2.95;
    if (firstGroup.length === 2) return 2.35;
    return 1.5;
  }, [firstGroup.length]);

  const leftX = isMobile ? -1.62 : -1.92;
  const rightX = isMobile ? 1.62 : 1.92;

  const paletteColors = useMemo(
    () => standings.map((s) => TEAM_COLORS[s.colorId]?.hex ?? GOLD),
    [standings]
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const rate = reducedMotion ? 1 : 1 - Math.exp(-8.5 * delta);
    const fastRate = reducedMotion ? 1 : 1 - Math.exp(-12 * delta);

    const target3Y = showThird && podiumBeat >= 1 ? 0 : -2.6;
    const target2Y = secondTeam && podiumBeat >= 2 ? 0 : -3.0;
    const target1Y = firstGroup.length > 0 && podiumBeat >= 4 ? 0 : -3.8;
    const targetTrophyY = podiumBeat >= 4 ? (isCoChampions ? 2.55 : 2.45) : 6.4;

    if (ped3Ref.current) {
      ped3Ref.current.position.y += (target3Y - ped3Ref.current.position.y) * rate;
    }
    if (ped2Ref.current) {
      ped2Ref.current.position.y += (target2Y - ped2Ref.current.position.y) * rate;
    }
    if (ped1Ref.current) {
      ped1Ref.current.position.y += (target1Y - ped1Ref.current.position.y) * fastRate;
    }
    if (trophyGroupRef.current) {
      trophyGroupRef.current.position.y +=
        (targetTrophyY - trophyGroupRef.current.position.y) * rate;
    }

    // Sweeping spotlight cones (erratic suspense on beat 3, locked on beat 4)
    const t = state.clock.elapsedTime;
    const coneSweep =
      podiumBeat === 3 && !reducedMotion
        ? Math.sin(t * 5.2) * 0.42
        : podiumBeat === 4
          ? 0.06
          : 0.24;

    if (coneLeftRef.current) {
      coneLeftRef.current.rotation.z = -0.32 + coneSweep;
    }
    if (coneRightRef.current) {
      coneRightRef.current.rotation.z = 0.32 - coneSweep * 0.9;
    }
  });

  const stageY = isMobile ? -1.6 : -1.9;

  return (
    <group position={[0, stageY, 0]}>
      {/* Dark theatrical circular stage floor */}
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[4.4, 4.6, 0.2, 36]} />
        <meshStandardMaterial color="#232536" roughness={0.62} metalness={0.14} />
      </mesh>

      {/* Sweeping volumetric-style spotlight cones (2 draw calls) */}
      <mesh ref={coneLeftRef} position={[-2.1, 3.8, -1.4]} rotation={[0.12, 0, -0.32]}>
        <coneGeometry args={[1.65, 8.2, 16, 1, true]} />
        <meshBasicMaterial
          color={podiumBeat === 4 ? '#FFB800' : '#FBF7EE'}
          transparent
          opacity={podiumBeat === 3 ? 0.14 : podiumBeat === 4 ? 0.11 : 0.07}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={coneRightRef} position={[2.1, 3.8, -1.4]} rotation={[0.12, 0, 0.32]}>
        <coneGeometry args={[1.65, 8.2, 16, 1, true]} />
        <meshBasicMaterial
          color={podiumBeat === 4 ? '#FFE4A3' : '#7C9EFF'}
          transparent
          opacity={podiumBeat === 3 ? 0.14 : podiumBeat === 4 ? 0.1 : 0.06}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 3rd Place Bronze Pedestal (hidden cleanly on 2-team matches) */}
      {showThird && thirdTeam && (
        <group ref={ped3Ref} position={[rightX, -2.6, 0.05]}>
          <mesh position={[0, 0.425, 0]}>
            <boxGeometry args={[1.28, 0.85, 1.24]} />
            <meshStandardMaterial color={BRONZE} roughness={0.44} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.89, 0]}>
            <boxGeometry args={[1.38, 0.08, 1.34]} />
            <meshStandardMaterial color="#FBF7EE" roughness={0.42} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.94, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.1, 1.1]} />
            <meshBasicMaterial map={shadowTex ?? undefined} transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <TeamTotem
            totemId={thirdTeam.totemId}
            colorHex={TEAM_COLORS[thirdTeam.colorId]?.hex ?? BRONZE}
            position={[0, 0.94, 0]}
            scale={0.86}
            phaseOffset={1.2}
            reducedMotion={reducedMotion}
          />
        </group>
      )}

      {/* 2nd Place Silver Pedestal */}
      {secondTeam && (
        <group ref={ped2Ref} position={[leftX, -3.0, 0.05]}>
          <mesh position={[0, 0.6, 0]}>
            <boxGeometry args={[1.34, 1.2, 1.28]} />
            <meshStandardMaterial color={SILVER} roughness={0.4} metalness={0.28} />
          </mesh>
          <mesh position={[0, 1.245, 0]}>
            <boxGeometry args={[1.44, 0.09, 1.38]} />
            <meshStandardMaterial color="#FBF7EE" roughness={0.42} metalness={0.1} />
          </mesh>
          <mesh position={[0, 1.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.18, 1.18]} />
            <meshBasicMaterial map={shadowTex ?? undefined} transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <TeamTotem
            totemId={secondTeam.totemId}
            colorHex={TEAM_COLORS[secondTeam.colorId]?.hex ?? SILVER}
            position={[0, 1.3, 0]}
            scale={0.94}
            phaseOffset={0.6}
            reducedMotion={reducedMotion}
          />
        </group>
      )}

      {/* 1st Place Gold Pedestal (widens automatically for Co-Champions!) */}
      <group ref={ped1Ref} position={[0, -3.8, 0.15]}>
        <mesh position={[0, 0.81, 0]}>
          <boxGeometry args={[goldWidth, 1.62, 1.38]} />
          <meshStandardMaterial color={GOLD} roughness={0.34} metalness={0.36} />
        </mesh>
        <mesh position={[0, 1.67, 0]}>
          <boxGeometry args={[goldWidth + 0.12, 0.1, 1.48]} />
          <meshStandardMaterial color="#FFF5CC" roughness={0.35} metalness={0.2} />
        </mesh>

        {firstGroup.map((winner, idx) => {
          const count = firstGroup.length;
          const spacing = count >= 3 ? 0.92 : 1.04;
          const offsetX = count === 1 ? 0 : (idx - (count - 1) / 2) * spacing;
          const totemScale = count >= 3 ? 0.78 : count === 2 ? 0.9 : 1.04;
          return (
            <group key={winner.teamId} position={[offsetX, 1.72, 0]}>
              <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.05 * totemScale, 1.05 * totemScale]} />
                <meshBasicMaterial
                  map={shadowTex ?? undefined}
                  transparent
                  opacity={0.62}
                  depthWrite={false}
                />
              </mesh>
              <TeamTotem
                totemId={winner.totemId}
                colorHex={TEAM_COLORS[winner.colorId]?.hex ?? GOLD}
                position={[0, 0.01, 0]}
                scale={totemScale}
                phaseOffset={idx * 0.45}
                bounceAmplitude={0.11}
                spinSpeed={0.9}
                reducedMotion={reducedMotion}
                showAccentGlow
              />
            </group>
          );
        })}
      </group>

      {/* Descending gleaming gold Championship Trophy */}
      <group ref={trophyGroupRef} position={[0, 6.4, 0.15]}>
        <Trophy3D scale={isCoChampions ? 0.68 : 0.85} position={[0, 0.55, 0]} reducedMotion={reducedMotion} />
      </group>

      {/* 250-piece GPU-light celebratory confetti burst (1 draw call!) */}
      <ConfettiBurst3D colors={paletteColors} reducedMotion={reducedMotion} />
    </group>
  );
}
