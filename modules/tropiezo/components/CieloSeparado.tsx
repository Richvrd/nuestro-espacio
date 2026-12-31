'use client';

import { useEffect } from 'react';
import { celebracion } from '@/modules/cielo/celebracion';

/** Pide al cielo que dibuje los dos planetas separados. */
export function CieloSeparado() {
  useEffect(() => {
    // Con movimiento reducido se muestran quietos (ver PlanetasQuietos).
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let vigente = true;
    let mia: typeof celebracion.crear = null;
    import('../escena').then(({ crearSeparados }) => {
      if (vigente) celebracion.crear = mia = crearSeparados();
    }, () => {});
    return () => {
      vigente = false;
      if (mia && celebracion.crear === mia) celebracion.crear = null;
    };
  }, []);
  return null;
}
