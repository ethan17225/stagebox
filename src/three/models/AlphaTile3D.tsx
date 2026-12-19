import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

function createLetterTexture(letter: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Cobalt game-tile background with crisp cream inset border
  ctx.fillStyle = '#2E6BFF';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FBF7EE';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  ctx.fillStyle = '#FBF7EE';
  ctx.font = '800 154px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((letter || 'A').slice(0, 1).toUpperCase(), size / 2, size / 2 + 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface AlphaTile3DProps {
  letter?: string;
  position?: [number, number, number];
  reducedMotion?: boolean;
}

/**
 * Chunky beveled 3D letter tile for Alpha One-Word mode.
 * Regenerates CanvasTexture ONLY when `letter` changes and disposes properly.
 */
export function AlphaTile3D({
  letter = 'A',
  position = [0, 1.82, 0.08],
  reducedMotion = false,
}: AlphaTile3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const lastLetterRef = useRef(letter);
  const flipAngleRef = useRef(0);

  const texture = useMemo(() => createLetterTexture(letter), [letter]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  useEffect(() => {
    if (letter !== lastLetterRef.current) {
      lastLetterRef.current = letter;
      if (!reducedMotion) {
        flipAngleRef.current += Math.PI * 2;
      }
    }
  }, [letter, reducedMotion]);

  useFrame((state, rawDelta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const delta = Math.min(rawDelta, 0.05);

    if (flipAngleRef.current > 0.005) {
      const step = flipAngleRef.current * (1 - Math.exp(-12 * delta));
      flipAngleRef.current -= step;
      grp.rotation.x = flipAngleRef.current;
    } else {
      flipAngleRef.current = 0;
      grp.rotation.x = 0;
    }

    if (reducedMotion) {
      grp.position.set(position[0], position[1], position[2]);
      grp.rotation.y = 0;
      return;
    }

    const t = state.clock.elapsedTime;
    grp.position.set(position[0], position[1] + Math.sin(t * 2.4) * 0.055, position[2]);
    grp.rotation.y = Math.sin(t * 1.4) * 0.14;
  });

  return (
    <group ref={groupRef} position={position}>
      <RoundedBox args={[0.92, 0.92, 0.24]} radius={0.12} smoothness={2}>
        <meshStandardMaterial color="#1740A8" roughness={0.38} metalness={0.15} />
      </RoundedBox>
      <mesh position={[0, 0, 0.126]}>
        <planeGeometry args={[0.78, 0.78]} />
        <meshStandardMaterial
          map={texture ?? undefined}
          color={texture ? '#FFFFFF' : '#2E6BFF'}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>
    </group>
  );
}
