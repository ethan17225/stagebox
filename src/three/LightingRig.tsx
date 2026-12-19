import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { AppPhase } from '@/types/game';

const _bgCream = new THREE.Color('#FBF7EE');
const _bgTheater = new THREE.Color('#181924');
const _rimCool = new THREE.Color('#CFE0FF');
const _rimUrgent = new THREE.Color('#F04438');
const _rimGold = new THREE.Color('#FFB800');
const _tmpBg = new THREE.Color();
const _tmpRim = new THREE.Color();

export interface LightingRigProps {
  phase: AppPhase;
  streak: number;
  isUrgent: boolean;
  isCritical: boolean;
  reducedMotion: boolean;
}

/**
 * Dynamic studio lighting rig with zero real-time shadow maps.
 * Smoothly shifts between daylight cream (Hub/Setup/Round/Recap) and
 * dramatic dark theater (Curtain/Podium), pulsing rim light red below 10s.
 */
export function LightingRig({
  phase,
  streak,
  isUrgent,
  isCritical,
  reducedMotion,
}: LightingRigProps) {
  const { scene } = useThree();
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const initializedRef = useRef(false);

  const isTheater =
    phase === 'PRIVACY_CURTAIN' ||
    phase === 'PODIUM_SEQUENCE' ||
    phase === 'PODIUM_FINAL';

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const rate = reducedMotion || !initializedRef.current ? 1 : 1 - Math.exp(-6 * delta);
    initializedRef.current = true;

    const targetBg = isTheater ? _bgTheater : _bgCream;
    if (!(scene.background instanceof THREE.Color)) {
      scene.background = targetBg.clone();
    } else {
      _tmpBg.copy(scene.background).lerp(targetBg, rate);
      scene.background.copy(_tmpBg);
    }

    if (ambientRef.current) {
      const targetAmbient = isTheater ? 0.52 : 0.92;
      ambientRef.current.intensity += (targetAmbient - ambientRef.current.intensity) * rate;
    }

    if (keyRef.current) {
      const streakBoost = streak >= 3 && phase === 'ROUND_ACTIVE' ? 0.35 : 0;
      const targetKey = (isTheater ? 1.55 : 1.35) + streakBoost;
      keyRef.current.intensity += (targetKey - keyRef.current.intensity) * rate;
    }

    if (rimRef.current) {
      const urgentRound = isUrgent && phase === 'ROUND_ACTIVE';
      if (urgentRound) {
        const freq = isCritical ? 12.56 : 6.28;
        const pulse = reducedMotion ? 0.65 : 0.35 + Math.max(0, Math.sin(state.clock.elapsedTime * freq)) * 0.65;
        _tmpRim.copy(_rimCool).lerp(_rimUrgent, pulse);
        rimRef.current.color.copy(_tmpRim);
        rimRef.current.intensity = 1.1 + pulse * 1.1;
      } else if (streak >= 3 && phase === 'ROUND_ACTIVE') {
        rimRef.current.color.lerp(_rimGold, rate);
        rimRef.current.intensity += (1.35 - rimRef.current.intensity) * rate;
      } else {
        rimRef.current.color.lerp(_rimCool, rate);
        rimRef.current.intensity += ((isTheater ? 1.05 : 0.72) - rimRef.current.intensity) * rate;
      }
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.92} color="#FFFDF8" />
      <directionalLight
        ref={keyRef}
        position={[4.5, 6.5, 5.5]}
        intensity={1.35}
        color="#FFF6E5"
      />
      <directionalLight
        ref={rimRef}
        position={[-4.5, 3.5, -4.0]}
        intensity={0.72}
        color="#CFE0FF"
      />
    </>
  );
}
