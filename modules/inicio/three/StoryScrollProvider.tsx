'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { clamp } from './config/story';
import { useExperienceQuality } from './hooks/useExperienceQuality';
import { useReducedMotion } from './hooks/useReducedMotion';
import type { ExperienceMetrics, StoryScrollContextValue } from './types';

gsap.registerPlugin(ScrollTrigger);

const EFFECTS_STORAGE_KEY = 'nuestro-espacio:experience-effects-disabled:v1';

const StoryScrollContext = createContext<StoryScrollContextValue | null>(null);

interface StoryScrollProviderProps {
  scrollerRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

export function StoryScrollProvider({ scrollerRef, children }: StoryScrollProviderProps) {
  const systemReducedMotion = useReducedMotion();
  const [effectsDisabled, setEffectsDisabled] = useState(false);
  const progressRef = useRef(0);
  const interactionRef = useRef<string | null>(null);
  const metricsRef = useRef<ExperienceMetrics>({ fps: 0, drawCalls: 0, triangles: 0, dpr: 1 });
  const reducedMotion = systemReducedMotion || effectsDisabled;
  const { quality, settings, degradeQuality } = useExperienceQuality(reducedMotion);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setEffectsDisabled(window.localStorage.getItem(EFFECTS_STORAGE_KEY) === 'true');
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const toggleEffects = useCallback(() => {
    setEffectsDisabled((current) => {
      const next = !current;
      window.localStorage.setItem(EFFECTS_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  useEffect(() => {
    const focus = (event: Event) => {
      const detail = (event as CustomEvent<{ target?: string }>).detail;
      interactionRef.current = detail?.target ?? null;
    };
    const blur = () => {
      interactionRef.current = null;
    };

    window.addEventListener('experience:focus', focus);
    window.addEventListener('experience:blur', blur);
    return () => {
      window.removeEventListener('experience:focus', focus);
      window.removeEventListener('experience:blur', blur);
    };
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    let refreshTimer: number | undefined;
    const updateFromNativeScroll = () => {
      const range = scroller.scrollHeight - scroller.clientHeight;
      progressRef.current = range > 0 ? clamp(scroller.scrollTop / range) : 0;
    };

    if (reducedMotion) {
      updateFromNativeScroll();
      scroller.addEventListener('scroll', updateFromNativeScroll, { passive: true });
      return () => scroller.removeEventListener('scroll', updateFromNativeScroll);
    }

    const trigger = ScrollTrigger.create({
      trigger: scroller,
      scroller,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.8,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progressRef.current = clamp(self.progress);
      },
    });

    const refresh = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 80);
    };
    const refreshAfterFonts = () => {
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    window.addEventListener('resize', refresh, { passive: true });
    if (document.fonts?.ready) void document.fonts.ready.then(refreshAfterFonts);
    refreshAfterFonts();

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      window.removeEventListener('resize', refresh);
      trigger.kill();
    };
  }, [reducedMotion, scrollerRef]);

  const value: StoryScrollContextValue = {
    scrollerRef,
    progressRef,
    interactionRef,
    metricsRef,
    reducedMotion,
    effectsDisabled,
    toggleEffects,
    quality,
    settings,
    degradeQuality,
  };

  return <StoryScrollContext.Provider value={value}>{children}</StoryScrollContext.Provider>;
}

export function useStoryScroll(): StoryScrollContextValue {
  const context = useContext(StoryScrollContext);
  if (!context) throw new Error('useStoryScroll debe usarse dentro de StoryScrollProvider');
  return context;
}
