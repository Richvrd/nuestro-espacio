'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { localProgress } from '../config/story';
import { useStoryScroll } from '../StoryScrollProvider';

const PETAL_COUNT = 36;

export function LetterParticles() {
  const { progressRef, interactionRef, reducedMotion } = useStoryScroll();
  const particlesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const particles = particlesRef.current;
    if (!particles) return;
    const progress = progressRef.current;
    const local = localProgress(progress, 0.6, 0.8);
    const visible = progress >= 0.57 && progress <= 0.84;
    particles.visible = visible;
    if (!visible) return;

    const focusBoost = interactionRef.current === 'letters' ? 1.14 : 1;
    for (let index = 0; index < PETAL_COUNT; index += 1) {
      const fraction = index / PETAL_COUNT;
      const angle = fraction * Math.PI * 4.4 + (reducedMotion ? 0 : state.clock.elapsedTime * 0.08);
      const radius = (0.48 + fraction * 1.65) * focusBoost;
      dummy.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.48,
        Math.sin(angle * 0.72) * 0.52 + (fraction - 0.5) * 0.4,
      );
      dummy.rotation.set(0, 0, reducedMotion ? fraction * 0.6 : angle + Math.PI * 0.5);
      dummy.scale.set(0.75 + local * 0.18, 0.42 + local * 0.1, 1);
      dummy.updateMatrix();
      particles.setMatrixAt(index, dummy.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={particlesRef} args={[undefined, undefined, PETAL_COUNT]} visible={false}>
      <planeGeometry args={[0.2, 0.12]} />
      <meshBasicMaterial color="#d9c9a6" transparent opacity={0.42} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}
