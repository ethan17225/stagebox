import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TEAM_COLORS, type Team } from '@/types/game';
import { TeamTotem, createSoftShadowTexture } from '@/three/models/TeamTotem';

const MAX_HUB_TEAMS = 8;
const PROP_COUNT = 18;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const PROP_PALETTE = ['#FF5A5F', '#2E6BFF', '#FFB800', '#12B76A', '#FF9F1C', '#EC4899'];

export interface HubSceneProps {
  teams: Team[];
  activeTeamId?: string | null;
  isRecap?: boolean;
  isMobile?: boolean;
  reducedMotion?: boolean;
}

/**
 * Warm cream studio turntable displaying all active teams' sculpted 3D totems
 * in a joyful ring with a single-draw-call InstancedMesh of radial shadow discs
 * and floating tabletop confetti props.
 */
export function HubScene({
  teams,
  activeTeamId = null,
  isRecap = false,
  isMobile = false,
  reducedMotion = false,
}: HubSceneProps) {
  const turntableRef = useRef<THREE.Group>(null);
  const shadowsRef = useRef<THREE.InstancedMesh>(null);
  const propsRef = useRef<THREE.InstancedMesh>(null);

  const shadowTex = useMemo(() => createSoftShadowTexture(), []);
  const shadowGeo = useMemo(() => new THREE.PlaneGeometry(1.38, 1.38), []);
  const shadowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: shadowTex ?? undefined,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    [shadowTex]
  );

  const propGeo = useMemo(() => new THREE.BoxGeometry(0.14, 0.14, 0.08), []);
  const propMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.42,
        metalness: 0.08,
      }),
    []
  );

  const visibleTeams = useMemo(() => teams.slice(0, MAX_HUB_TEAMS), [teams]);
  const ringRadius = useMemo(() => {
    if (visibleTeams.length <= 1) return 0;
    if (visibleTeams.length === 2) return 1.15;
    if (visibleTeams.length <= 4) return 1.42;
    return 1.62;
  }, [visibleTeams.length]);

  const teamOffsets = useMemo(() => {
    const count = visibleTeams.length;
    return visibleTeams.map((team, idx) => {
      if (isRecap && activeTeamId && team.id === activeTeamId) {
        return { x: 0, z: 0.2, angle: 0, scale: 1.28 };
      }
      if (count === 1) {
        return { x: 0, z: 0, angle: 0, scale: 1.15 };
      }
      const angle = (idx / count) * Math.PI * 2 + Math.PI / count;
      const r = isRecap ? ringRadius + 0.35 : ringRadius;
      return {
        x: Math.sin(angle) * r,
        z: Math.cos(angle) * r,
        angle,
        scale: isRecap
          ? 0.72
          : count >= 7
            ? 0.72
            : count >= 5
              ? 0.8
              : count >= 4
                ? 0.9
                : 1.04,
      };
    });
  }, [visibleTeams, ringRadius, isRecap, activeTeamId]);

  const propSeeds = useMemo(
    () =>
      Array.from({ length: PROP_COUNT }, (_, i) => ({
        angle: (i / PROP_COUNT) * Math.PI * 2 + (i % 3) * 0.18,
        radius: 2.55 + (i % 4) * 0.48,
        baseY: 0.35 + ((i * 37) % 100) / 55,
        speed: 0.65 + (i % 5) * 0.18,
        scale: 0.75 + (i % 3) * 0.35,
      })),
    []
  );

  useEffect(() => {
    const mesh = shadowsRef.current;
    if (!mesh) return;
    mesh.count = visibleTeams.length;
    for (let i = 0; i < MAX_HUB_TEAMS; i += 1) {
      const slot = teamOffsets[i];
      if (!slot) {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0);
      } else {
        _dummy.position.set(slot.x, 0.015, slot.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.scale.setScalar(slot.scale);
      }
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [teamOffsets, visibleTeams.length]);

  useEffect(() => {
    const mesh = propsRef.current;
    if (!mesh) return;
    for (let i = 0; i < PROP_COUNT; i += 1) {
      const s = propSeeds[i];
      _dummy.position.set(Math.cos(s.angle) * s.radius, s.baseY, Math.sin(s.angle) * s.radius);
      _dummy.rotation.set(i * 0.4, i * 0.7, i * 0.2);
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      _color.set(PROP_PALETTE[i % PROP_PALETTE.length]);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [propSeeds]);

  useEffect(() => {
    return () => {
      shadowTex?.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      propGeo.dispose();
      propMat.dispose();
    };
  }, [shadowTex, shadowGeo, shadowMat, propGeo, propMat]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const turntable = turntableRef.current;
    if (turntable && !reducedMotion) {
      turntable.rotation.y += delta * (isRecap ? 0.14 : 0.22);
    }

    const props = propsRef.current;
    if (props && !reducedMotion) {
      const t = state.clock.elapsedTime;
      for (let i = 0; i < PROP_COUNT; i += 1) {
        const s = propSeeds[i];
        const a = s.angle + t * 0.08;
        _dummy.position.set(
          Math.cos(a) * s.radius,
          s.baseY + Math.sin(t * s.speed + i) * 0.22,
          Math.sin(a) * s.radius
        );
        _dummy.rotation.set(t * 0.5 + i, t * 0.35 + i * 0.7, i * 0.3);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        props.setMatrixAt(i, _dummy.matrix);
      }
      props.instanceMatrix.needsUpdate = true;
    }
  });

  const tableRadius = ringRadius + 0.72;
  const turntableY = isMobile ? 0.55 : -0.55;

  return (
    <group position={[isMobile ? 0 : 1.75, turntableY, 0]}>
      <group ref={turntableRef}>
        {/* Chunky matte cream studio turntable */}
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[tableRadius, tableRadius + 0.18, 0.44, 32]} />
          <meshStandardMaterial color="#F2ECDF" roughness={0.5} metalness={0.04} />
        </mesh>
        {/* Crisp dark-ink accent rim band */}
        <mesh position={[0, -0.38, 0]}>
          <cylinderGeometry args={[tableRadius + 0.19, tableRadius + 0.21, 0.12, 32]} />
          <meshStandardMaterial color="#1B1A24" roughness={0.45} metalness={0.08} />
        </mesh>

        {/* Single InstancedMesh for all soft radial shadow discs (0 real-time shadow maps!) */}
        <instancedMesh
          ref={shadowsRef}
          args={[shadowGeo, shadowMat, MAX_HUB_TEAMS]}
        />

        {/* Active Teams' 3D Sculpted Totems */}
        {visibleTeams.map((team, idx) => {
          const slot = teamOffsets[idx];
          const colorHex = TEAM_COLORS[team.colorId]?.hex ?? '#F04438';
          const isHighlighted = isRecap && activeTeamId === team.id;
          return (
            <TeamTotem
              key={team.id}
              totemId={team.totemId}
              colorHex={colorHex}
              position={[slot.x, 0, slot.z]}
              rotation={[0, -slot.angle * 0.15, 0]}
              scale={slot.scale}
              phaseOffset={idx * 0.9}
              bounceAmplitude={isHighlighted ? 0.14 : 0.065}
              spinSpeed={isHighlighted ? 0.95 : 0.25}
              reducedMotion={reducedMotion}
              showAccentGlow={isHighlighted || visibleTeams.length <= 4}
            />
          );
        })}
      </group>

      {/* Playful floating tabletop confetti props (1 draw call) */}
      <instancedMesh ref={propsRef} args={[propGeo, propMat, PROP_COUNT]} />
    </group>
  );
}
