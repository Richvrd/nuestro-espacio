'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { NEBULA_FRAGMENT_SHADER, NEBULA_VERTEX_SHADER } from '../shaders/nebula';
import { usePageVisibility } from '../hooks/usePageVisibility';
import { useStoryScroll } from '../StoryScrollProvider';

export function Nebula() {
  const { progressRef, reducedMotion, quality } = useStoryScroll();
  const visible = usePageVisibility();
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
      uTime: { value: 0 },
      uOpacity: { value: quality === 'high' ? 0.13 : quality === 'low' || quality === 'reduced' ? 0.08 : 0.11 },
      uScroll: { value: 0 },
  }), [quality]);

  useFrame((state) => {
    const material = materialRef.current;
    if (!material) return;
    material.uniforms.uScroll.value = progressRef.current;
    if (visible && !reducedMotion) material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh position={[0, 0, -5]} renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[22, 15]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={NEBULA_VERTEX_SHADER}
        fragmentShader={NEBULA_FRAGMENT_SHADER}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}
