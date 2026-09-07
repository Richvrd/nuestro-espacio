'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { STARS_FRAGMENT_SHADER, STARS_VERTEX_SHADER } from '../shaders/stars';
import { usePageVisibility } from '../hooks/usePageVisibility';
import { usePointerParallax } from '../hooks/usePointerParallax';
import { useStoryScroll } from '../StoryScrollProvider';

function seededRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

export function StarField3D() {
  const { progressRef, reducedMotion, settings } = useStoryScroll();
  const visible = usePageVisibility();
  const pointerRef = usePointerParallax(reducedMotion);

  const geometry = useMemo(() => {
    const positions = new Float32Array(settings.starCount * 3);
    const sizes = new Float32Array(settings.starCount);
    const phases = new Float32Array(settings.starCount);
    const colorMixes = new Float32Array(settings.starCount);

    for (let index = 0; index < settings.starCount; index += 1) {
      const seed = index + 1;
      positions[index * 3] = (seededRandom(seed) - 0.5) * 18;
      positions[index * 3 + 1] = (seededRandom(seed + 11) - 0.5) * 12;
      positions[index * 3 + 2] = -1 - seededRandom(seed + 27) * 14;
      sizes[index] = 0.55 + seededRandom(seed + 42) * 1.45;
      phases[index] = seededRandom(seed + 69);
      colorMixes[index] = seededRandom(seed + 91);
    }

    const nextGeometry = new THREE.BufferGeometry();
    nextGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    nextGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    nextGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    nextGeometry.setAttribute('aColorMix', new THREE.BufferAttribute(colorMixes, 1));
    return nextGeometry;
  }, [settings.starCount]);

  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
      uTime: { value: 0 },
      uPixelRatio: { value: settings.dpr },
      uScroll: { value: 0 },
      uPointer: { value: new THREE.Vector2() },
  }), [settings.dpr]);

  useFrame((state) => {
    const material = materialRef.current;
    if (!material) return;
    const pointer = pointerRef.current;
    const pointerVector = material.uniforms.uPointer.value as THREE.Vector2;
    pointer.x += (pointer.targetX - pointer.x) * 0.045;
    pointer.y += (pointer.targetY - pointer.y) * 0.045;
    pointerVector.set(pointer.x, pointer.y);
    material.uniforms.uScroll.value = progressRef.current;
    if (visible && !reducedMotion) material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={STARS_VERTEX_SHADER}
        fragmentShader={STARS_FRAGMENT_SHADER}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
