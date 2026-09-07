'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { localProgress } from '../config/story';
import { useStoryScroll } from '../StoryScrollProvider';

const FRAME_POSITIONS: readonly [number, number, number][] = [
  [-1.05, 0.52, 0.3],
  [0.05, -0.48, 0.05],
  [1.02, 0.5, -0.18],
  [1.48, -0.42, -0.46],
];

export function MemoryFrames() {
  const { progressRef, reducedMotion } = useStoryScroll();
  const frameRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((state) => {
    const progress = progressRef.current;
    const local = localProgress(progress, 0.38, 0.6);
    const visible = progress >= 0.36 && progress <= 0.65;

    frameRefs.current.forEach((frame, index) => {
      if (!frame) return;
      frame.visible = visible;
      const spread = local * (index % 2 === 0 ? 0.18 : -0.14);
      frame.position.x = FRAME_POSITIONS[index][0] + spread;
      frame.position.y = FRAME_POSITIONS[index][1] + Math.sin(local * Math.PI + index) * 0.08;
      frame.position.z = FRAME_POSITIONS[index][2] + local * index * 0.08;
      frame.rotation.z = reducedMotion ? (index % 2 ? -0.035 : 0.035) : Math.sin(state.clock.elapsedTime * 0.18 + index) * 0.045;
    });
  });

  return (
    <group>
      {FRAME_POSITIONS.map((position, index) => (
        <group
          key={`${position[0]}-${position[1]}`}
          ref={(frame) => { frameRefs.current[index] = frame; }}
          position={position}
          visible={false}
        >
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[0.92, 0.62]} />
            <meshStandardMaterial color="#15131c" roughness={0.72} metalness={0.08} />
          </mesh>
          <mesh>
            <boxGeometry args={[1, 0.7, 0.035]} />
            <meshBasicMaterial color={index % 2 === 0 ? '#c9a96e' : '#b8756a'} wireframe transparent opacity={0.78} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
