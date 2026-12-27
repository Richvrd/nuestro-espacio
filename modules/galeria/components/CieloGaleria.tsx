'use client';

import { useEffect } from 'react';
import { celebracion } from '@/modules/cielo/celebracion';
import { reiniciarMando } from '../mando';

/**
 * Pide al cielo que dibuje la galería. Va en el layout de la página: el planeta se acerca
 * desde el primer momento, mientras todavía se cargan los datos.
 */
export function CieloGaleria() {
  useEffect(() => {
    // Con movimiento reducido la galería muestra todas las fotos quietas.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let vigente = true;
    let mia: typeof celebracion.crear = null;
    import('../escena').then(({ crearGaleria }) => {
      if (vigente) celebracion.crear = mia = crearGaleria();
    }, () => {});
    return () => {
      vigente = false;
      if (mia && celebracion.crear === mia) celebracion.crear = null;
      reiniciarMando();
    };
  }, []);
  return null;
}
