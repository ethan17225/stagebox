import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeColoredParts } from './TeamTotem';

export interface Trophy3DProps {
  position?: [number, number, number];
  scale?: number;
  reducedMotion?: boolean;
}

/**
 * Gleaming procedural gold championship cup using LatheGeometry bowl,
 * twin curved handles, and stepped dark-ink base (1 merged draw call).
 */
export function Trophy3D({
  position = [0, 0, 0],
  scale = 1,
  reducedMotion = false,
}: Trophy3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const glintRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const bowlProfile = [
      new THREE.Vector2(0.0, 0.36),
      new THREE.Vector2(0.14, 0.38),
      new THREE.Vector2(0.28, 0.56),
      new THREE.Vector2(0.36, 0.86),
      new THREE.Vector2(0.39, 1.06),
      new THREE.Vector2(0.34, 1.08),
      new THREE.Vector2(0.31, 0.88),
      new THREE.Vector2(0.22, 0.58),
      new THREE.Vector2(0.0, 0.44),
    ];
    const bowl = new THREE.LatheGeometry(bowlProfile, 16);

    const parts = [
      // Stepped dark-ink base
      {
        geometry: new THREE.CylinderGeometry(0.32, 0.36, 0.12, 14),
        color: '#1B1A24',
        position: [0, 0.06, 0] as [number, number, number],
      },
      {
        geometry: new THREE.CylinderGeometry(0.25, 0.28, 0.1, 14),
        color: '#2B2938',
        position: [0, 0.17, 0] as [number, number, number],
      },
      // Cream championship plaque ring
      {
        geometry: new THREE.CylinderGeometry(0.265, 0.265, 0.05, 14),
        color: '#FBF7EE',
        position: [0, 0.17, 0] as [number, number, number],
      },
      // Gold stem + collar
      {
        geometry: new THREE.CylinderGeometry(0.08, 0.14, 0.2, 12),
        color: '#FFB800',
        position: [0, 0.31, 0] as [number, number, number],
      },
      // Bowl
      {
        geometry: bowl,
        color: '#FFB800',
        position: [0, 0, 0] as [number, number, number],
      },
      // Left handle
      {
        geometry: new THREE.TorusGeometry(0.18, 0.036, 6, 12, Math.PI * 1.15),
        color: '#F59E0B',
        position: [-0.34, 0.84, 0] as [number, number, number],
        rotation: [0, 0, Math.PI * 0.45] as [number, number, number],
      },
      // Right handle
      {
        geometry: new THREE.TorusGeometry(0.18, 0.036, 6, 12, Math.PI * 1.15),
        color: '#F59E0B',
        position: [0.34, 0.84, 0] as [number, number, number],
        rotation: [0, 0, -Math.PI * 1.45] as [number, number, number],
      },
      // Floating mini star crown inside cup rim
      {
        geometry: new THREE.OctahedronGeometry(0.09, 0),
        color: '#FFF5CC',
        position: [0, 1.16, 0] as [number, number, number],
      },
    ];

    return mergeColoredParts(parts);
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    if (reducedMotion) {
      grp.position.set(position[0], position[1], position[2]);
      return;
    }
    const t = state.clock.elapsedTime;
    grp.rotation.y += delta * 0.9;
    grp.position.set(position[0], position[1] + Math.sin(t * 2.2) * 0.06, position[2]);
    if (glintRef.current) {
      const s = 0.7 + Math.max(0, Math.sin(t * 3.8)) * 0.55;
      glintRef.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.22} metalness={0.72} />
      </mesh>
      <mesh ref={glintRef} position={[0, 1.16, 0]}>
        <octahedronGeometry args={[0.14, 0]} />
        <meshBasicMaterial color="#FFF5CC" transparent opacity={0.5} />
      </mesh>
    </group>
  );
}
