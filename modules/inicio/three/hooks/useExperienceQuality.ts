'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ExperienceQuality, ExperienceSettings } from '../types';

export const QUALITY_SETTINGS: Record<ExperienceQuality, ExperienceSettings> = {
  high: {
    dpr: 1.75,
    starCount: 2500,
    enableBloom: true,
    enableDof: true,
    enableShadows: true,
    enableHdri: true,
  },
  medium: {
    dpr: 1.5,
    starCount: 1500,
    enableBloom: true,
    enableDof: false,
    enableShadows: false,
    enableHdri: true,
  },
  low: {
    dpr: 1.15,
    starCount: 800,
    enableBloom: false,
    enableDof: false,
    enableShadows: false,
    enableHdri: false,
  },
  reduced: {
    dpr: 1,
    starCount: 700,
    enableBloom: false,
    enableDof: false,
    enableShadows: false,
    enableHdri: false,
  },
};

interface ExtendedNavigator extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

function detectQuality(): ExperienceQuality {
  const navigatorWithHints = window.navigator as ExtendedNavigator;
  const isSmallViewport = window.matchMedia('(max-width: 767px)').matches;
  const isTouch = navigatorWithHints.maxTouchPoints > 0;
  const isSaveData = navigatorWithHints.connection?.saveData === true;
  const memory = navigatorWithHints.deviceMemory ?? 8;
  const cores = navigatorWithHints.hardwareConcurrency || 4;

  if (isSaveData || memory <= 2 || (isTouch && isSmallViewport)) return 'low';
  if (!isSmallViewport && !isTouch && memory >= 8 && cores >= 8) return 'high';
  return 'medium';
}

export function useExperienceQuality(reducedMotion: boolean) {
  const [quality, setQuality] = useState<ExperienceQuality>('medium');

  useEffect(() => {
    const nextQuality: ExperienceQuality = reducedMotion ? 'reduced' : detectQuality();
    const frame = window.requestAnimationFrame(() => setQuality(nextQuality));
    return () => window.cancelAnimationFrame(frame);
  }, [reducedMotion]);

  const degradeQuality = useCallback(() => {
    setQuality((current) => {
      if (current === 'high') return 'medium';
      if (current === 'medium') return 'low';
      return current;
    });
  }, []);

  return { quality, settings: QUALITY_SETTINGS[quality], degradeQuality };
}
