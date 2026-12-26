'use client';

import { OrbitCanvas } from '@/modules/inicio/components/OrbitCanvas';
import { useEstadoCielo } from '../estado';

/** Órbitas 2D de Inicio, solo para equipos donde el cielo 3D no funciona. */
export function OrbitaRespaldo() {
  return useEstadoCielo() === 'respaldo' ? <OrbitCanvas /> : null;
}
