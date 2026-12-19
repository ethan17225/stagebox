import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TotemId } from '@/types/game';

export interface ColoredGeometryPart {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

const CREAM = '#FBF7EE';
const INK = '#1B1A24';
const GOLD = '#FFB800';
const MARIGOLD = '#FF9F1C';
const CORAL = '#FF5A5F';
const TERRACOTTA = '#D97248';
const SOIL = '#4A3629';

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();

/**
 * Merges multiple transformed geometries into a single non-indexed BufferGeometry
 * with baked vertex colors so a multi-color sculpted toy renders in 1 draw call.
 * Disposes every source part geometry after copying its buffers.
 */
export function mergeColoredParts(parts: ColoredGeometryPart[]): THREE.BufferGeometry {
  const normalized: Array<{ pos: Float32Array; norm: Float32Array; color: THREE.Color }> = [];
  let totalVertices = 0;

  for (const part of parts) {
    const nonIndexed = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    _pos.set(part.position?.[0] ?? 0, part.position?.[1] ?? 0, part.position?.[2] ?? 0);
    _euler.set(part.rotation?.[0] ?? 0, part.rotation?.[1] ?? 0, part.rotation?.[2] ?? 0);
    _quat.setFromEuler(_euler);
    _scl.set(part.scale?.[0] ?? 1, part.scale?.[1] ?? 1, part.scale?.[2] ?? 1);
    _mat4.compose(_pos, _quat, _scl);
    nonIndexed.applyMatrix4(_mat4);
    nonIndexed.computeVertexNormals();

    const posAttr = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = nonIndexed.getAttribute('normal') as THREE.BufferAttribute;
    const posCopy = new Float32Array(posAttr.array);
    const normCopy = new Float32Array(normAttr.array);

    const c = new THREE.Color(part.color);
    normalized.push({ pos: posCopy, norm: normCopy, color: c });
    totalVertices += posAttr.count;

    if (nonIndexed !== part.geometry) {
      nonIndexed.dispose();
    }
    part.geometry.dispose();
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const colors = new Float32Array(totalVertices * 3);

  let offset = 0;
  for (const item of normalized) {
    positions.set(item.pos, offset);
    normals.set(item.norm, offset);
    const r = item.color.r;
    const g = item.color.g;
    const b = item.color.b;
    const count = item.pos.length;
    for (let i = 0; i < count; i += 3) {
      colors[offset + i] = r;
      colors[offset + i + 1] = g;
      colors[offset + i + 2] = b;
    }
    offset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Generates a soft procedural radial gradient CanvasTexture for fake contact shadows
 * so mobile stays at 0 real-time shadow maps and ultra-low draw calls.
 */
export function createSoftShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(27, 26, 36, 0.36)');
  grad.addColorStop(0.55, 'rgba(27, 26, 36, 0.14)');
  grad.addColorStop(1, 'rgba(27, 26, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function makeBoltShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.08, 0.56);
  s.lineTo(-0.34, 0.04);
  s.lineTo(-0.04, 0.04);
  s.lineTo(-0.18, -0.56);
  s.lineTo(0.36, -0.02);
  s.lineTo(0.06, -0.02);
  s.closePath();
  return s;
}

function buildTotemGeometry(totemId: TotemId, colorHex: string): THREE.BufferGeometry {
  const parts: ColoredGeometryPart[] = [];
  // Subtle dark-ink tabletop coin plinth shared by every mascot for grounded silhouette
  parts.push({
    geometry: new THREE.CylinderGeometry(0.46, 0.52, 0.1, 14),
    color: CREAM,
    position: [0, 0.05, 0],
  });
  parts.push({
    geometry: new THREE.CylinderGeometry(0.49, 0.53, 0.04, 14),
    color: INK,
    position: [0, 0.02, 0],
  });

  switch (totemId) {
    case 'ROCKET': {
      // Fuselage
      parts.push({
        geometry: new THREE.CylinderGeometry(0.24, 0.28, 0.68, 12),
        color: CREAM,
        position: [0, 0.54, 0],
      });
      // Nose cone
      parts.push({
        geometry: new THREE.ConeGeometry(0.24, 0.42, 12),
        color: colorHex,
        position: [0, 1.09, 0],
      });
      // Accent band
      parts.push({
        geometry: new THREE.CylinderGeometry(0.262, 0.27, 0.1, 12),
        color: colorHex,
        position: [0, 0.64, 0],
      });
      // Porthole frame + glass
      parts.push({
        geometry: new THREE.CylinderGeometry(0.115, 0.115, 0.05, 10),
        color: GOLD,
        position: [0, 0.72, 0.24],
        rotation: [Math.PI / 2, 0, 0],
      });
      parts.push({
        geometry: new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10),
        color: INK,
        position: [0, 0.72, 0.25],
        rotation: [Math.PI / 2, 0, 0],
      });
      // 3 sweeping fins
      for (let i = 0; i < 3; i += 1) {
        const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
        parts.push({
          geometry: new THREE.BoxGeometry(0.07, 0.34, 0.26),
          color: colorHex,
          position: [Math.sin(angle) * 0.28, 0.34, Math.cos(angle) * 0.28],
          rotation: [0.18, angle, 0],
        });
      }
      // Thruster bell
      parts.push({
        geometry: new THREE.CylinderGeometry(0.14, 0.2, 0.14, 10),
        color: INK,
        position: [0, 0.16, 0],
      });
      break;
    }

    case 'CROWN': {
      // Base velvet cushion
      parts.push({
        geometry: new THREE.CylinderGeometry(0.35, 0.34, 0.24, 12),
        color: colorHex,
        position: [0, 0.28, 0],
      });
      // Gold band rim
      parts.push({
        geometry: new THREE.CylinderGeometry(0.39, 0.39, 0.12, 12),
        color: GOLD,
        position: [0, 0.22, 0],
      });
      // Upper crown ring
      parts.push({
        geometry: new THREE.CylinderGeometry(0.42, 0.36, 0.26, 10),
        color: GOLD,
        position: [0, 0.44, 0],
      });
      // 5 spikes with cream spheres
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5;
        const x = Math.cos(a) * 0.35;
        const z = Math.sin(a) * 0.35;
        parts.push({
          geometry: new THREE.ConeGeometry(0.11, 0.36, 4),
          color: GOLD,
          position: [x, 0.72, z],
          rotation: [0, -a, 0],
        });
        parts.push({
          geometry: new THREE.SphereGeometry(0.075, 8, 6),
          color: i % 2 === 0 ? CREAM : colorHex,
          position: [x, 0.9, z],
        });
      }
      // Front jewel
      parts.push({
        geometry: new THREE.OctahedronGeometry(0.095, 0),
        color: colorHex,
        position: [0, 0.38, 0.39],
      });
      // Center velvet dome
      parts.push({
        geometry: new THREE.SphereGeometry(0.28, 10, 8),
        color: colorHex,
        position: [0, 0.56, 0],
        scale: [1, 0.65, 1],
      });
      break;
    }

    case 'BOLT': {
      const extrude = new THREE.ExtrudeGeometry(makeBoltShape(), {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 1,
        curveSegments: 1,
      });
      extrude.center();
      parts.push({
        geometry: extrude,
        color: colorHex,
        position: [0, 0.66, 0],
      });
      // Cream accent backing frame
      parts.push({
        geometry: new THREE.CylinderGeometry(0.14, 0.14, 0.16, 8),
        color: GOLD,
        position: [0, 0.15, 0],
      });
      break;
    }

    case 'STAR': {
      const starGeo = new THREE.ExtrudeGeometry(makeStarShape(0.49, 0.24, 5), {
        depth: 0.2,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.04,
        bevelSegments: 1,
        curveSegments: 1,
      });
      starGeo.center();
      parts.push({
        geometry: starGeo,
        color: colorHex,
        position: [0, 0.63, 0],
      });
      // Cute ink eyes
      parts.push({
        geometry: new THREE.SphereGeometry(0.048, 8, 6),
        color: INK,
        position: [-0.12, 0.64, 0.17],
      });
      parts.push({
        geometry: new THREE.SphereGeometry(0.048, 8, 6),
        color: INK,
        position: [0.12, 0.64, 0.17],
      });
      // Gold neck post
      parts.push({
        geometry: new THREE.CylinderGeometry(0.1, 0.13, 0.16, 8),
        color: GOLD,
        position: [0, 0.18, 0],
      });
      break;
    }

    case 'ROBOT': {
      // Feet
      parts.push({
        geometry: new THREE.BoxGeometry(0.18, 0.16, 0.24),
        color: INK,
        position: [-0.14, 0.16, 0.02],
      });
      parts.push({
        geometry: new THREE.BoxGeometry(0.18, 0.16, 0.24),
        color: INK,
        position: [0.14, 0.16, 0.02],
      });
      // Body
      parts.push({
        geometry: new THREE.BoxGeometry(0.48, 0.36, 0.34),
        color: colorHex,
        position: [0, 0.4, 0],
      });
      // Cream chest badge
      parts.push({
        geometry: new THREE.BoxGeometry(0.28, 0.16, 0.05),
        color: CREAM,
        position: [0, 0.4, 0.18],
      });
      // Chunky Head
      parts.push({
        geometry: new THREE.BoxGeometry(0.64, 0.46, 0.44),
        color: colorHex,
        position: [0, 0.8, 0],
      });
      // Visor face plate
      parts.push({
        geometry: new THREE.BoxGeometry(0.48, 0.22, 0.06),
        color: INK,
        position: [0, 0.82, 0.22],
      });
      // Ear dials
      parts.push({
        geometry: new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8),
        color: GOLD,
        position: [-0.36, 0.8, 0],
        rotation: [0, 0, Math.PI / 2],
      });
      parts.push({
        geometry: new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8),
        color: GOLD,
        position: [0.36, 0.8, 0],
        rotation: [0, 0, Math.PI / 2],
      });
      // Antenna stem + ball
      parts.push({
        geometry: new THREE.CylinderGeometry(0.032, 0.032, 0.22, 6),
        color: CREAM,
        position: [0, 1.12, 0],
      });
      parts.push({
        geometry: new THREE.SphereGeometry(0.085, 8, 6),
        color: GOLD,
        position: [0, 1.24, 0],
      });
      break;
    }

    case 'GEM': {
      // Sculpted crown table
      parts.push({
        geometry: new THREE.CylinderGeometry(0.24, 0.42, 0.22, 8),
        color: colorHex,
        position: [0, 0.86, 0],
      });
      // Faceted pavilion inverted cone
      parts.push({
        geometry: new THREE.ConeGeometry(0.42, 0.56, 8),
        color: colorHex,
        position: [0, 0.47, 0],
        rotation: [Math.PI, 0, 0],
      });
      // Small crown highlight cap
      parts.push({
        geometry: new THREE.CylinderGeometry(0.16, 0.24, 0.06, 8),
        color: CREAM,
        position: [0, 0.99, 0],
      });
      // Gold prong cradle
      parts.push({
        geometry: new THREE.CylinderGeometry(0.22, 0.18, 0.18, 8),
        color: GOLD,
        position: [0, 0.18, 0],
      });
      break;
    }

    case 'CACTUS': {
      // Terracotta pot
      parts.push({
        geometry: new THREE.CylinderGeometry(0.32, 0.24, 0.3, 10),
        color: TERRACOTTA,
        position: [0, 0.24, 0],
      });
      parts.push({
        geometry: new THREE.CylinderGeometry(0.35, 0.33, 0.08, 10),
        color: TERRACOTTA,
        position: [0, 0.39, 0],
      });
      // Soil cap
      parts.push({
        geometry: new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10),
        color: SOIL,
        position: [0, 0.42, 0],
      });
      // Main trunk capsule
      parts.push({
        geometry: new THREE.CapsuleGeometry(0.18, 0.5, 4, 10),
        color: colorHex,
        position: [0, 0.72, 0],
      });
      // Left arm
      parts.push({
        geometry: new THREE.CapsuleGeometry(0.095, 0.2, 3, 8),
        color: colorHex,
        position: [-0.26, 0.72, 0],
        rotation: [0, 0, 0.42],
      });
      // Right arm
      parts.push({
        geometry: new THREE.CapsuleGeometry(0.095, 0.22, 3, 8),
        color: colorHex,
        position: [0.26, 0.64, 0],
        rotation: [0, 0, -0.45],
      });
      // Cute blossom on top
      parts.push({
        geometry: new THREE.SphereGeometry(0.085, 8, 6),
        color: CORAL,
        position: [0.06, 1.13, 0.02],
      });
      parts.push({
        geometry: new THREE.SphereGeometry(0.055, 6, 5),
        color: GOLD,
        position: [0.06, 1.18, 0.04],
      });
      // Eyes
      parts.push({
        geometry: new THREE.SphereGeometry(0.036, 6, 5),
        color: INK,
        position: [-0.07, 0.82, 0.17],
      });
      parts.push({
        geometry: new THREE.SphereGeometry(0.036, 6, 5),
        color: INK,
        position: [0.07, 0.82, 0.17],
      });
      break;
    }

    case 'DUCK': {
      // Plump body
      parts.push({
        geometry: new THREE.SphereGeometry(0.34, 12, 8),
        color: colorHex,
        position: [0, 0.36, -0.02],
        scale: [1, 0.82, 1.18],
      });
      // Head
      parts.push({
        geometry: new THREE.SphereGeometry(0.24, 10, 8),
        color: colorHex,
        position: [0, 0.72, 0.14],
      });
      // Marigold beak
      parts.push({
        geometry: new THREE.ConeGeometry(0.11, 0.22, 8),
        color: MARIGOLD,
        position: [0, 0.7, 0.4],
        rotation: [Math.PI / 2, 0, 0],
      });
      // Eyes
      parts.push({
        geometry: new THREE.SphereGeometry(0.042, 8, 6),
        color: INK,
        position: [-0.1, 0.78, 0.33],
      });
      parts.push({
        geometry: new THREE.SphereGeometry(0.042, 8, 6),
        color: INK,
        position: [0.1, 0.78, 0.33],
      });
      // Tiny cream wings
      parts.push({
        geometry: new THREE.SphereGeometry(0.16, 8, 6),
        color: CREAM,
        position: [-0.3, 0.4, -0.02],
        scale: [0.45, 0.75, 1.15],
      });
      parts.push({
        geometry: new THREE.SphereGeometry(0.16, 8, 6),
        color: CREAM,
        position: [0.3, 0.4, -0.02],
        scale: [0.45, 0.75, 1.15],
      });
      // Cute tail tuft
      parts.push({
        geometry: new THREE.ConeGeometry(0.11, 0.2, 6),
        color: colorHex,
        position: [0, 0.46, -0.44],
        rotation: [-0.8, 0, 0],
      });
      break;
    }
  }

  return mergeColoredParts(parts);
}

export interface TeamTotemProps {
  totemId: TotemId;
  colorHex: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  phaseOffset?: number;
  bounceAmplitude?: number;
  spinSpeed?: number;
  reducedMotion?: boolean;
  showAccentGlow?: boolean;
}

export function TeamTotem({
  totemId,
  colorHex,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  phaseOffset = 0,
  bounceAmplitude = 0.08,
  spinSpeed = 0.45,
  reducedMotion = false,
  showAccentGlow = true,
}: TeamTotemProps) {
  const groupRef = useRef<THREE.Group>(null);
  const accentMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const accentMeshRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => buildTotemGeometry(totemId, colorHex), [totemId, colorHex]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const materialProps = useMemo(() => {
    if (totemId === 'GEM') {
      return { roughness: 0.16, metalness: 0.34, vertexColors: true };
    }
    if (totemId === 'CROWN') {
      return { roughness: 0.34, metalness: 0.22, vertexColors: true };
    }
    return { roughness: 0.42, metalness: 0.08, vertexColors: true };
  }, [totemId]);

  const hasAccent =
    showAccentGlow && (totemId === 'ROCKET' || totemId === 'ROBOT' || totemId === 'GEM');

  useFrame((state) => {
    const grp = groupRef.current;
    if (!grp) return;

    if (reducedMotion) {
      grp.position.set(position[0], position[1], position[2]);
      grp.rotation.set(rotation[0], rotation[1], rotation[2]);
      grp.scale.setScalar(scale);
      return;
    }

    const t = state.clock.elapsedTime + phaseOffset;
    const bob = Math.sin(t * 2.2) * bounceAmplitude;
    const duckExtra = totemId === 'DUCK' ? Math.abs(Math.sin(t * 2.2)) * 0.04 : 0;
    const tiltZ =
      totemId === 'DUCK'
        ? Math.sin(t * 2.2) * 0.09
        : totemId === 'BOLT'
          ? Math.sin(t * 2.8) * 0.05
          : Math.sin(t * 1.4) * 0.03;

    grp.position.set(position[0], position[1] + bob + duckExtra, position[2]);
    grp.rotation.set(rotation[0], rotation[1] + Math.sin(t * 0.9) * 0.22 + t * spinSpeed * 0.25, rotation[2] + tiltZ);

    const squash = 1 + Math.sin(t * 4.4) * 0.015;
    grp.scale.set(scale / Math.sqrt(squash), scale * squash, scale / Math.sqrt(squash));

    const mat = accentMatRef.current;
    if (mat) {
      if (totemId === 'ROCKET') {
        mat.emissiveIntensity = 1.1 + Math.sin(t * 18) * 0.45;
        if (accentMeshRef.current) {
          accentMeshRef.current.scale.set(1, 0.85 + Math.sin(t * 22) * 0.22, 1);
        }
      } else if (totemId === 'ROBOT') {
        // Periodic friendly blink
        const blinkCycle = t % 3.6;
        const isBlink = blinkCycle > 3.42 && blinkCycle < 3.55;
        mat.emissiveIntensity = isBlink ? 0.1 : 1.35;
        if (accentMeshRef.current) {
          accentMeshRef.current.scale.set(1, isBlink ? 0.18 : 1, 1);
        }
      } else if (totemId === 'GEM') {
        mat.emissiveIntensity = 0.45 + Math.max(0, Math.sin(t * 3.1)) * 1.25;
      }
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry}>
        <meshStandardMaterial {...materialProps} />
      </mesh>
      {hasAccent && totemId === 'ROCKET' && (
        <mesh ref={accentMeshRef} position={[0, 0.08, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.12, 0.22, 8]} />
          <meshStandardMaterial
            ref={accentMatRef}
            color="#FF9F1C"
            emissive="#FF5A5F"
            emissiveIntensity={1.2}
            roughness={0.3}
          />
        </mesh>
      )}
      {hasAccent && totemId === 'ROBOT' && (
        <mesh ref={accentMeshRef} position={[0, 0.82, 0.265]}>
          <boxGeometry args={[0.32, 0.08, 0.02]} />
          <meshStandardMaterial
            ref={accentMatRef}
            color="#06B6D4"
            emissive="#06B6D4"
            emissiveIntensity={1.3}
            roughness={0.2}
          />
        </mesh>
      )}
      {hasAccent && totemId === 'GEM' && (
        <mesh ref={accentMeshRef} position={[0, 0.82, 0]} scale={0.58}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            ref={accentMatRef}
            color="#FBF7EE"
            emissive={colorHex}
            emissiveIntensity={0.65}
            transparent
            opacity={0.45}
            roughness={0.1}
            metalness={0.2}
          />
        </mesh>
      )}
    </group>
  );
}
