'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ShootingStars } from '@/components/shared/ShootingStars';
import { StarField } from '@/components/shared/StarField';
import { setEstadoCielo, useEstadoCielo } from '../estado';
import type { EscenaCielo } from '../escena';

/** Fondo 3D de toda la app. Vive en el layout raíz: no se reinicia al navegar ni al iniciar o cerrar sesión. */
export function CieloEspacial() {
  const ruta = usePathname();
  const estado = useEstadoCielo();
  const contenedorRef = useRef<HTMLDivElement>(null);
  const escenaRef = useRef<EscenaCielo | null>(null);
  const rutaRef = useRef(ruta);

  useEffect(() => {
    const contenedor = contenedorRef.current;
    if (!contenedor) return;
    let cancelado = false;

    const usarRespaldo = () => {
      escenaRef.current?.destruir();
      escenaRef.current = null;
      setEstadoCielo('respaldo');
    };

    const iniciar = async () => {
      try {
        const { crearEscena } = await import('../escena');
        if (cancelado) return;
        escenaRef.current = crearEscena(contenedor, {
          movimientoReducido: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          alPerderContexto: usarRespaldo,
        });
        escenaRef.current.setRuta(rutaRef.current);
        setEstadoCielo('activo');
      } catch {
        if (!cancelado) usarRespaldo();
      }
    };

    // Primero el contenido: three.js se descarga cuando el navegador queda libre.
    // Safari no tiene requestIdleCallback.
    const conEspera = typeof window.requestIdleCallback === 'function';
    const id = conEspera
      ? window.requestIdleCallback(iniciar, { timeout: 1500 })
      : window.setTimeout(iniciar, 200);

    return () => {
      cancelado = true;
      if (conEspera) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      escenaRef.current?.destruir();
      escenaRef.current = null;
      setEstadoCielo('cargando');
    };
  }, []);

  useEffect(() => {
    rutaRef.current = ruta;
    escenaRef.current?.setRuta(ruta);
  }, [ruta]);

  return (
    <>
      <div id="cielo" ref={contenedorRef} className={estado === 'activo' ? 'visible' : ''} aria-hidden="true" />
      {estado === 'respaldo' && <><StarField /><ShootingStars /></>}
    </>
  );
}
