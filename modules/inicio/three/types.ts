import type { MutableRefObject, RefObject } from 'react';

export type ExperienceQuality = 'high' | 'medium' | 'low' | 'reduced';

export interface ExperienceSettings {
  dpr: number;
  starCount: number;
  enableBloom: boolean;
  enableDof: boolean;
  enableShadows: boolean;
  enableHdri: boolean;
}

export interface StoryChapter {
  id: string;
  label: string;
  start: number;
  end: number;
}

export interface PointerState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export interface ExperienceMetrics {
  fps: number;
  drawCalls: number;
  triangles: number;
  dpr: number;
}

export interface StoryScrollContextValue {
  scrollerRef: RefObject<HTMLDivElement | null>;
  progressRef: MutableRefObject<number>;
  interactionRef: MutableRefObject<string | null>;
  metricsRef: MutableRefObject<ExperienceMetrics>;
  reducedMotion: boolean;
  effectsDisabled: boolean;
  toggleEffects: () => void;
  quality: ExperienceQuality;
  settings: ExperienceSettings;
  degradeQuality: () => void;
}
