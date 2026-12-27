import { useLayoutEffect, useRef } from 'react';

/**
 * Resume un texto hasta que cabe en su caja: prueba «data-resumen» de 0 a "pasos" y el CSS
 * decide qué se acorta en cada uno. "contenido" es lo que se muestra.
 */
export function useResumen<T extends HTMLElement>(pasos: number, contenido: unknown) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const caja = ref.current!;
    const ajustar = () => {
      for (let i = 0; i <= pasos; i++) {
        caja.dataset.resumen = String(i);
        if (caja.scrollHeight <= caja.clientHeight + 1) return;
      }
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(caja);
    // Las medidas cambian cuando llega la letra definitiva.
    document.fonts.addEventListener('loadingdone', ajustar);
    return () => { observador.disconnect(); document.fonts.removeEventListener('loadingdone', ajustar); };
  }, [pasos, contenido]);
  return ref;
}
