import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { cardGestureRef, roundBurstRef } from '@/three/stageSignals';

const STAR_COUNT = 16;
const _dummy = new THREE.Object3D();
const _baseColor = new THREE.Color('#FFFFFF');
const _emerald = new THREE.Color('#12B76A');
const _amber = new THREE.Color('#FF9F1C');
const _gold = new THREE.Color('#FFB800');
const _cobalt = new THREE.Color('#2E6BFF');
const _fireOrange = new THREE.Color('#FF7A00');
const _fireVermilion = new THREE.Color('#FF5A1F');
const _fireSolar = new THREE.Color('#FFE680');
const _tmpEmissive = new THREE.Color('#000000');
const _black = new THREE.Color('#000000');

interface StarParticle {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vrot: number;
  age: number;
  life: number;
}

export interface WordCard3DProps {
  accentColor?: string;
  streak?: number;
  reducedMotion?: boolean;
}

/**
 * Chunky tactile 3D RoundedBox card slab synchronized at 60fps with
 * `cardGestureRef` drag/decision physics + a 16-star InstancedMesh burst.
 */
export function WordCard3D({
  accentColor = '#FF5A5F',
  streak = 0,
  reducedMotion = false,
}: WordCard3DProps) {
  const cardRef = useRef<THREE.Group>(null);
  const rimMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const faceMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const starsRef = useRef<THREE.InstancedMesh>(null);

  const lastDecisionSeqRef = useRef(0);
  const lastBurstSeqRef = useRef(0);

  // Mutable animation state inside ref (zero React re-renders!)
  const animRef = useRef({
    posX: 0,
    posY: 0,
    posZ: 0,
    rotY: 0,
    rotZ: 0,
    targetX: 0,
    targetY: 0,
    targetRotY: 0,
    targetRotZ: 0,
    mode: 'IDLE' as 'IDLE' | 'EXIT_RIGHT' | 'EXIT_LEFT' | 'FLIP_IN',
    timer: 0,
    tintProgress: 0,
    tintDir: 0,
  });

  const starStatesRef = useRef<StarParticle[]>(
    Array.from({ length: STAR_COUNT }, () => ({
      active: false,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rot: 0,
      vrot: 0,
      age: 0,
      life: 0.7,
    }))
  );

  const starGeo = useMemo(() => new THREE.OctahedronGeometry(0.11, 0), []);
  const starMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFB800',
        emissive: '#FFB800',
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.2,
      }),
    []
  );

  const accent = useMemo(() => new THREE.Color(accentColor), [accentColor]);

  useEffect(() => {
    const mesh = starsRef.current;
    if (!mesh) return;
    for (let i = 0; i < STAR_COUNT; i += 1) {
      _dummy.position.set(0, -15, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      starMat.dispose();
    };
  }, [starGeo, starMat]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const a = animRef.current;
    const grp = cardRef.current;

    // Detect card decision transitions from gesture bus
    if (cardGestureRef.decisionSeq !== lastDecisionSeqRef.current) {
      lastDecisionSeqRef.current = cardGestureRef.decisionSeq;
      if (cardGestureRef.decision === 'CORRECT') {
        a.mode = 'EXIT_RIGHT';
        a.timer = 0;
        a.targetX = reducedMotion ? 0 : 7.5;
        a.targetRotZ = reducedMotion ? 0 : -0.68;
      } else if (cardGestureRef.decision === 'PASS') {
        a.mode = 'EXIT_LEFT';
        a.timer = 0;
        a.targetX = reducedMotion ? 0 : -7.5;
        a.targetRotZ = reducedMotion ? 0 : 0.68;
      } else if (cardGestureRef.decision === 'FLIP_IN') {
        a.mode = 'FLIP_IN';
        a.timer = 0;
        if (!reducedMotion) {
          a.posX = 0;
          a.posY = -2.2;
          a.rotY = Math.PI;
          a.rotZ = 0;
        }
        a.targetX = 0;
        a.targetY = 0;
        a.targetRotY = 0;
        a.targetRotZ = 0;
      } else {
        a.mode = 'IDLE';
        a.targetX = 0;
        a.targetY = 0;
        a.targetRotY = 0;
        a.targetRotZ = 0;
      }
    }

    // Drive card target transform
    const t = state.clock.elapsedTime;
    const lerpRate = 1 - Math.exp(-13 * delta);

    if (a.mode === 'IDLE') {
      const dragP = Math.max(-1, Math.min(1, cardGestureRef.dragProgress));
      a.targetX = reducedMotion ? dragP * 0.2 : dragP * 1.15;
      a.targetY = reducedMotion ? 0 : Math.sin(t * 1.8) * 0.05;
      a.targetRotZ = reducedMotion ? 0 : -dragP * 0.22;
      a.targetRotY = reducedMotion ? 0 : dragP * 0.14;
      a.tintProgress += (Math.abs(dragP) - a.tintProgress) * lerpRate;
      a.tintDir = dragP;
    } else if (a.mode === 'EXIT_RIGHT' || a.mode === 'EXIT_LEFT') {
      a.timer += delta;
      a.tintProgress = Math.min(1, a.tintProgress + delta * 5);
      a.tintDir = a.mode === 'EXIT_RIGHT' ? 1 : -1;
      if (a.timer > (reducedMotion ? 0.14 : 0.28)) {
        a.mode = 'FLIP_IN';
        a.timer = 0;
        if (!reducedMotion) {
          a.posX = 0;
          a.posY = -2.2;
          a.rotY = Math.PI;
          a.rotZ = 0;
        }
        a.targetX = 0;
        a.targetY = 0;
        a.targetRotY = 0;
        a.targetRotZ = 0;
      }
    } else if (a.mode === 'FLIP_IN') {
      a.timer += delta;
      a.tintProgress += (0 - a.tintProgress) * lerpRate;
      if (a.timer > 0.36) {
        a.mode = 'IDLE';
      }
    }

    a.posX += (a.targetX - a.posX) * lerpRate;
    a.posY += (a.targetY - a.posY) * lerpRate;
    a.rotY += (a.targetRotY - a.rotY) * lerpRate;
    a.rotZ += (a.targetRotZ - a.rotZ) * lerpRate;

    if (grp) {
      grp.position.set(a.posX, a.posY, a.posZ);
      grp.rotation.set(0, a.rotY, a.rotZ);
    }

    // Emissive rim feedback (emerald on right, amber on left, escalating fire glow on streak)
    const rimMat = rimMatRef.current;
    if (rimMat) {
      if (a.tintProgress > 0.02) {
        _tmpEmissive.copy(a.tintDir >= 0 ? _emerald : _amber);
        rimMat.emissive.copy(_tmpEmissive);
        rimMat.emissiveIntensity = a.tintProgress * 0.85;
        rimMat.color.lerpColors(accent, _tmpEmissive, a.tintProgress * 0.7);
      } else if (streak >= 2) {
        const flicker = reducedMotion ? 1 : 0.92 + Math.sin(t * 7.5) * 0.08;
        if (streak >= 7) {
          _tmpEmissive.copy(_fireVermilion);
          rimMat.emissiveIntensity = 1.15 * flicker;
          rimMat.color.lerpColors(accent, _fireSolar, 0.45);
        } else if (streak >= 5) {
          _tmpEmissive.copy(_fireVermilion);
          rimMat.emissiveIntensity = 0.85 * flicker;
          rimMat.color.lerpColors(accent, _fireOrange, 0.5);
        } else if (streak >= 3) {
          _tmpEmissive.copy(_fireOrange);
          rimMat.emissiveIntensity = 0.5 * flicker;
          rimMat.color.lerpColors(accent, _gold, 0.4);
        } else {
          _tmpEmissive.copy(_amber);
          rimMat.emissiveIntensity = 0.22 * flicker;
          rimMat.color.lerpColors(accent, _amber, 0.25);
        }
        rimMat.emissive.copy(_tmpEmissive);
      } else {
        rimMat.emissive.copy(_black);
        rimMat.emissiveIntensity = 0;
        rimMat.color.copy(accent);
      }
    }

    const faceMat = faceMatRef.current;
    if (faceMat) {
      if (a.tintProgress > 0.02) {
        _tmpEmissive.copy(a.tintDir >= 0 ? _emerald : _amber);
        faceMat.color.lerpColors(_baseColor, _tmpEmissive, a.tintProgress * 0.14);
      } else {
        faceMat.color.copy(_baseColor);
      }
    }

    // 16-star InstancedMesh burst
    const mesh = starsRef.current;
    if (!mesh) return;

    if (roundBurstRef.seq !== lastBurstSeqRef.current) {
      lastBurstSeqRef.current = roundBurstRef.seq;
      if (roundBurstRef.kind === 'CORRECT' || roundBurstRef.kind === 'ALPHA') {
        const isHotStreak = roundBurstRef.kind === 'CORRECT' && streak >= 3;
        const isInferno = roundBurstRef.kind === 'CORRECT' && streak >= 7;
        const burstColor =
          roundBurstRef.kind === 'ALPHA'
            ? _cobalt
            : isInferno
              ? _fireSolar
              : isHotStreak
                ? _fireOrange
                : _emerald;
        starMat.color.copy(
          roundBurstRef.kind === 'ALPHA'
            ? _gold
            : isInferno
              ? _fireSolar
              : isHotStreak
                ? _gold
                : _emerald
        );
        starMat.emissive.copy(burstColor);
        const speedBoost = isInferno ? 1.45 : isHotStreak ? 1.2 : 1;
        const stars = starStatesRef.current;
        for (let i = 0; i < STAR_COUNT; i += 1) {
          const s = stars[i];
          const angle = (i / STAR_COUNT) * Math.PI * 2 + Math.random() * 0.25;
          const speed = (2.6 + Math.random() * 2.4) * speedBoost;
          s.active = true;
          s.age = 0;
          s.life = 0.65 + Math.random() * 0.25;
          s.px = Math.cos(angle) * 0.4;
          s.py = Math.sin(angle) * 0.3;
          s.pz = 0.2;
          s.vx = Math.cos(angle) * speed;
          s.vy = Math.sin(angle) * speed + 0.8;
          s.vz = (Math.random() - 0.5) * 1.4;
          s.rot = Math.random() * Math.PI;
          s.vrot = (Math.random() - 0.5) * 10;
        }
      }
    }

    let dirty = false;
    const stars = starStatesRef.current;
    for (let i = 0; i < STAR_COUNT; i += 1) {
      const s = stars[i];
      if (!s.active) continue;
      dirty = true;
      s.age += delta;
      if (s.age >= s.life) {
        s.active = false;
        _dummy.position.set(0, -15, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      s.vy -= 5.2 * delta;
      s.px += s.vx * delta;
      s.py += s.vy * delta;
      s.pz += s.vz * delta;
      s.rot += s.vrot * delta;
      const pct = s.age / s.life;
      const streakScaleBoost = streak >= 7 ? 1.38 : streak >= 5 ? 1.24 : streak >= 3 ? 1.12 : 1;
      const sc = Math.sin(pct * Math.PI) * (reducedMotion ? 0.65 : 1.15) * streakScaleBoost;
      _dummy.position.set(s.px, s.py, s.pz);
      _dummy.rotation.set(s.rot, s.rot * 0.7, 0);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }

    if (dirty) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[0, -0.05, 0]}>
      <group ref={cardRef}>
        {/* Outer colored bevel backing frame */}
        <RoundedBox args={[3.56, 2.26, 0.12]} radius={0.18} smoothness={2} position={[0, 0, -0.04]}>
          <meshStandardMaterial ref={rimMatRef} color={accentColor} roughness={0.4} metalness={0.08} />
        </RoundedBox>
        {/* Main cream/white tactile card slab (3.4 x 2.1 x 0.14) */}
        <RoundedBox args={[3.4, 2.1, 0.14]} radius={0.14} smoothness={2}>
          <meshStandardMaterial ref={faceMatRef} color="#FFFFFF" roughness={0.46} metalness={0.05} />
        </RoundedBox>
      </group>

      <instancedMesh
        ref={starsRef}
        args={[starGeo, starMat, STAR_COUNT]}
        frustumCulled={false}
      />
    </group>
  );
}
