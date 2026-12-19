import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TEAM_COLORS, type Team } from '@/types/game';
import { curtainHoldProgressRef } from '@/three/stageSignals';
import { TeamTotem, createSoftShadowTexture } from '@/three/models/TeamTotem';

function buildPleatedCurtainGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(4.4, 8.2, 22, 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    // Rich rhythmic theater velvet folds
    const fold = Math.sin(x * 3.8) * 0.22;
    pos.setZ(i, fold);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface CurtainSceneProps {
  activeTeam: Team | null;
  reducedMotion?: boolean;
}

/**
 * Deep theater velvet-matte backdrop with twin sweeping pleated 3D stage curtains
 * that subtly part as `curtainHoldProgressRef.value` approaches 1.0,
 * spotlighting the upcoming team's bouncing 3D totem.
 */
export function CurtainScene({ activeTeam, reducedMotion = false }: CurtainSceneProps) {
  const leftCurtainRef = useRef<THREE.Mesh>(null);
  const rightCurtainRef = useRef<THREE.Mesh>(null);
  const poolMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const openSmoothRef = useRef(0);

  const curtainGeo = useMemo(() => buildPleatedCurtainGeometry(), []);
  const shadowTex = useMemo(() => createSoftShadowTexture(), []);

  useEffect(() => {
    return () => {
      curtainGeo.dispose();
      shadowTex?.dispose();
    };
  }, [curtainGeo, shadowTex]);

  const colorHex = activeTeam ? (TEAM_COLORS[activeTeam.colorId]?.hex ?? '#F04438') : '#FFB800';

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const targetOpen = Math.max(0, Math.min(1, curtainHoldProgressRef.value));
    openSmoothRef.current += (targetOpen - openSmoothRef.current) * (1 - Math.exp(-11 * delta));
    const open = openSmoothRef.current;

    const sway = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 1.1) * 0.06;
    if (leftCurtainRef.current) {
      leftCurtainRef.current.position.x = -2.18 - open * 2.15;
      leftCurtainRef.current.rotation.y = 0.08 + sway * 0.3;
    }
    if (rightCurtainRef.current) {
      rightCurtainRef.current.position.x = 2.18 + open * 2.15;
      rightCurtainRef.current.rotation.y = -0.08 - sway * 0.3;
    }
    if (poolMatRef.current) {
      poolMatRef.current.opacity = 0.22 + open * 0.22;
    }
  });

  return (
    <group position={[0, -0.35, 0]}>
      {/* Warm stage floor spotlight pool */}
      <mesh position={[0, -0.68, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.65, 28]} />
        <meshBasicMaterial
          ref={poolMatRef}
          color={colorHex}
          transparent
          opacity={0.24}
          depthWrite={false}
        />
      </mesh>

      {/* Soft contact shadow disc */}
      <mesh position={[0, -0.66, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.55, 1.55]} />
        <meshBasicMaterial
          map={shadowTex ?? undefined}
          transparent
          opacity={0.8}
          depthWrite={false}
        />
      </mesh>

      {/* Spotlighted upcoming team's bouncing 3D totem */}
      {activeTeam && (
        <TeamTotem
          totemId={activeTeam.totemId}
          colorHex={colorHex}
          position={[0, -0.66, 0.12]}
          scale={1.32}
          bounceAmplitude={0.12}
          spinSpeed={0.85}
          reducedMotion={reducedMotion}
          showAccentGlow
        />
      )}

      {/* Twin sweeping pleated velvet-matte stage curtains */}
      <mesh ref={leftCurtainRef} geometry={curtainGeo} position={[-2.18, 0.5, -0.75]}>
        <meshStandardMaterial color="#2A1F33" roughness={0.78} metalness={0.05} />
      </mesh>
      <mesh ref={rightCurtainRef} geometry={curtainGeo} position={[2.18, 0.5, -0.75]}>
        <meshStandardMaterial color="#2A1F33" roughness={0.78} metalness={0.05} />
      </mesh>

      {/* Subtle gold stage valance bar */}
      <mesh position={[0, 3.6, -0.5]}>
        <boxGeometry args={[11, 0.42, 0.32]} />
        <meshStandardMaterial color="#1B1A24" roughness={0.45} metalness={0.2} />
      </mesh>
    </group>
  );
}
