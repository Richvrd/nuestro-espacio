'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CAMERA_KEYFRAMES, chapterForProgress, clamp, localProgress, smootherstep, STORY_CHAPTERS } from './config/story';
import { usePointerParallax } from './hooks/usePointerParallax';
import { useStoryScroll } from './StoryScrollProvider';

function interpolateTuple(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  progress: number,
  output: THREE.Vector3,
) {
  output.set(
    from[0] + (to[0] - from[0]) * progress,
    from[1] + (to[1] - from[1]) * progress,
    from[2] + (to[2] - from[2]) * progress,
  );
}

function sampleCamera(progress: number, position: THREE.Vector3, target: THREE.Vector3): number {
  const safeProgress = clamp(progress);
  for (let index = 0; index < STORY_CHAPTERS.length - 1; index += 1) {
    const chapter = STORY_CHAPTERS[index];
    if (safeProgress <= chapter.end || index === STORY_CHAPTERS.length - 2) {
      const amount = smootherstep(localProgress(safeProgress, chapter.start, chapter.end));
      const from = CAMERA_KEYFRAMES[index];
      const to = CAMERA_KEYFRAMES[index + 1];
      interpolateTuple(from.position, to.position, amount, position);
      interpolateTuple(from.target, to.target, amount, target);
      return from.fov + (to.fov - from.fov) * amount;
    }
  }

  const last = CAMERA_KEYFRAMES[CAMERA_KEYFRAMES.length - 1];
  position.set(last.position[0], last.position[1], last.position[2]);
  target.set(last.target[0], last.target[1], last.target[2]);
  return last.fov;
}

export function StoryRig() {
  const { progressRef, reducedMotion } = useStoryScroll();
  const pointerRef = usePointerParallax(reducedMotion);
  const desiredPositionRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const currentTargetRef = useRef<THREE.Vector3 | null>(null);

  useFrame((state) => {
    const camera = state.camera;
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    if (!desiredPositionRef.current) desiredPositionRef.current = new THREE.Vector3();
    if (!desiredTargetRef.current) desiredTargetRef.current = new THREE.Vector3();
    if (!currentTargetRef.current) currentTargetRef.current = new THREE.Vector3();
    const desiredPosition = desiredPositionRef.current;
    const desiredTarget = desiredTargetRef.current;
    const currentTarget = currentTargetRef.current;

    const rawProgress = progressRef.current;
    const sampledProgress = reducedMotion
      ? STORY_CHAPTERS[chapterForProgress(rawProgress)].start
      : rawProgress;
    const fov = sampleCamera(sampledProgress, desiredPosition, desiredTarget);
    const pointer = pointerRef.current;
    pointer.x += (pointer.targetX - pointer.x) * 0.045;
    pointer.y += (pointer.targetY - pointer.y) * 0.045;

    camera.position.copy(desiredPosition);
    if (!reducedMotion) {
      camera.position.x += pointer.x * 0.12;
      camera.position.y += pointer.y * 0.12;
    }
    currentTarget.copy(desiredTarget);
    if (!reducedMotion) {
      currentTarget.x += pointer.x * 0.05;
      currentTarget.y += pointer.y * 0.04;
    }

    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(currentTarget);
  });

  return null;
}
