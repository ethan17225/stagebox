import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { stageTimerRef } from '@/three/stageSignals';

const SEGMENT_COUNT = 24;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _litNormal = new THREE.Color('#12B76A');
const _litWarn = new THREE.Color('#FF9F1C');
const _litUrgent = new THREE.Color('#F04438');
const _dimColor = new THREE.Color('#DDD6C7');

export interface CountdownRing3DProps {
  position?: [number, number, number];
  radius?: number;
  reducedMotion?: boolean;
}

/**
 * 24-segment InstancedMesh arc framing the upper stage (1 draw call!).
 * Depletes clockwise directly via `stageTimerRef.progress` with zero re-renders.
 */
export function CountdownRing3D({
  position = [0, 1.48, -0.45],
  radius = 2.15,
  reducedMotion = false,
}: CountdownRing3DProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => new THREE.BoxGeometry(0.18, 0.11, 0.14), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.4,
        metalness: 0.08,
      }),
    []
  );

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < SEGMENT_COUNT; i += 1) {
      const t = i / (SEGMENT_COUNT - 1);
      // Wide upper studio arc from 165 deg to 15 deg
      const angle = Math.PI * (0.92 - t * 0.84);
      _dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.56, 0);
      _dummy.rotation.set(0, 0, angle - Math.PI / 2);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      mesh.setColorAt(i, _litNormal);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [radius]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const progress = Math.max(0, Math.min(1, stageTimerRef.progress));
    const litCount = progress * SEGMENT_COUNT;
    const isUrgent = stageTimerRef.isUrgent || stageTimerRef.remainingSec <= 10;
    const isCritical = stageTimerRef.isCritical || stageTimerRef.remainingSec <= 5;
    const pulseRate = isCritical ? 12.56 : 6.28; // 2Hz critical, 1Hz urgent
    const pulse =
      isUrgent && !reducedMotion ? 1 + Math.max(0, Math.sin(state.clock.elapsedTime * pulseRate)) * 0.24 : 1;

    for (let i = 0; i < SEGMENT_COUNT; i += 1) {
      const t = i / (SEGMENT_COUNT - 1);
      const angle = Math.PI * (0.92 - t * 0.84);
      const isLit = i < litCount;
      const partial = isLit ? Math.min(1, litCount - i) : 0;

      _dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.56, 0);
      _dummy.rotation.set(0, 0, angle - Math.PI / 2);

      if (isLit) {
        const s = (0.68 + partial * 0.32) * pulse;
        _dummy.scale.set(s, s, s);
        if (isUrgent) {
          const urgencyBlend = Math.min(1, (10 - Math.max(0, stageTimerRef.remainingSec)) / 6);
          _color.copy(_litWarn).lerp(_litUrgent, urgencyBlend);
        } else if (progress < 0.45) {
          _color.copy(_litWarn);
        } else {
          _color.copy(_litNormal);
        }
      } else {
        _dummy.scale.set(0.6, 0.55, 0.6);
        _color.copy(_dimColor);
      }

      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      mesh.setColorAt(i, _color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      position={position}
      args={[geometry, material, SEGMENT_COUNT]}
      frustumCulled={false}
    />
  );
}
