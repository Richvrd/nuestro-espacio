'use client';

import { Suspense, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, PerformanceMonitor as DreiPerformanceMonitor } from '@react-three/drei';
import { ConstellationScene } from './scenes/ConstellationScene';
import { FutureCapsuleScene } from './scenes/FutureCapsuleScene';
import { LettersScene } from './scenes/LettersScene';
import { MoonMemoryScene } from './scenes/MoonMemoryScene';
import { OpeningScene } from './scenes/OpeningScene';
import { Nebula } from './objects/Nebula';
import { StarField3D } from './objects/StarField3D';
import { SceneLights } from './SceneLights';
import { ScenePostprocessing } from './ScenePostprocessing';
import { StoryRig } from './StoryRig';
import { useStoryScroll } from './StoryScrollProvider';

function MetricsReporter() {
  const { metricsRef } = useStoryScroll();
  const { gl } = useThree();
  const frameCount = useRef(0);
  const lastTime = useRef(0);

  useFrame((state) => {
    frameCount.current += 1;
    const now = state.clock.elapsedTime;
    if (now - lastTime.current < 0.5) return;
    const elapsed = now - lastTime.current;
    metricsRef.current = {
      fps: frameCount.current / Math.max(elapsed, 0.001),
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      dpr: gl.getPixelRatio(),
    };
    frameCount.current = 0;
    lastTime.current = now;
  });

  return null;
}

export function ExperienceScene() {
  const { degradeQuality, settings } = useStoryScroll();

  return (
    <DreiPerformanceMonitor
      ms={1000}
      iterations={5}
      threshold={0.15}
      flipflops={3}
      bounds={() => [28, 58] as [number, number]}
      onDecline={degradeQuality}
    >
      <color attach="background" args={['#0c0b10']} />
      <fog attach="fog" args={['#0c0b10', 11, 23]} />
      {settings.enableHdri && (
        <Suspense fallback={null}>
          <Environment
            files="/three/hdri/kloppenheim_02_1k.hdr"
            background={false}
            environmentIntensity={0.32}
          />
        </Suspense>
      )}
      <SceneLights />
      <Nebula />
      <StarField3D />
      <OpeningScene />
      <ConstellationScene />
      <MoonMemoryScene />
      <LettersScene />
      <FutureCapsuleScene />
      <StoryRig />
      <MetricsReporter />
      <ScenePostprocessing />
    </DreiPerformanceMonitor>
  );
}
