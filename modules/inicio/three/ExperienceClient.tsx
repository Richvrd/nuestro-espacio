'use client';

import type { RefObject } from 'react';
import { SpaceExperience } from './SpaceExperience';

interface ExperienceClientProps {
  scrollerRef: RefObject<HTMLDivElement | null>;
}

export default function ExperienceClient({ scrollerRef }: ExperienceClientProps) {
  return <SpaceExperience scrollerRef={scrollerRef} />;
}
