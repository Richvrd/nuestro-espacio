'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { clamp, localProgress } from '../config/story';
import { useStoryScroll } from '../StoryScrollProvider';

const NODE_POSITIONS: readonly [number, number, number][] = [
  [-1.7, 0.7, 0],
  [-0.85, -0.22, 0.1],
  [0, 0.48, 0],
  [0.9, -0.12, 0.08],
  [1.65, 0.65, 0],
];

export function Constellation() {
  const { progressRef, interactionRef, reducedMotion } = useStoryScroll();
  const groupRef = useRef<THREE.Group>(null);
  const nodeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const lineGeometry = useMemo(() => {
    const positions = new Float32Array((NODE_POSITIONS.length - 1) * 2 * 3);
    for (let index = 0; index < NODE_POSITIONS.length - 1; index += 1) {
      positions.set(NODE_POSITIONS[index], index * 6);
      positions.set(NODE_POSITIONS[index + 1], index * 6 + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);

  useFrame((state) => {
    const progress = progressRef.current;
    const local = localProgress(progress, 0.18, 0.38);
    const revealed = smootherReveal(local);
    const visible = progress >= 0.15 && progress <= 0.43;
    if (groupRef.current) groupRef.current.visible = visible;

    nodeRefs.current.forEach((node, index) => {
      if (!node) return;
      const amount = clamp(revealed * 1.42 - index * 0.2);
      const focusBoost = interactionRef.current === 'constellation' && index === NODE_POSITIONS.length - 1 ? 1.45 : 1;
      node.visible = amount > 0.01;
      node.scale.setScalar((0.08 + amount * 0.13) * focusBoost);
      node.rotation.z = reducedMotion ? 0 : state.clock.elapsedTime * (index % 2 === 0 ? 0.2 : -0.16);
    });
  });

  return (
    <group ref={groupRef} visible={false} position={[-0.15, 0.05, -0.25]}>
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial color="#c9a96e" transparent opacity={0.42} />
      </lineSegments>
      {NODE_POSITIONS.map((position, index) => (
        <mesh
          key={`${position[0]}-${position[1]}`}
          ref={(node) => { nodeRefs.current[index] = node; }}
          position={position}
          visible={false}
        >
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial
            color={index === NODE_POSITIONS.length - 1 ? '#b8756a' : '#c9a96e'}
            emissive={index === NODE_POSITIONS.length - 1 ? '#6b3d38' : '#7a6035'}
            emissiveIntensity={1.2}
          />
        </mesh>
      ))}
    </group>
  );
}

function smootherReveal(value: number): number {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
