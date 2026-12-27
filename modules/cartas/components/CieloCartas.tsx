'use client';

import { useEffect } from 'react';
import { celebracion } from '@/modules/cielo/celebracion';
import { reiniciarMando } from '../mando';

/** Pide al cielo que dibuje la rosa. Va en el layout de la página, así se abre mientras todavía se cargan las cartas. */
export function CieloCartas() {
  useEffect(() => {
    // Con movimiento reducido las cartas se muestran en una lista quieta.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let vigente = true;
    let mia: typeof celebracion.crear = null;
    import('../escena').then(({ crearRosa }) => {
      if (vigente) celebracion.crear = mia = crearRosa();
    }, () => {});
    return () => {
      vigente = false;
      if (mia && celebracion.crear === mia) celebracion.crear = null;
      reiniciarMando();
    };
  }, []);
  return null;
}
