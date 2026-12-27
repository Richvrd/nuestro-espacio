'use client';

import { useEffect } from 'react';
import { celebracion } from '@/modules/cielo/celebracion';
import { reiniciarMando } from '../mando';

/** Pide al cielo que dibuje los cometas. Va en el layout de la página, así el cielo está listo cuando llegan las películas. */
export function CieloPeliculas() {
  useEffect(() => {
    // Con movimiento reducido las películas se muestran en una cartelera quieta.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let vigente = true;
    let mia: typeof celebracion.crear = null;
    import('../escena').then(({ crearCometas }) => {
      if (vigente) celebracion.crear = mia = crearCometas();
    }, () => {});
    return () => {
      vigente = false;
      if (mia && celebracion.crear === mia) celebracion.crear = null;
      reiniciarMando();
    };
  }, []);
  return null;
}
