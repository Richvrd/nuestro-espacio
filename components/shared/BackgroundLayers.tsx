'use client';

import { usePathname } from 'next/navigation';
import { NebulaBackground } from '@/components/shared/NebulaBackground';
import { ShootingStars } from '@/components/shared/ShootingStars';
import { StarField } from '@/components/shared/StarField';

/**
 * The home experience owns the only WebGL context on its route. Other routes
 * keep the lightweight atmospheric layers used by the existing application.
 */
export function BackgroundLayers() {
  const pathname = usePathname();

  if (pathname === '/inicio') return null;

  return (
    <>
      <NebulaBackground />
      <StarField count={220} />
      <ShootingStars />
    </>
  );
}
