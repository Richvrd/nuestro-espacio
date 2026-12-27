'use client';

import { useEffect } from 'react';
import { celebracion } from '@/modules/cielo/celebracion';
import { reiniciarMando } from '../mando';

/** Pide al cielo que dibuje la órbita de eclipses. Va en el layout de la página, así se forma mientras todavía se cargan. */
export function CieloCapsulas() {
  useEffect(() => {
    // Con movimiento reducido las cápsulas se muestran en una lista quieta.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let vigente = true;
    let mia: typeof celebracion.crear = null;
    import('../escena').then(({ crearOrbita }) => {
      if (vigente) celebracion.crear = mia = crearOrbita();
    }, () => {});
    return () => {
      vigente = false;
      if (mia && celebracion.crear === mia) celebracion.crear = null;
      reiniciarMando();
    };
  }, []);
  return null;
}
