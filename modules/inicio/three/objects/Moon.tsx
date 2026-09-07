'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { localProgress } from '../config/story';
import { useStoryScroll } from '../StoryScrollProvider';

const MOON_TEXTURE_URL = '/three/textures/lroc_color_2k.jpg';

export function Moon() {
  const { progressRef, reducedMotion, quality } = useStoryScroll();
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let mounted = true;
    const loader = new THREE.TextureLoader();
    loader.load(
      MOON_TEXTURE_URL,
      (loadedTexture) => {
        loadedTexture.colorSpace = THREE.SRGBColorSpace;
        loadedTexture.anisotropy = 2;
        if (mounted) setTexture(loadedTexture);
        else loadedTexture.dispose();
      },
      undefined,
      () => {
        // The material fallback keeps the story usable if the optional asset fails.
      },
    );
    return () => { mounted = false; };
  }, []);

  useFrame((state) => {
    const progress = progressRef.current;
    const local = localProgress(progress, 0.38, 0.6);
    const visible = progress >= 0.34 && progress <= 0.66;
    const group = state.scene.getObjectByName('story-moon');
    if (!group) return;
    group.visible = visible;
    group.position.x = 1.85 + local * 0.35;
    group.position.y = 0.18 + Math.sin(local * Math.PI) * 0.12;
    group.position.z = -0.1;
    group.rotation.y = reducedMotion ? 0.35 : state.clock.elapsedTime * 0.025;
  });

  const segments = quality === 'high' ? 64 : 36;

  return (
    <group name="story-moon" visible={false}>
      <mesh castShadow>
        <sphereGeometry args={[1.18, segments, Math.round(segments * 0.75)]} />
        {texture ? (
          <meshStandardMaterial map={texture} color="#d7d1c5" roughness={0.92} metalness={0.02} />
        ) : (
          <meshStandardMaterial color="#696576" roughness={0.96} metalness={0.02} />
        )}
      </mesh>
      <mesh scale={1.025}>
        <sphereGeometry args={[1.18, segments, Math.round(segments * 0.75)]} />
        <meshBasicMaterial color="#c9a96e" transparent opacity={0.035} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}
