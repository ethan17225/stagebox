import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GameMode } from '@/types/game';
import { WordCard3D } from '@/three/models/WordCard3D';
import { CountdownRing3D } from '@/three/models/CountdownRing3D';
import { AlphaTile3D } from '@/three/models/AlphaTile3D';

const MAX_EMBERS = 64;
const _dummy = new THREE.Object3D();
const _emberColor = new THREE.Color();

const TIER_PALETTES: Record<number, readonly string[]> = {
  1: ['#FFB800', '#FF9F1C', '#FFF1B8'],
  2: ['#FF7A00', '#FFB800', '#FFE680', '#FF9F1C'],
  3: ['#FF3B1F', '#FF7A00', '#FFD447', '#FFF6CC'],
  4: ['#F04438', '#FF5A1F', '#FFD447', '#FFFFFF'],
};

function getEmberConfig(streak: number) {
  if (streak < 2) {
    return { tier: 0, activeCount: 0, speedMult: 1, scaleMult: 0.7, swirlAmp: 0.1 };
  }
  if (streak === 2) {
    return { tier: 1, activeCount: 16, speedMult: 0.95, scaleMult: 0.85, swirlAmp: 0.12 };
  }
  if (streak <= 4) {
    return { tier: 2, activeCount: 30, speedMult: 1.25, scaleMult: 1.05, swirlAmp: 0.18 };
  }
  if (streak <= 6) {
    return { tier: 3, activeCount: 46, speedMult: 1.65, scaleMult: 1.28, swirlAmp: 0.24 };
  }
  return {
    tier: 4,
    activeCount: MAX_EMBERS,
    speedMult: Math.min(2.4, 2.0 + (streak - 7) * 0.08),
    scaleMult: Math.min(1.68, 1.48 + (streak - 7) * 0.04),
    swirlAmp: 0.32,
  };
}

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
 * escalating rising 3D fire embers (1 InstancedMesh draw call).
 */
export function RoundScene({
  mode,
  activeLetter = 'A',
  streak,
  accentColor,
  reducedMotion = false,
}: RoundSceneProps) {
  const embersRef = useRef<THREE.InstancedMesh>(null);
  const lastTierRef = useRef<number>(-1);
  const emberGeo = useMemo(() => new THREE.OctahedronGeometry(0.085, 0), []);
  const emberMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.92,
      }),
    []
  );

  const seeds = useMemo(
    () =>
      Array.from({ length: MAX_EMBERS }, (_, i) => ({
        x: ((i * 73) % 100) / 100 * 6.2 - 3.1,
        yOffset: ((i * 41) % 100) / 100 * 4.8,
        z: -0.9 + (i % 4) * 0.35,
        speed: 0.72 + (i % 5) * 0.28,
        scale: 0.58 + (i % 4) * 0.22,
        swirlFreq: 1.6 + (i % 3) * 0.75,
        phase: (i * 1.37) % (Math.PI * 2),
      })),
    []
  );

  useEffect(() => {
    const mesh = embersRef.current;
    if (!mesh) return;
    const palette = TIER_PALETTES[1];
    for (let i = 0; i < MAX_EMBERS; i += 1) {
      _emberColor.set(palette[i % palette.length]);
      mesh.setColorAt(i, _emberColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    lastTierRef.current = 1;
  }, []);

  useEffect(() => {
    return () => {
      emberGeo.dispose();
      emberMat.dispose();
    };
  }, [emberGeo, emberMat]);

  useFrame((state) => {
    const mesh = embersRef.current;
    if (!mesh) return;
    const cfg = getEmberConfig(streak);

    if (cfg.tier > 0 && cfg.tier !== lastTierRef.current) {
      const palette = TIER_PALETTES[cfg.tier] ?? TIER_PALETTES[1];
      for (let i = 0; i < MAX_EMBERS; i += 1) {
        _emberColor.set(palette[i % palette.length]);
        mesh.setColorAt(i, _emberColor);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      lastTierRef.current = cfg.tier;
    }

    const t = state.clock.elapsedTime;
    for (let i = 0; i < MAX_EMBERS; i += 1) {
      if (i >= cfg.activeCount) {
        _dummy.position.set(0, -15, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const y = reducedMotion
        ? s.yOffset - 2.1
        : ((s.yOffset + t * s.speed * cfg.speedMult) % 5.2) - 2.4;
      const swayX = reducedMotion
        ? 0
        : Math.sin(t * s.swirlFreq + s.phase) * cfg.swirlAmp;
      const pulse = reducedMotion ? 0.92 : 0.72 + Math.sin(t * 5.2 + i) * 0.32;
      _dummy.position.set(s.x + swayX, y, s.z);
      _dummy.rotation.set(t * 1.1 + i, t * 1.4 + s.phase, 0);
      _dummy.scale.setScalar(s.scale * cfg.scaleMult * pulse);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  const resolvedAccent = accentColor ?? (mode === 'ALPHA_CLUES' ? '#2E6BFF' : '#FF5A5F');

  return (
    <group>
      {/* Center interactive 3D word card subtly recessed behind crisp 2D swipe card */}
      <group position={[0, -0.05, -0.4]} scale={0.76}>
        <WordCard3D
          accentColor={resolvedAccent}
          streak={streak}
          reducedMotion={reducedMotion}
        />
      </group>

      {/* 24-segment instanced countdown arc */}
      <CountdownRing3D reducedMotion={reducedMotion} />

      {/* Rotating 3D A->Z letter tile exclusive to Alpha One-Word */}
      {mode === 'ALPHA_CLUES' && (
        <AlphaTile3D letter={activeLetter} reducedMotion={reducedMotion} />
      )}

      {/* Escalating rising 3D fire embers (1 InstancedMesh draw call) */}
      <instancedMesh
        ref={embersRef}
        args={[emberGeo, emberMat, MAX_EMBERS]}
        frustumCulled={false}
      />
    </group>
  );
}
