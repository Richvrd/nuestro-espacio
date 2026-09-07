'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { localProgress } from '../config/story';
import { useStoryScroll } from '../StoryScrollProvider';

export function TimeCapsule() {
  const { progressRef, reducedMotion } = useStoryScroll();
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const progress = progressRef.current;
    const local = localProgress(progress, 0.8, 1);
    const group = groupRef.current;
    const ring = ringRef.current;
    if (!group || !ring) return;

    group.visible = progress >= 0.76;
    group.position.z = -0.05 - local * 0.4;
    group.scale.setScalar(0.84 + local * 0.2);
    ring.rotation.z = reducedMotion ? 0 : state.clock.elapsedTime * 0.08;
    ring.rotation.x = Math.PI * 0.5 + local * 0.25;
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={ringRef}>
        <torusGeometry args={[1.34, 0.035, 10, 72]} />
        <meshStandardMaterial color="#c9a96e" emissive="#7a6035" emissiveIntensity={1.2} roughness={0.35} metalness={0.42} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.72, 28, 20]} />
        <meshPhysicalMaterial
          color="#6b3d38"
          emissive="#b8756a"
          emissiveIntensity={0.18}
          roughness={0.3}
          metalness={0.06}
          clearcoat={0.7}
          transmission={0.22}
          thickness={0.2}
        />
      </mesh>
      {[-1.8, -0.9, 0, 0.9, 1.8].map((x, index) => (
        <mesh key={x} position={[x, -1.28 + Math.abs(x) * 0.08, -0.35 - index * 0.12]} scale={0.12}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={index % 2 === 0 ? '#c9a96e' : '#b8756a'} emissive="#7a6035" emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  );
}
