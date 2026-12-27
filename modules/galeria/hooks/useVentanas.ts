'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Lo que se abre encima de la galería. Cada apertura suma una entrada al historial,
 * así el botón «atrás» del celular cierra la foto en vez de salir de la página.
 */
export function useVentanas<V>() {
  const [ventanas, setVentanas] = useState<V[]>([]);

  useEffect(() => {
    // Al recargar la página puede quedar una entrada de una foto que ya no está abierta.
    if (history.state?.galeria) history.replaceState({ ...history.state, galeria: 0 }, '');
    const alVolver = (e: PopStateEvent) => setVentanas(v => v.slice(0, e.state?.galeria ?? 0));
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const abrir = useCallback((v: V) => {
    const nuevas = [...ventanas, v];
    setVentanas(nuevas);
    history.pushState({ galeria: nuevas.length }, '');
  }, [ventanas]);
  const cerrar = useCallback((cuantas = 1) => history.go(-cuantas), []);
  const cambiar = useCallback((i: number, v: V) => setVentanas(antes => antes.map((a, k) => (k === i ? v : a))), []);

  return { ventanas, abrir, cerrar, cambiar };
}
