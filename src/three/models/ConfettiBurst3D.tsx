import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { confettiBurstRef } from '@/three/stageSignals';

const CONFETTI_COUNT = 250;
const PALETTE = [
  '#F04438',
  '#2E6BFF',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#06B6D4',
  '#F97316',
  '#FFB800',
  '#FBF7EE',
];

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface ParticleState {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  life: number;
  flutterPhase: number;
  scaleX: number;
  scaleY: number;
}

export interface ConfettiBurst3DProps {
  colors?: string[];
  reducedMotion?: boolean;
}

/**
 * Single InstancedMesh of 250 thin tumbling ribbon quads (1 draw call total!).
 * Zero per-frame heap allocations.
 */
export function ConfettiBurst3D({ colors, reducedMotion = false }: ConfettiBurst3DProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const lastSeqRef = useRef<number>(0);

  const particlesRef = useRef<ParticleState[]>(
    Array.from({ length: CONFETTI_COUNT }, () => ({
      active: false,
      px: 0,
      py: -10,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      age: 0,
      life: 4,
      flutterPhase: 0,
      scaleX: 0.14,
      scaleY: 0.28,
    }))
  );

  const geometry = useMemo(() => new THREE.PlaneGeometry(0.14, 0.28), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        side: THREE.DoubleSide,
        roughness: 0.35,
        metalness: 0.15,
      }),
    []
  );

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const palette = colors && colors.length > 0 ? colors : PALETTE;
    for (let i = 0; i < CONFETTI_COUNT; i += 1) {
      _color.set(palette[i % palette.length]);
      mesh.setColorAt(i, _color);
      _dummy.position.set(0, -15, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
  }, [colors]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const delta = Math.min(rawDelta, 0.05);
    const particles = particlesRef.current;

    // Trigger new burst when signal seq advances
    if (confettiBurstRef.triggerSeq !== lastSeqRef.current) {
      lastSeqRef.current = confettiBurstRef.triggerSeq;
      for (let i = 0; i < CONFETTI_COUNT; i += 1) {
        const p = particles[i];
        p.active = true;
        p.age = 0;
        p.life = 3.2 + Math.random() * 2.2;
        const spreadAngle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 5.2;
        p.px = (Math.random() - 0.5) * 1.4;
        p.py = 1.4 + Math.random() * 1.1;
        p.pz = (Math.random() - 0.5) * 1.0;
        p.vx = Math.cos(spreadAngle) * speed * (0.7 + Math.random() * 0.45);
        p.vy = reducedMotion ? 2.2 + Math.random() * 2.2 : 4.2 + Math.random() * 5.6;
        p.vz = Math.sin(spreadAngle) * speed * 0.45;
        p.rx = Math.random() * Math.PI;
        p.ry = Math.random() * Math.PI;
        p.rz = Math.random() * Math.PI;
        p.vrx = (Math.random() - 0.5) * 9;
        p.vry = (Math.random() - 0.5) * 8;
        p.vrz = (Math.random() - 0.5) * 6;
        p.flutterPhase = Math.random() * Math.PI * 2;
        p.scaleX = 0.75 + Math.random() * 0.6;
        p.scaleY = 0.75 + Math.random() * 0.9;
      }
    }

    let anyDirty = false;
    for (let i = 0; i < CONFETTI_COUNT; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.age += delta;
      if (p.age >= p.life || p.py < -5.5) {
        p.active = false;
        _dummy.position.set(0, -15, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const gravity = reducedMotion ? -3.4 : -6.2;
      p.vy += gravity * delta;
      // Air drag + gentle flutter
      p.vx *= Math.pow(0.28, delta);
      p.vz *= Math.pow(0.28, delta);
      const flutter = reducedMotion ? 0 : Math.sin(p.age * 7.5 + p.flutterPhase) * 1.4;
      p.px += (p.vx + flutter) * delta;
      p.py += p.vy * delta;
      p.pz += p.vz * delta;

      p.rx += p.vrx * delta;
      p.ry += p.vry * delta;
      p.rz += p.vrz * delta;

      const fade = p.age > p.life - 0.7 ? Math.max(0, (p.life - p.age) / 0.7) : 1;
      _dummy.position.set(p.px, p.py, p.pz);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.set(p.scaleX * fade, p.scaleY * fade, fade);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }

    if (anyDirty) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, CONFETTI_COUNT]}
      frustumCulled={false}
    />
  );
}
