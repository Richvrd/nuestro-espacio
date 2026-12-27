'use client';

import { useEffect } from 'react';
import { useToast } from '@/hooks/useToast';

/** Avisa si se va o vuelve internet, y prepara la página que se ve al abrir el sitio sin conexión (public/sw.js). */
export function Conexion() {
  const { success, warning } = useToast();
  useEffect(() => {
    const alPerder = () => warning('Se cortó internet. Lo que tienen abierto sigue aquí.');
    const alVolver = () => success('Volvió la conexión');
    window.addEventListener('offline', alPerder);
    window.addEventListener('online', alVolver);
    return () => {
      window.removeEventListener('offline', alPerder);
      window.removeEventListener('online', alVolver);
    };
  }, [success, warning]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
