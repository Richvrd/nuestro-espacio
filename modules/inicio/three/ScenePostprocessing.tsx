'use client';

import { Bloom, DepthOfField, EffectComposer } from '@react-three/postprocessing';
import { useStoryScroll } from './StoryScrollProvider';

export function ScenePostprocessing() {
  const { reducedMotion, settings, quality } = useStoryScroll();
  if (reducedMotion || (!settings.enableBloom && !settings.enableDof)) return null;

  return (
    <EffectComposer multisampling={quality === 'high' ? 2 : 0} enabled={!reducedMotion}>
      {settings.enableBloom && (
        <Bloom
          intensity={quality === 'high' ? 0.62 : 0.42}
          luminanceThreshold={0.72}
          luminanceSmoothing={0.32}
          mipmapBlur
        />
      )}
      {settings.enableDof && (
        <DepthOfField focusDistance={0.02} focalLength={0.025} bokehScale={1.1} height={480} />
      )}
    </EffectComposer>
  );
}
