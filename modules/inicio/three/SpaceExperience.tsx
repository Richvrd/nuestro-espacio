'use client';

import { Component, useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitCanvas } from '@/modules/inicio/components/OrbitCanvas';
import { ExperienceScene } from './ExperienceScene';
import { StoryScrollProvider, useStoryScroll } from './StoryScrollProvider';
import { usePageVisibility } from './hooks/usePageVisibility';
import type { ExperienceMetrics } from './types';

interface SpaceExperienceProps {
  scrollerRef: RefObject<HTMLDivElement | null>;
}

interface CanvasBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface CanvasBoundaryState {
  hasError: boolean;
}

class CanvasBoundary extends Component<CanvasBoundaryProps, CanvasBoundaryState> {
  state: CanvasBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // The visual fallback is intentional. The DOM story remains fully usable.
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function ExperienceFallback() {
  return (
    <div className="experience-fallback" aria-hidden="true">
      <OrbitCanvas />
      <div className="experience-fallback-vignette" />
    </div>
  );
}

function ExperienceControls() {
  const { effectsDisabled, reducedMotion, toggleEffects } = useStoryScroll();

  return (
    <div className="experience-controls">
      <button
        type="button"
        className="experience-toggle"
        aria-pressed={effectsDisabled}
        aria-label={effectsDisabled ? 'Activar experiencia 3D' : 'Reducir efectos 3D'}
        onClick={toggleEffects}
      >
        <span className="experience-toggle-mark" aria-hidden="true">{effectsDisabled ? '○' : '·'}</span>
        {effectsDisabled ? 'activar experiencia 3D' : reducedMotion ? 'movimiento reducido' : 'reducir efectos'}
      </button>
    </div>
  );
}

function DebugOverlay() {
  const { metricsRef, progressRef, quality } = useStoryScroll();
  const [debugState, setDebugState] = useState({
    metrics: { fps: 0, drawCalls: 0, triangles: 0, dpr: 1 } satisfies ExperienceMetrics,
    progress: 0,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDebugState({ metrics: { ...metricsRef.current }, progress: progressRef.current });
    }, 500);
    return () => window.clearInterval(timer);
  }, [metricsRef, progressRef]);

  if (process.env.NODE_ENV === 'production') return null;

  return (
    <div className="experience-debug" aria-hidden="true">
      <span>p {(debugState.progress * 100).toFixed(1)}%</span>
      <span>{quality}</span>
      <span>{debugState.metrics.fps.toFixed(0)}fps</span>
      <span>{debugState.metrics.drawCalls}c / {debugState.metrics.triangles}t</span>
      <span>dpr {debugState.metrics.dpr.toFixed(2)}</span>
    </div>
  );
}

function ExperienceViewport() {
  const { effectsDisabled, settings } = useStoryScroll();
  const visible = usePageVisibility();
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const [canvasAvailable, setCanvasAvailable] = useState(true);

  useEffect(() => {
    if (!canvasElement) return;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setCanvasAvailable(false);
    };
    canvasElement.addEventListener('webglcontextlost', handleContextLost);
    return () => canvasElement.removeEventListener('webglcontextlost', handleContextLost);
  }, [canvasElement]);

  const fallback = <ExperienceFallback />;

  return (
    <div className="experience-viewport">
      <div className="experience-renderer" aria-hidden="true">
        {effectsDisabled || !canvasAvailable ? fallback : (
          <CanvasBoundary fallback={fallback}>
            <Canvas
              dpr={settings.dpr}
              shadows={settings.enableShadows}
              camera={{ position: [0, 0.15, 9], fov: 40, near: 0.1, far: 30 }}
              gl={{ antialias: settings.enableBloom, alpha: true, powerPreference: 'high-performance' }}
              frameloop={visible ? 'always' : 'never'}
              fallback={fallback}
              onCreated={({ gl }) => {
                gl.outputColorSpace = THREE.SRGBColorSpace;
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 0.9;
                setCanvasElement(gl.domElement);
              }}
            >
              <ExperienceScene />
            </Canvas>
          </CanvasBoundary>
        )}
      </div>
      <ExperienceControls />
      <DebugOverlay />
    </div>
  );
}

export function SpaceExperience({ scrollerRef }: SpaceExperienceProps) {
  return (
    <StoryScrollProvider scrollerRef={scrollerRef}>
      <ExperienceViewport />
    </StoryScrollProvider>
  );
}
