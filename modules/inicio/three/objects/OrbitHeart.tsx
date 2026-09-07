'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { localProgress } from '../config/story';
import { useStoryScroll } from '../StoryScrollProvider';

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.52);
  shape.bezierCurveTo(-0.78, -1.08, -1.2, -0.05, -0.58, 0.5);
  shape.bezierCurveTo(-0.3, 0.75, -0.08, 0.92, 0, 1.05);
  shape.bezierCurveTo(0.08, 0.92, 0.3, 0.75, 0.58, 0.5);
  shape.bezierCurveTo(1.2, -0.05, 0.78, -1.08, 0, -0.52);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.055,
    bevelThickness: 0.045,
    curveSegments: 8,
    steps: 1,
  });
  geometry.center();
  return geometry;
}

export function OrbitHeart() {
  const { progressRef, reducedMotion } = useStoryScroll();
  const heartRef = useRef<THREE.Mesh>(null);
  const heartMaterialRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const roseStarRef = useRef<THREE.Mesh>(null);
  const goldStarRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const heartModeRef = useRef(false);
  const geometry = useMemo(() => createHeartGeometry(), []);

  useEffect(() => {
    const handleHeartMode = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      heartModeRef.current = detail?.active === true;
    };

    window.addEventListener('celebracion:heart-mode', handleHeartMode);
    return () => window.removeEventListener('celebracion:heart-mode', handleHeartMode);
  }, []);

  useFrame((state) => {
    const progress = progressRef.current;
    const heart = heartRef.current;
    const material = heartMaterialRef.current;
    const ring = ringRef.current;
    if (!heart || !material || !roseStarRef.current || !goldStarRef.current || !ring) return;

    const opening = localProgress(progress, 0, 0.18);
    const letters = localProgress(progress, 0.6, 0.8);
    const future = localProgress(progress, 0.8, 1);
    const eventBoost = heartModeRef.current ? (reducedMotion ? 1.06 : 1.1 + Math.sin(state.clock.elapsedTime * 4) * 0.025) : 1;
    const scale = (0.52 + opening * 0.04 + letters * 0.08 + future * 0.05) * eventBoost;

    heart.scale.setScalar(scale);
    heart.rotation.y = reducedMotion ? 0.12 : state.clock.elapsedTime * 0.12;
    heart.rotation.z = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.35) * 0.015;
    material.emissiveIntensity = 0.24 + letters * 0.12 + (heartModeRef.current ? 0.3 : 0);
    material.color.set(future > 0.35 ? '#b8756a' : '#c9a96e');
    material.emissive.set(future > 0.35 ? '#6b3d38' : '#7a6035');

    const angle = reducedMotion ? 0.8 : state.clock.elapsedTime * 0.3;
    const radius = 1.55 - opening * 0.18;
    roseStarRef.current.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.66, 0.2);
    goldStarRef.current.position.set(Math.cos(-angle + Math.PI) * radius, Math.sin(-angle + Math.PI) * radius * 0.66, 0.2);
    roseStarRef.current.scale.setScalar(0.8 + letters * 0.18);
    goldStarRef.current.scale.setScalar(0.8 + letters * 0.18);

    ring.visible = progress >= 0.75;
    ring.scale.setScalar(0.92 + future * 0.14);
    ring.rotation.z = reducedMotion ? 0 : state.clock.elapsedTime * 0.08;
    ring.rotation.y = Math.PI * 0.08;
  });

  return (
    <group>
      <mesh ref={heartRef} geometry={geometry} castShadow>
        <meshPhysicalMaterial
          ref={heartMaterialRef}
          color="#c9a96e"
          emissive="#7a6035"
          emissiveIntensity={0.24}
          roughness={0.29}
          metalness={0.1}
          clearcoat={0.72}
          clearcoatRoughness={0.2}
          transmission={0.18}
          thickness={0.22}
        />
      </mesh>
      <mesh ref={roseStarRef} position={[1.5, 0, 0.2]}>
        <sphereGeometry args={[0.075, 12, 8]} />
        <meshStandardMaterial color="#b8756a" emissive="#6b3d38" emissiveIntensity={1.7} roughness={0.4} />
      </mesh>
      <mesh ref={goldStarRef} position={[-1.5, 0, 0.2]}>
        <sphereGeometry args={[0.075, 12, 8]} />
        <meshStandardMaterial color="#c9a96e" emissive="#7a6035" emissiveIntensity={1.7} roughness={0.4} />
      </mesh>
      <mesh ref={ringRef} rotation={[0, 0, 0]} visible={false}>
        <torusGeometry args={[1.36, 0.025, 8, 64]} />
        <meshStandardMaterial color="#c9a96e" emissive="#7a6035" emissiveIntensity={1.2} roughness={0.42} />
      </mesh>
    </group>
  );
}
