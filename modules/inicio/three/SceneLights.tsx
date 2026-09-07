'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useStoryScroll } from './StoryScrollProvider';

export function SceneLights() {
  const { progressRef, settings } = useStoryScroll();
  const goldLight = useRef<THREE.PointLight>(null);
  const roseLight = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const progress = progressRef.current;
    if (goldLight.current) goldLight.current.intensity = 0.34 + progress * 0.34;
    if (roseLight.current) roseLight.current.intensity = 0.18 + (1 - progress) * 0.16;
  });

  return (
    <>
      <ambientLight intensity={0.045} color="#7a7288" />
      <pointLight
        ref={goldLight}
        color="#c9a96e"
        position={[-2.5, 2.8, 3.5]}
        intensity={0.46}
        distance={12}
        decay={2}
        castShadow={settings.enableShadows}
      />
      <pointLight
        ref={roseLight}
        color="#b8756a"
        position={[3.2, -1.2, 1.8]}
        intensity={0.24}
        distance={10}
        decay={2}
      />
      <pointLight color="#5a9ba5" position={[0, 3.5, -1]} intensity={0.12} distance={9} decay={2} />
    </>
  );
}
