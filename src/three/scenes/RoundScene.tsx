import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { GameMode } from '@/types/game';
import { WordCard3D } from '@/three/models/WordCard3D';
import { CountdownRing3D } from '@/three/models/CountdownRing3D';
import { AlphaTile3D } from '@/three/models/AlphaTile3D';

const SPARKLE_COUNT = 22;
const _dummy = new THREE.Object3D();

export interface RoundSceneProps {
  mode: GameMode;
  activeLetter?: string;
  streak: number;
  accentColor?: string;
  reducedMotion?: boolean;
}

/**
 * Active gameplay stage: tactile backing plinth behind WordCard3D,
 * upper CountdownRing3D arc, AlphaTile3D (for ALPHA_CLUES), and
 * golden streak sparkles when streak >= 3.
 */
export function RoundScene({
  mode,
  activeLetter = 'A',
  streak,
  accentColor,
  reducedMotion = false,
}: RoundSceneProps) {
  const sparklesRef = useRef<THREE.InstancedMesh>(null);
  const sparkleGeo = useMemo(() => new THREE.OctahedronGeometry(0.08, 0), []);
  const sparkleMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFB800',
        transparent: true,
        opacity: 0.85,
      }),
    []
  );

  const seeds = useMemo(
    () =>
      Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
        x: ((i * 73) % 100) / 100 * 5.2 - 2.6,
        yOffset: ((i * 41) % 100) / 100 * 4.2,
        z: -0.6 + (i % 3) * 0.45,
        speed: 0.7 + (i % 4) * 0.32,
        scale: 0.65 + (i % 3) * 0.35,
      })),
    []
  );

  useEffect(() => {
    return () => {
      sparkleGeo.dispose();
      sparkleMat.dispose();
    };
  }, [sparkleGeo, sparkleMat]);

  const showSparkles = streak >= 3;

  useFrame((state) => {
    const mesh = sparklesRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < SPARKLE_COUNT; i += 1) {
      if (!showSparkles) {
        _dummy.position.set(0, -15, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const y = reducedMotion
        ? s.yOffset - 1.5
        : ((s.yOffset + t * s.speed) % 4.6) - 2.1;
      const pulse = reducedMotion ? 0.9 : 0.7 + Math.sin(t * 4.5 + i) * 0.35;
      _dummy.position.set(s.x, y, s.z);
      _dummy.rotation.set(t * 0.8 + i, t * 1.1, 0);
      _dummy.scale.setScalar(s.scale * pulse);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  const resolvedAccent = accentColor ?? (mode === 'ALPHA_CLUES' ? '#2E6BFF' : '#FF5A5F');

  return (
    <group>
      {/* Tactile studio plinth backing behind the word card */}
      <RoundedBox args={[4.6, 3.05, 0.22]} radius={0.28} smoothness={2} position={[0, -0.05, -0.95]}>
        <meshStandardMaterial color="#EFE8D8" roughness={0.55} metalness={0.04} />
      </RoundedBox>

      {/* Center interactive 3D word card */}
      <WordCard3D accentColor={resolvedAccent} reducedMotion={reducedMotion} />

      {/* 24-segment instanced countdown arc */}
      <CountdownRing3D reducedMotion={reducedMotion} />

      {/* Rotating 3D A->Z letter tile exclusive to Alpha One-Word */}
      {mode === 'ALPHA_CLUES' && (
        <AlphaTile3D letter={activeLetter} reducedMotion={reducedMotion} />
      )}

      {/* Golden floating streak sparkles at 3+ streak (1 InstancedMesh draw call) */}
      <instancedMesh
        ref={sparklesRef}
        args={[sparkleGeo, sparkleMat, SPARKLE_COUNT]}
        frustumCulled={false}
      />
    </group>
  );
}
