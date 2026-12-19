import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { AppPhase } from '@/types/game';

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 0.25, 0);

interface CameraPreset {
  pos: [number, number, number];
  look: [number, number, number];
}

function getPreset(phase: AppPhase, isMobile: boolean, isPortrait: boolean): CameraPreset {
  switch (phase) {
    case 'PRIVACY_CURTAIN':
      return {
        pos: isPortrait ? [0, 0.55, 6.2] : [0, 0.55, 5.2],
        look: [0, 0.15, 0],
      };
    case 'ROUND_ACTIVE':
    case 'ROUND_PAUSED':
      return {
        pos: isPortrait ? [0, 0.2, 6.7] : [0, 0.15, 5.6],
        look: [0, 0.1, 0],
      };
    case 'PODIUM_SEQUENCE':
    case 'PODIUM_FINAL':
      return {
        pos: isPortrait ? [0, 1.35, 8.8] : isMobile ? [0, 1.15, 7.8] : [0, 1.15, 7.2],
        look: [0, 0.5, 0],
      };
    case 'ROUND_RECAP':
    case 'SUDDEN_DEATH':
      return {
        pos: isMobile ? [0, 2.25, 6.4] : [-0.45, 1.95, 6.3],
        look: isMobile ? [0, 0.15, 0] : [0.85, 0.1, 0],
      };
    case 'HUB':
    case 'SETUP':
    default:
      return {
        pos: isPortrait ? [0, 2.0, 7.6] : isMobile ? [0, 2.15, 6.8] : [0.2, 2.1, 7.3],
        look: isPortrait ? [0, -0.35, 0] : isMobile ? [0, 0.15, 0] : [0.35, 0.15, 0],
      };
  }
}

export interface CameraRigProps {
  phase: AppPhase;
  streak: number;
  isUrgent: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
}

/**
 * Smooth damped camera director interpolating between 5 stage presets.
 * Adapts FOV to 55 on portrait mobile vs 40 on desktop, zooms in 4% on 3+ streaks,
 * and allocates zero objects inside `useFrame`.
 */
export function CameraRig({
  phase,
  streak,
  isUrgent,
  isMobile,
  reducedMotion,
}: CameraRigProps) {
  const { camera, size } = useThree();
  const initializedRef = useRef(false);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const isPortrait = size.height > size.width;
    const preset = getPreset(phase, isMobile, isPortrait);

    const streakZoom =
      phase === 'ROUND_ACTIVE' || phase === 'ROUND_PAUSED'
        ? streak >= 7
          ? 0.91
          : streak >= 5
            ? 0.935
            : streak >= 3
              ? 0.96
              : streak === 2
                ? 0.985
                : 1
        : 1;

    const shake =
      phase === 'ROUND_ACTIVE' && isUrgent && !reducedMotion
        ? Math.sin(state.clock.elapsedTime * 28) * 0.018
        : 0;

    _targetPos.set(
      preset.pos[0] + shake,
      preset.pos[1],
      preset.pos[2] * streakZoom
    );
    _targetLook.set(preset.look[0], preset.look[1], preset.look[2]);

    const targetFov = isPortrait ? 55 : 40;

    if (!initializedRef.current || reducedMotion) {
      camera.position.copy(_targetPos);
      _currentLook.copy(_targetLook);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(_currentLook);
      initializedRef.current = true;
      return;
    }

    const rate = 1 - Math.exp(-5.5 * delta);
    camera.position.lerp(_targetPos, rate);
    _currentLook.lerp(_targetLook, rate);

    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * rate;
      camera.updateProjectionMatrix();
    }

    camera.lookAt(_currentLook);
  });

  return null;
}
