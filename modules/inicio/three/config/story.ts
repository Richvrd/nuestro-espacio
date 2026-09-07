import type { StoryChapter } from '../types';

export const STORY_CHAPTERS: readonly StoryChapter[] = [
  { id: 'opening', label: 'Apertura', start: 0, end: 0.18 },
  { id: 'constellation', label: 'Nuestra historia', start: 0.18, end: 0.38 },
  { id: 'moon', label: 'Lo que hemos visto', start: 0.38, end: 0.6 },
  { id: 'letters', label: 'Palabras que quedan', start: 0.6, end: 0.8 },
  { id: 'future', label: 'El tiempo guarda', start: 0.8, end: 1 },
];

export const CAMERA_KEYFRAMES = [
  { position: [0, 0.15, 9] as const, target: [0, 0, 0] as const, fov: 40 },
  { position: [-2.8, 0.6, 6.4] as const, target: [-0.4, 0, 0] as const, fov: 40 },
  { position: [2.7, 0.4, 5.2] as const, target: [0.7, 0, 0] as const, fov: 39 },
  { position: [0.4, -0.2, 5.4] as const, target: [0, 0, 0] as const, fov: 37 },
  { position: [0, 0.3, 7.2] as const, target: [0, 0, 0] as const, fov: 39 },
] as const;

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function smootherstep(value: number): number {
  const t = clamp(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function localProgress(global: number, start: number, end: number): number {
  if (end <= start) return global >= end ? 1 : 0;
  return clamp((global - start) / (end - start));
}

export function chapterForProgress(progress: number): number {
  const value = clamp(progress);
  for (let index = STORY_CHAPTERS.length - 1; index >= 0; index -= 1) {
    if (value >= STORY_CHAPTERS[index].start) return index;
  }
  return 0;
}

export function chapterProgress(progress: number, index: number): number {
  const chapter = STORY_CHAPTERS[index];
  return chapter ? localProgress(progress, chapter.start, chapter.end) : 0;
}
